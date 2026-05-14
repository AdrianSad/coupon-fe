(() => {
  const API_KEY = "coupons.apiBase";
  const DEFAULT_API = "coupon-production-680f.up.railway.app:8080";
  const MAX_LOG = 20;

  const $ = (sel) => document.querySelector(sel);
  const apiInput = $("#apiBase");
  const logEl = $("#log");
  const logTpl = $("#logRow");

  apiInput.value = localStorage.getItem(API_KEY) || DEFAULT_API;
  apiInput.addEventListener("change", () => {
    const v = apiInput.value.trim().replace(/\/$/, "");
    apiInput.value = v;
    localStorage.setItem(API_KEY, v);
  });
  const apiBase = () => (apiInput.value.trim().replace(/\/$/, "") || DEFAULT_API);

  // ---- fetch helper ---------------------------------------------------------

  async function request(method, path, body, extraHeaders = {}) {
    const url = apiBase() + path;
    const headers = { "Content-Type": "application/json", ...extraHeaders };
    const started = performance.now();
    let status = 0, payload = null, ok = false, error = null;
    try {
      const res = await fetch(url, {
        method,
        headers,
        body: body == null ? undefined : JSON.stringify(body),
      });
      status = res.status;
      ok = res.ok;
      const text = await res.text();
      try { payload = text ? JSON.parse(text) : null; }
      catch { payload = text; }
    } catch (e) {
      error = e;
      payload = { message: String(e), hint: "network or CORS failure - check backend is running and origin is allowed" };
    }
    const ms = Math.round(performance.now() - started);
    logEntry(method, path, status, ms, payload);
    return { status, ok, body: payload, error };
  }

  // ---- activity log ---------------------------------------------------------

  function logEntry(method, path, status, ms, body) {
    if (logEl.firstElementChild && logEl.firstElementChild.tagName === "LI" &&
        !logEl.firstElementChild.querySelector(".method")) {
      logEl.innerHTML = "";
    }
    const row = logTpl.content.firstElementChild.cloneNode(true);
    row.querySelector(".method").textContent = method;
    row.querySelector(".method").className =
      "method badge text-[11px] font-semibold uppercase rounded px-1.5 py-0.5 " + methodColor(method);
    row.querySelector(".status").textContent = status || "ERR";
    row.querySelector(".status").className =
      "status badge text-[11px] font-mono rounded px-1.5 py-0.5 " + statusColor(status);
    row.querySelector(".path").textContent = path;
    row.querySelector(".latency").textContent = ms + " ms";
    row.querySelector(".body").textContent = pretty(body);
    logEl.prepend(row);
    while (logEl.children.length > MAX_LOG) logEl.lastElementChild.remove();
  }

  function methodColor(m) {
    if (m === "POST") return "bg-indigo-50 text-indigo-700";
    if (m === "GET")  return "bg-slate-100 text-slate-700";
    return "bg-slate-100 text-slate-700";
  }
  function statusColor(s) {
    if (!s) return "bg-rose-100 text-rose-700";
    if (s >= 200 && s < 300) return "bg-emerald-100 text-emerald-700";
    if (s >= 400 && s < 500) return "bg-amber-100 text-amber-700";
    return "bg-rose-100 text-rose-700";
  }
  function pretty(v) {
    try { return JSON.stringify(v, null, 2); }
    catch { return String(v); }
  }

  $("#clearLog").addEventListener("click", () => {
    logEl.innerHTML = '<li class="px-5 py-6 text-sm text-slate-500">No requests yet.</li>';
  });

  // ---- result panels --------------------------------------------------------

  function renderResult(target, res) {
    target.classList.remove("hidden");
    const good = res.ok;
    const palette = good
      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
      : "bg-amber-50 border-amber-200 text-amber-900";
    const code = res.body && res.body.errorCode ? res.body.errorCode : null;
    target.innerHTML = `
      <div class="rounded-md border ${palette} px-3 py-2 text-sm space-y-1">
        <div class="flex items-center gap-2">
          <span class="font-mono text-xs px-1.5 py-0.5 rounded ${statusColor(res.status)}">${res.status || "ERR"}</span>
          ${code ? `<span class="text-xs mono">errorCode: <b>${code}</b></span>` : ""}
        </div>
        <pre class="mono text-xs whitespace-pre-wrap break-words">${escapeHtml(pretty(res.body))}</pre>
      </div>`;
  }
  function escapeHtml(s) { return s.replace(/[&<>]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;"}[c])); }

  // ---- create coupon --------------------------------------------------------

  $("#createForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      code: fd.get("code").trim(),
      maxUses: Number(fd.get("maxUses")),
      country: fd.get("country").trim().toUpperCase(),
    };
    const res = await request("POST", "/api/v1/coupons", body);
    renderResult($("#createResult"), res);
  });

  // ---- redeem coupon --------------------------------------------------------

  $("#genKey").addEventListener("click", () => {
    document.querySelector('#redeemForm [name="idemKey"]').value =
      (crypto.randomUUID && crypto.randomUUID()) || fallbackUuid();
  });
  document.querySelectorAll(".ipPreset").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelector('#redeemForm [name="forwardedFor"]').value = btn.dataset.ip;
    });
  });
  function fallbackUuid() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => {
      const r = (Math.random() * 16) | 0;
      return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
    });
  }

  $("#redeemForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const code = fd.get("code").trim();
    const headers = {};
    const idem = (fd.get("idemKey") || "").trim();
    if (idem) headers["Idempotency-Key"] = idem;
    const xff = (fd.get("forwardedFor") || "").trim();
    if (xff) headers["X-Forwarded-For"] = xff;
    const body = { userId: fd.get("userId").trim() };
    const res = await request("POST", `/api/v1/coupons/${encodeURIComponent(code)}/redeem`, body, headers);
    renderResult($("#redeemResult"), res);
  });

  // ---- ping -----------------------------------------------------------------

  $("#pingBtn").addEventListener("click", async () => {
    const status = $("#pingStatus");
    status.textContent = "checking...";
    try {
      const res = await fetch(apiBase() + "/actuator/health");
      const ok = res.ok;
      status.textContent = ok ? "up" : `down (${res.status})`;
      status.className = "text-xs " + (ok ? "text-emerald-600" : "text-rose-600");
    } catch (e) {
      status.textContent = "unreachable";
      status.className = "text-xs text-rose-600";
    }
  });
})();
