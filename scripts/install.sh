#!/usr/bin/env bash
set -euo pipefail

# Check Node.js >= 22
if ! command -v node >/dev/null 2>&1; then
  echo "[agy-guise] 未检测到 Node.js（需要 Node.js >= 22）。请先安装后重试：https://nodejs.org/" >&2
  echo "[agy-guise] Node.js not found. Please install Node.js >= 22 from https://nodejs.org/ and retry." >&2
  exit 1
fi

NODE_VERSION="$(node -p 'process.versions.node' 2>/dev/null || true)"
NODE_MAJOR="${NODE_VERSION%%.*}"
if [[ -z "${NODE_MAJOR}" ]] || ! [[ "${NODE_MAJOR}" =~ ^[0-9]+$ ]] || (( NODE_MAJOR < 22 )); then
  echo "[agy-guise] 当前 Node.js 版本过低 (v${NODE_VERSION:-unknown})，需要 Node.js >= 22。请升级后重试：https://nodejs.org/" >&2
  echo "[agy-guise] Node.js >= 22 is required (detected v${NODE_VERSION:-unknown}). Please upgrade at https://nodejs.org/." >&2
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "[agy-guise] curl is required to download AGY Guise." >&2
  exit 1
fi

if ! command -v tar >/dev/null 2>&1; then
  echo "[agy-guise] tar is required to extract AGY Guise." >&2
  exit 1
fi

REPO="demgkp1/antigravity-guise"
VERSION="${AGY_GUISE_VERSION:-latest}"

if [[ -z "${VERSION}" || "${VERSION}" == "latest" ]]; then
  DOWNLOAD_URL="https://github.com/${REPO}/releases/latest/download/agy-guise.tar.gz"
else
  if [[ "${VERSION}" != v* ]]; then
    VERSION="v${VERSION}"
  fi
  DOWNLOAD_URL="https://github.com/${REPO}/releases/download/${VERSION}/agy-guise.tar.gz"
fi

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "${TMP_DIR}"
}
trap cleanup EXIT

ARCHIVE_PATH="${TMP_DIR}/agy-guise.tar.gz"
EXTRACT_DIR="${TMP_DIR}/extract"
mkdir -p "${EXTRACT_DIR}"

echo "[agy-guise] Downloading ${DOWNLOAD_URL} ..."
curl -fsSL "${DOWNLOAD_URL}" -o "${ARCHIVE_PATH}"

echo "[agy-guise] Extracting archive..."
tar -xzf "${ARCHIVE_PATH}" -C "${EXTRACT_DIR}"

PKG_DIR="${EXTRACT_DIR}/agy-guise"
if [[ ! -f "${PKG_DIR}/bin/agy-guise.mjs" ]]; then
  PKG_DIR="${EXTRACT_DIR}"
fi
CLI_PATH="${PKG_DIR}/bin/agy-guise.mjs"
if [[ ! -f "${CLI_PATH}" ]]; then
  echo "[agy-guise] Extracted archive does not contain bin/agy-guise.mjs" >&2
  exit 1
fi

echo "[agy-guise] Installing AGY Guise plugin..."
node "${CLI_PATH}" install-plugin

# Silently apply once if Antigravity is currently running; ignore if not running
node "${CLI_PATH}" once >/dev/null 2>&1 || true

echo "[agy-guise] Installation complete! AGY Guise is registered in ~/.gemini/config/config.json."
