#!/bin/sh
set -eu

download_file() {
  _df_url="$1"
  _df_dest="$2"
  if command -v curl >/dev/null 2>&1; then
    curl -fsSL "${_df_url}" -o "${_df_dest}"
  elif command -v wget >/dev/null 2>&1; then
    wget -q -O "${_df_dest}" "${_df_url}"
  else
    echo "[agy-guise] Neither curl nor wget was found. Please install one and retry." >&2
    return 1
  fi
}

parse_node_version_score() {
  printf '%s\n' "$1" | awk -F. '{
    gsub(/[^0-9].*/, "", $1); gsub(/[^0-9].*/, "", $2); gsub(/[^0-9].*/, "", $3);
    maj = ($1 != "") ? $1 + 0 : 0;
    min = ($2 != "") ? $2 + 0 : 0;
    pat = ($3 != "") ? $3 + 0 : 0;
    print (maj * 1000000) + (min * 1000) + pat;
  }'
}

find_node_bin() {
  if command -v node >/dev/null 2>&1; then
    command -v node
    return 0
  fi

  _fn_best_bin=""
  _fn_best_score=0

  for _fn_dir in "${NVM_DIR:-}/versions/node" "${HOME}/.nvm/versions/node"; do
    if [ -n "${_fn_dir}" ] && [ -d "${_fn_dir}" ]; then
      for _fn_cand in "${_fn_dir}"/*/bin/node; do
        if [ -x "${_fn_cand}" ]; then
          _fn_ver="$("${_fn_cand}" -p 'process.versions.node' 2>/dev/null || true)"
          _fn_score="$(parse_node_version_score "${_fn_ver}")"
          if [ "${_fn_score}" -gt "${_fn_best_score}" ]; then
            _fn_best_score="${_fn_score}"
            _fn_best_bin="${_fn_cand}"
          fi
        fi
      done
    fi
  done

  if [ -n "${_fn_best_bin}" ]; then
    echo "${_fn_best_bin}"
    return 0
  fi

  for _fn_cand in \
    "${HOME}/.local/share/fnm/aliases/default/bin/node" \
    "/opt/homebrew/bin/node" \
    "/usr/local/bin/node"; do
    if [ -x "${_fn_cand}" ]; then
      echo "${_fn_cand}"
      return 0
    fi
  done

  return 1
}

if ! command -v curl >/dev/null 2>&1 && ! command -v wget >/dev/null 2>&1; then
  echo "[agy-guise] Either curl or wget is required to download AGY Guise." >&2
  exit 1
fi

if ! command -v tar >/dev/null 2>&1; then
  echo "[agy-guise] tar is required to extract AGY Guise." >&2
  exit 1
fi

NODE_BIN="$(find_node_bin || true)"
if [ -z "${NODE_BIN}" ]; then
  echo "[agy-guise] Node.js not found. Please install Node.js >= 22 from https://nodejs.org/ and retry." >&2
  exit 1
fi

NODE_VERSION="$("${NODE_BIN}" -p 'process.versions.node' 2>/dev/null || true)"
NODE_MAJOR="${NODE_VERSION%%.*}"
case "${NODE_MAJOR}" in
  ''|*[!0-9]*) NODE_MAJOR=0 ;;
esac
if [ "${NODE_MAJOR}" -lt 22 ]; then
  echo "[agy-guise] Node.js >= 22 is required (detected v${NODE_VERSION:-unknown}). Please upgrade at https://nodejs.org/." >&2
  exit 1
fi

REPO="demgkp1/antigravity-guise"
VERSION="${AGY_GUISE_VERSION:-latest}"

if [ -z "${VERSION}" ] || [ "${VERSION}" = "latest" ]; then
  BASE_URL="https://github.com/${REPO}/releases/latest/download"
else
  case "${VERSION}" in
    v*) ;;
    *) VERSION="v${VERSION}" ;;
  esac
  BASE_URL="https://github.com/${REPO}/releases/download/${VERSION}"
fi

DOWNLOAD_URL="${BASE_URL}/agy-guise.tar.gz"
CHECKSUMS_URL="${BASE_URL}/SHA256SUMS.txt"

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

ARCHIVE_PATH="${TMP_DIR}/agy-guise.tar.gz"
SUMS_PATH="${TMP_DIR}/SHA256SUMS.txt"
EXTRACT_DIR="${TMP_DIR}/extract"
mkdir -p "${EXTRACT_DIR}"

echo "[agy-guise] Downloading ${DOWNLOAD_URL} ..."
download_file "${DOWNLOAD_URL}" "${ARCHIVE_PATH}"

if [ "${AGY_GUISE_SKIP_VERIFY:-0}" = "1" ]; then
  echo "[agy-guise] Skipping SHA256 verification (AGY_GUISE_SKIP_VERIFY=1)."
else
  echo "[agy-guise] Verifying SHA256 checksum..."
  download_file "${CHECKSUMS_URL}" "${SUMS_PATH}"

  EXPECTED_HASH="$(tr -d '\r' < "${SUMS_PATH}" | awk '$2 == "agy-guise.tar.gz" || $2 == "*agy-guise.tar.gz" || $2 == "./agy-guise.tar.gz" { print $1; exit }' | tr '[:upper:]' '[:lower:]')"
  if [ -z "${EXPECTED_HASH}" ]; then
    echo "[agy-guise] Could not find SHA256 checksum for agy-guise.tar.gz in SHA256SUMS.txt" >&2
    exit 1
  fi

  if command -v sha256sum >/dev/null 2>&1; then
    ACTUAL_HASH="$(sha256sum "${ARCHIVE_PATH}" | awk '{print $1}' | tr '[:upper:]' '[:lower:]')"
  elif command -v shasum >/dev/null 2>&1; then
    ACTUAL_HASH="$(shasum -a 256 "${ARCHIVE_PATH}" | awk '{print $1}' | tr '[:upper:]' '[:lower:]')"
  else
    echo "[agy-guise] Neither sha256sum nor shasum found to verify archive integrity. Set AGY_GUISE_SKIP_VERIFY=1 to skip." >&2
    exit 1
  fi

  if [ "${ACTUAL_HASH}" != "${EXPECTED_HASH}" ]; then
    echo "[agy-guise] SHA256 checksum mismatch for agy-guise.tar.gz! Expected: ${EXPECTED_HASH}, Actual: ${ACTUAL_HASH}" >&2
    exit 1
  fi
  echo "[agy-guise] SHA256 checksum verified."
fi

echo "[agy-guise] Extracting archive..."
tar -xzf "${ARCHIVE_PATH}" -C "${EXTRACT_DIR}"

PKG_DIR="${EXTRACT_DIR}/agy-guise"
if [ ! -f "${PKG_DIR}/bin/agy-guise.mjs" ]; then
  PKG_DIR="${EXTRACT_DIR}"
fi
CLI_PATH="${PKG_DIR}/bin/agy-guise.mjs"
if [ ! -f "${CLI_PATH}" ]; then
  echo "[agy-guise] Extracted archive does not contain bin/agy-guise.mjs" >&2
  exit 1
fi

echo "[agy-guise] Installing AGY Guise plugin..."
"${NODE_BIN}" "${CLI_PATH}" install-plugin

# Silently apply once if Antigravity is currently running; ignore if not running
"${NODE_BIN}" "${CLI_PATH}" once >/dev/null 2>&1 || true

echo "[agy-guise] Installation complete! AGY Guise is registered in ~/.gemini/config/config.json."

OS_NAME="$(uname -s 2>/dev/null || echo Unknown)"
CDP_OVERRIDE="${AG_CDP_PORT:-}"
CDP_DETECTED=0
CDP_PORT_FILE=""

if [ -n "${CDP_OVERRIDE}" ]; then
  case "${CDP_OVERRIDE}" in
    *[!0-9]*)
      CDP_PORT_FILE="${CDP_OVERRIDE}"
      if [ -f "${CDP_PORT_FILE}" ]; then
        CDP_DETECTED=1
      fi
      ;;
    *)
      CDP_DETECTED=1
      ;;
  esac
else
  if [ "${OS_NAME}" = "Darwin" ]; then
    CDP_PORT_FILE="${HOME}/Library/Application Support/Antigravity/DevToolsActivePort"
  else
    CDP_PORT_FILE="${XDG_CONFIG_HOME:-${HOME}/.config}/Antigravity/DevToolsActivePort"
  fi
  if [ -f "${CDP_PORT_FILE}" ]; then
    CDP_DETECTED=1
  fi
fi

INSTALLED_CLI="${HOME}/.gemini/config/plugins/agy-guise/bin/agy-guise.mjs"
if [ "${CDP_DETECTED}" -eq 0 ]; then
  echo ""
  echo "[agy-guise] NOTE: Antigravity CDP port file was not detected at:"
  echo "  ${CDP_PORT_FILE}"
  echo "[agy-guise] To enable live appearance injection:"
  if [ "${OS_NAME}" = "Darwin" ]; then
    echo '  Relaunch Antigravity from Terminal with remote debugging enabled:'
    echo '    open -a "Antigravity" --args --remote-debugging-port=9222'
  else
    echo "  Append --remote-debugging-port=9222 to the Exec= line in your Antigravity .desktop file,"
    echo "  or launch Antigravity from terminal with:"
    echo "    antigravity --remote-debugging-port=9222"
  fi
  echo ""
  echo "[agy-guise] Check connection status anytime with:"
  echo "  node \"${INSTALLED_CLI}\" status"
else
  echo "[agy-guise] Check status anytime with: node \"${INSTALLED_CLI}\" status"
fi
