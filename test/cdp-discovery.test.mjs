import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  getDevToolsActivePortPath,
  isEligibleTarget,
  parseDevToolsActivePort,
  readDevToolsActivePort,
} from '../src/cdp/discovery.mjs';

describe('parseDevToolsActivePort', () => {
  it('parses valid port and wsPath', () => {
    const parsed = parseDevToolsActivePort('9222\n/devtools/browser/abc-123\n');
    assert.deepEqual(parsed, {
      port: 9222,
      wsPath: '/devtools/browser/abc-123',
    });
  });

  it('parses valid port with CRLF and optional wsPath omitted', () => {
    const parsed = parseDevToolsActivePort('19222\r\n');
    assert.deepEqual(parsed, {
      port: 19222,
      wsPath: null,
    });
  });

  it('strips UTF-8 BOM before parsing', () => {
    const parsed = parseDevToolsActivePort('\uFEFF9333\n/devtools/browser/bom-ok\n');
    assert.deepEqual(parsed, {
      port: 9333,
      wsPath: '/devtools/browser/bom-ok',
    });
  });

  it('rejects half-written content without newline', () => {
    assert.equal(parseDevToolsActivePort('9222'), null);
    assert.equal(parseDevToolsActivePort(''), null);
  });

  it('rejects out-of-range or non-numeric ports', () => {
    assert.equal(parseDevToolsActivePort('0\n/devtools/browser/a\n'), null);
    assert.equal(parseDevToolsActivePort('65536\n/devtools/browser/a\n'), null);
    assert.equal(parseDevToolsActivePort('-1\n/devtools/browser/a\n'), null);
    assert.equal(parseDevToolsActivePort('abc\n/devtools/browser/a\n'), null);
  });

  it('ignores second line if it does not start with /', () => {
    const parsed = parseDevToolsActivePort('9222\nnot-a-ws-path\n');
    assert.deepEqual(parsed, { port: 9222, wsPath: null });
  });
});

describe('readDevToolsActivePort and getDevToolsActivePortPath', () => {
  it('reads valid file and rejects missing or oversized files', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-guise-port-'));
    try {
      const portFile = path.join(tmpDir, 'DevToolsActivePort');
      assert.equal(readDevToolsActivePort(portFile), null);

      fs.writeFileSync(portFile, '9444\n/devtools/browser/xyz\n', 'utf8');
      assert.deepEqual(readDevToolsActivePort(portFile), {
        port: 9444,
        wsPath: '/devtools/browser/xyz',
        filePath: portFile,
      });

      fs.writeFileSync(portFile, '9444\n' + 'x'.repeat(4200), 'utf8');
      assert.equal(readDevToolsActivePort(portFile), null);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('respects AG_CDP_PORT env override for custom path', () => {
    const prev = process.env.AG_CDP_PORT;
    try {
      const custom = path.join(os.tmpdir(), 'custom-devtools-port');
      process.env.AG_CDP_PORT = custom;
      assert.equal(getDevToolsActivePortPath(), path.resolve(custom));
    } finally {
      if (prev === undefined) {
        delete process.env.AG_CDP_PORT;
      } else {
        process.env.AG_CDP_PORT = prev;
      }
    }
  });
});

describe('isEligibleTarget', () => {
  const ws = 'ws://127.0.0.1:9222/devtools/page/1';

  it('allows vscode-file://, app://, and workbench file:// targets', () => {
    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Antigravity',
        url: 'vscode-file://vscode-app/c:/app/workbench.html',
        webSocketDebuggerUrl: ws,
      }),
      true,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Workspace',
        url: 'app://antigravity/index.html',
        webSocketDebuggerUrl: ws,
      }),
      true,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Workbench',
        url: 'file:///opt/antigravity/workbench.html',
        webSocketDebuggerUrl: ws,
      }),
      true,
    );
  });

  it('allows antigravity or empty-title localhost targets outside excluded paths', () => {
    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Antigravity IDE',
        url: 'http://127.0.0.1:3000/workbench',
        webSocketDebuggerUrl: ws,
      }),
      true,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: '',
        url: 'http://localhost:4173/',
        webSocketDebuggerUrl: ws,
      }),
      true,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Antigravity',
        url: 'http://[::1]:5173/main',
        webSocketDebuggerUrl: ws,
      }),
      true,
    );
  });

  it('blocks devtools, plugin, Untitled, Launchpad, api, and viewer targets', () => {
    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'DevTools',
        url: 'devtools://devtools/bundled/inspector.html',
        webSocketDebuggerUrl: ws,
      }),
      false,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Plugin Host',
        url: 'plugin://my-plugin/panel.html',
        webSocketDebuggerUrl: ws,
      }),
      false,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Untitled',
        url: 'vscode-file://vscode-app/workbench.html',
        webSocketDebuggerUrl: ws,
      }),
      false,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Launchpad',
        url: 'app://antigravity/launchpad.html',
        webSocketDebuggerUrl: ws,
      }),
      false,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Antigravity API',
        url: 'http://127.0.0.1:3000/api/events',
        webSocketDebuggerUrl: ws,
      }),
      false,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Antigravity Viewer',
        url: 'http://localhost:3000/viewer/123',
        webSocketDebuggerUrl: ws,
      }),
      false,
    );

    assert.equal(
      isEligibleTarget({
        type: 'background_page',
        title: 'Antigravity',
        url: 'vscode-file://vscode-app/workbench.html',
        webSocketDebuggerUrl: ws,
      }),
      false,
    );

    assert.equal(
      isEligibleTarget({
        type: 'page',
        title: 'Antigravity',
        url: 'vscode-file://vscode-app/workbench.html',
        webSocketDebuggerUrl: '',
      }),
      false,
    );
  });
});
