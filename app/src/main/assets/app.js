// Company API client: tools run on the backend server; the app is the client.
// Server contract (company-server/SERVER-REPORT-ar.md):
//   POST /api/<employee>  {"task": "..."}  -> {"ok":true,"status":"done","result":{"text":"...",...}}
//   error -> HTTP non-200 {"ok":false,"error":"سبب عربي"}
//   GET /api/health is open; every other /api/* needs Authorization: Bearer <token>.
// The access token is entered by Jaafar in settings and kept only in this
// app's private WebView storage on his phone. It is never hardcoded or logged.
const CompanyAPI = {
  DEFAULT_BACKEND: 'https://company.jaafarai.cv',
  getBackend() { return (localStorage.getItem('backendUrl') || '').replace(/\/$/, ''); },
  setBackend(url) { localStorage.setItem('backendUrl', (url || '').trim()); },
  getToken() { return (localStorage.getItem('accessToken') || '').trim(); },
  setToken(token) {
    const t = (token || '').trim();
    if (t) localStorage.setItem('accessToken', t); else localStorage.removeItem('accessToken');
  },
  clearToken() { localStorage.removeItem('accessToken'); },
  authHeaders(extra) {
    const headers = Object.assign({}, extra || {});
    const token = this.getToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
    return headers;
  },
  async pair(code, baseUrl) {
    const base = (baseUrl || this.getBackend() || this.DEFAULT_BACKEND).replace(/\/$/, '');
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(base + '/api/pair', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: (code || '').trim() }),
        signal: ctrl.signal
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false || !data.result || !data.result.token) {
        return { ok: false, status: res.status, error: data.error || ('HTTP ' + res.status) };
      }
      this.setBackend(data.result.server_url || base);
      this.setToken(data.result.token);
      return { ok: true, server_url: this.getBackend() };
    } catch (e) {
      return { ok: false, error: e.name === 'AbortError' ? 'انتهت مهلة الاتصال بالخادم' : String(e) };
    } finally { clearTimeout(timer); }
  },
  async run(endpoint, task) {
    const base = this.getBackend();
    if (!base) return { configured: false };
    if (!this.getToken()) {
      return { configured: true, ok: false, error: 'رمز الوصول غلط أو ناقص — حطّو من الإعدادات.' };
    }
    const ctrl = new AbortController();
    // Slowest measured server endpoint was ~21s; allow headroom for phone network.
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
      const res = await fetch(base + endpoint, {
        method: 'POST',
        headers: this.authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ task: task }),
        signal: ctrl.signal
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        return { configured: true, ok: false, error: 'رمز الوصول غلط أو ناقص — راجعو بالإعدادات.' };
      }
      if (!res.ok || data.ok === false) {
        return { configured: true, ok: false, error: data.error || ('HTTP ' + res.status) };
      }
      return { configured: true, ok: true, result: data.result ?? data, status: data.status || 'done' };
    } catch (e) {
      return { configured: true, ok: false, error: e.name === 'AbortError' ? 'انتهت مهلة الاتصال بالخادم' : String(e) };
    } finally { clearTimeout(timer); }
  },
  async health() {
    const base = this.getBackend();
    if (!base) return { configured: false };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      // /api/health is open on the server; no token needed or sent.
      const res = await fetch(base + '/api/health', { signal: ctrl.signal });
      return { configured: true, ok: res.ok, status: res.status };
    } catch (e) { return { configured: true, ok: false, error: String(e) }; }
    finally { clearTimeout(timer); }
  },
  async status() {
    // Authenticated readiness check; settings uses it to verify the token.
    const base = this.getBackend();
    if (!base) return { configured: false };
    if (!this.getToken()) return { configured: true, ok: false, status: 401, error: 'رمز الوصول غلط أو ناقص' };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10000);
    try {
      const res = await fetch(base + '/api/status', { headers: this.authHeaders(), signal: ctrl.signal });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) return { configured: true, ok: false, status: 401, error: 'رمز الوصول غلط أو ناقص' };
      return { configured: true, ok: res.ok && data.ok !== false, status: res.status, data: data };
    } catch (e) { return { configured: true, ok: false, error: String(e) }; }
    finally { clearTimeout(timer); }
  }
};
