// A tiny DevTools-protocol tab driver over the browser's remote-debugging port (no dependencies).
export class Tab {
  constructor(ws, id) { this.ws = ws; this.targetId = id; this.n = 0; this.waits = new Map(); this.listeners = []; this.errors = []; }
  static async open(dbg) {
    const t = await (await fetch(`http://127.0.0.1:${dbg}/json/new?about:blank`, { method: "PUT" })).json();
    const ws = new WebSocket(t.webSocketDebuggerUrl);
    await new Promise((ok, fail) => { ws.onopen = ok; ws.onerror = fail; });
    const tab = new Tab(ws, t.id);
    ws.onmessage = (m) => {
      const d = JSON.parse(m.data);
      if (d.id && tab.waits.has(d.id)) { tab.waits.get(d.id)(d); tab.waits.delete(d.id); return; }
      if (d.method === "Runtime.exceptionThrown") tab.errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
      else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") tab.errors.push(d.params.args.map((a) => a.value ?? a.description).join(" "));
      for (const l of tab.listeners) l(d.method, d.params);
    };
    return tab;
  }
  call(method, params = {}) {
    return new Promise((ok, fail) => { const id = ++this.n; this.waits.set(id, (d) => (d.error ? fail(new Error(`${method}: ${d.error.message}`)) : ok(d.result))); this.ws.send(JSON.stringify({ id, method, params })); });
  }
  on(fn) { this.listeners.push(fn); }
  /** value of a JS expression (awaits promises); `contextId` picks an isolated world */
  async eval(expression, contextId) {
    const r = await this.call("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, ...(contextId ? { contextId } : {}) });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
  async close(dbg) { try { this.ws.close(); } catch { /* closed */ } await fetch(`http://127.0.0.1:${dbg}/json/close/${this.targetId}`).catch(() => {}); }
}
