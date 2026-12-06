export class CdpClient {
  /**
   * @param {string} wsUrl
   */
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this._ws = null;
    this._nextId = 1;
    this._pending = new Map();
    this._listeners = new Map();
    this._connectPromise = null;
  }

  get connected() {
    return Boolean(this._ws && this._ws.readyState === WebSocket.OPEN);
  }

  on(event, fn) {
    if (typeof fn !== 'function') return this;
    let set = this._listeners.get(event);
    if (!set) {
      set = new Set();
      this._listeners.set(event, set);
    }
    set.add(fn);
    return this;
  }

  off(event, fn) {
    const set = this._listeners.get(event);
    if (!set) return this;
    set.delete(fn);
    if (set.size === 0) {
      this._listeners.delete(event);
    }
    return this;
  }

  _emit(event, payload) {
    const set = this._listeners.get(event);
    if (!set || set.size === 0) return;
    for (const fn of [...set]) {
      try {
        fn(payload);
      } catch {}
    }
  }

  _rejectAllPending(err) {
    for (const [id, entry] of this._pending.entries()) {
      clearTimeout(entry.timer);
      this._pending.delete(id);
      entry.reject(err);
    }
  }

  async _decodeMessageData(data) {
    if (typeof data === 'string') return data;
    if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
    if (ArrayBuffer.isView(data)) {
      return Buffer.from(data.buffer, data.byteOffset, data.byteLength).toString('utf8');
    }
    if (data && typeof data.text === 'function') {
      return await data.text();
    }
    return String(data ?? '');
  }

  async _handleMessage(event) {
    let parsed;
    try {
      const text = await this._decodeMessageData(event.data);
      parsed = JSON.parse(text);
    } catch {
      return;
    }

    if (parsed && typeof parsed.id === 'number') {
      const entry = this._pending.get(parsed.id);
      if (!entry) return;
      clearTimeout(entry.timer);
      this._pending.delete(parsed.id);

      if (parsed.error) {
        const err = new Error(parsed.error.message || JSON.stringify(parsed.error));
        err.code = parsed.error.code;
        err.data = parsed.error.data;
        entry.reject(err);
      } else {
        entry.resolve(parsed.result ?? {});
      }
      return;
    }

    if (parsed && typeof parsed.method === 'string') {
      this._emit(parsed.method, parsed.params ?? {});
    }
  }

  connect(timeoutMs = 5000) {
    if (this.connected) return Promise.resolve();
    if (this._connectPromise) return this._connectPromise;

    if (typeof globalThis.WebSocket !== 'function') {
      return Promise.reject(new Error('Global WebSocket is not available in this Node runtime'));
    }
    if (!this.wsUrl || typeof this.wsUrl !== 'string') {
      return Promise.reject(new Error('Invalid CDP WebSocket URL'));
    }

    this._connectPromise = new Promise((resolve, reject) => {
      let settled = false;
      let ws;
      try {
        ws = new WebSocket(this.wsUrl);
      } catch (err) {
        this._connectPromise = null;
        reject(err);
        return;
      }

      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        this._connectPromise = null;
        try {
          ws.close();
        } catch {}
        reject(new Error(`CDP connect timeout after ${timeoutMs}ms`));
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();

      ws.addEventListener('open', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this._ws = ws;
        this._connectPromise = null;
        resolve();
      });

      ws.addEventListener('message', (event) => {
        this._handleMessage(event);
      });

      ws.addEventListener('error', (event) => {
        const err = event?.error instanceof Error ? event.error : new Error('CDP WebSocket error');
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this._connectPromise = null;
          reject(err);
        }
        this._emit('error', err);
      });

      ws.addEventListener('close', (event) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          this._connectPromise = null;
          reject(new Error(`CDP WebSocket closed before open (code ${event?.code ?? 'unknown'})`));
        }
        if (this._ws === ws) {
          this._ws = null;
        }
        this._rejectAllPending(new Error('CDP connection closed'));
        this._emit('close', { code: event?.code, reason: event?.reason || '' });
      });
    });

    return this._connectPromise;
  }

  send(method, params = {}, timeoutMs = 8000) {
    if (!this.connected) {
      return Promise.reject(new Error('CDP client is not connected'));
    }

    const id = this._nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this._pending.delete(id);
        reject(new Error(`CDP command timeout: ${method} (${timeoutMs}ms)`));
      }, timeoutMs);
      if (typeof timer.unref === 'function') timer.unref();

      this._pending.set(id, { resolve, reject, timer, method });

      try {
        this._ws.send(JSON.stringify({ id, method, params }));
      } catch (err) {
        clearTimeout(timer);
        this._pending.delete(id);
        reject(err);
      }
    });
  }

  close() {
    this._connectPromise = null;
    this._rejectAllPending(new Error('CDP client closed'));

    const ws = this._ws;
    this._ws = null;
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
          ws.close();
        }
      } catch {}
    }
  }
}
