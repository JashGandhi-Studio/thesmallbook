// TheSmallBook · shared edge helper (v439)
// One import gives every Edge Function:
//   • a trace id on every log line and response (x-trace-id)
//   • structured JSON logs (searchable in Supabase logs)
//   • duration + status recorded in public.edge_metrics (P95 via edge_p95)
//   • optional OpenTelemetry export when OTEL_EXPORTER_OTLP_ENDPOINT is set
//   • atomic rate limiting through public.tsb_rate_limit
//   • role checks through public.user_roles
// Deploy with: supabase functions deploy <name>   (uses these shared files automatically)

const SB = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-trace-id, x-cron-secret",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...CORS, ...headers },
  });
}

export function log(level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}) {
  const line = JSON.stringify({ ts: new Date().toISOString(), level, msg, ...fields });
  if (level === "error") console.error(line); else console.log(line);
}

async function sb(path: string, init: RequestInit = {}) {
  if (!SB || !SERVICE) return null;
  const r = await fetch(SB + path, {
    ...init,
    headers: {
      apikey: SERVICE,
      Authorization: "Bearer " + SERVICE,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await r.text();
  if (!r.ok) throw new Error("supabase " + r.status + " " + text.slice(0, 200));
  try { return text ? JSON.parse(text) : null; } catch { return text; }
}

/** Verify the caller's JWT and return their user id (or null). */
export async function userIdFromRequest(req: Request): Promise<string | null> {
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok || !SB) return null;
  try {
    const r = await fetch(SB + "/auth/v1/user", { headers: { apikey: SERVICE || tok, Authorization: "Bearer " + tok } });
    if (!r.ok) return null;
    const u = await r.json();
    return u && u.id ? String(u.id) : null;
  } catch { return null; }
}

/** Server-side role check. Never trust a client-supplied role. */
export async function roleOf(userId: string): Promise<"reader" | "moderator" | "founder"> {
  if (!userId) return "reader";
  try {
    const rows = await sb("/rest/v1/user_roles?user_id=eq." + encodeURIComponent(userId) + "&select=role&limit=1");
    const role = Array.isArray(rows) && rows[0] ? rows[0].role : "reader";
    return role === "founder" || role === "moderator" ? role : "reader";
  } catch { return "reader"; }
}

export async function requireRole(req: Request, needed: "moderator" | "founder"): Promise<{ ok: boolean; userId?: string; role?: string }> {
  const uid = await userIdFromRequest(req);
  if (!uid) return { ok: false };
  const role = await roleOf(uid);
  const ok = role === "founder" || (needed === "moderator" && role === "moderator");
  return { ok, userId: uid, role };
}

/** Fixed-window atomic limit. Bucket should include the route and a caller identity. */
export async function rateLimit(bucket: string, limit = 60, windowSec = 60): Promise<boolean> {
  try {
    const ok = await sb("/rest/v1/rpc/tsb_rate_limit", {
      method: "POST",
      body: JSON.stringify({ p_bucket: bucket, p_limit: limit, p_window_sec: windowSec }),
    });
    return ok === true;
  } catch {
    return true; // fail open: a metrics outage must not lock readers out
  }
}

async function exportOtlp(fn: string, traceId: string, started: number, status: number, attrs: Record<string, unknown>) {
  const endpoint = Deno.env.get("OTEL_EXPORTER_OTLP_ENDPOINT") || "";
  if (!endpoint) return;
  const endNs = String(Date.now() * 1e6);
  const startNs = String(Math.round(started * 1e6));
  const span = {
    resourceSpans: [{
      resource: { attributes: [{ key: "service.name", value: { stringValue: "thesmallbook-edge" } }] },
      scopeSpans: [{
        scope: { name: "tsb-edge" },
        spans: [{
          traceId, spanId: traceId.slice(0, 16), name: fn, kind: 2,
          startTimeUnixNano: startNs, endTimeUnixNano: endNs,
          status: { code: status >= 500 || status === 0 ? 2 : 1 },
          attributes: [
            { key: "http.status_code", value: { intValue: status } },
            ...Object.entries(attrs).map(([k, v]) => ({ key: k, value: { stringValue: String(v) } })),
          ],
        }],
      }],
    }],
  };
  try {
    const url = endpoint.replace(/\/$/, "") + "/v1/traces";
    const raw = Deno.env.get("OTEL_EXPORTER_OTLP_HEADERS") || "";
    const hdrs: Record<string, string> = { "Content-Type": "application/json" };
    if (raw) {
      /* accept either a bare Authorization value or OTLP key=value,key2=value2 */
      if (raw.includes("=")) {
        for (const pair of raw.split(",")) {
          const i = pair.indexOf("=");
          if (i > 0) hdrs[pair.slice(0, i).trim()] = pair.slice(i + 1).trim();
        }
      } else hdrs.Authorization = raw;
    }
    await fetch(url, { method: "POST", headers: hdrs, body: JSON.stringify(span) });
  } catch { /* tracing must never affect the response */ }
}

/**
 * Wrap a handler: adds trace id + Server-Timing, logs one structured line,
 * records duration in edge_metrics, and exports an OTLP span if configured.
 */
export function withObs(fn: string, handler: (req: Request, ctx: { traceId: string; userId: string | null }) => Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
    /* OTLP trace ids are 32 hex chars; reuse a valid caller id or make a fresh one */
    const rawTrace = (req.headers.get("x-trace-id") || "").replace(/[^a-fA-F0-9]/g, "").toLowerCase();
    const traceId = rawTrace.length === 32 ? rawTrace : (rawTrace + crypto.randomUUID().replace(/-/g, "")).slice(0, 32);
    const started = Date.now();
    const t0 = performance.now();
    let status = 0;
    let userId: string | null = null;
    try {
      userId = await userIdFromRequest(req);
      const res = await handler(req, { traceId, userId });
      status = res.status;
      const h = new Headers(res.headers);
      h.set("x-trace-id", traceId);
      h.set("Server-Timing", "app;dur=" + (performance.now() - t0).toFixed(1));
      return new Response(res.body, { status: res.status, headers: h });
    } catch (e) {
      status = 500;
      log("error", "unhandled", { fn, traceId, error: String(e) });
      return json(500, { ok: false, error: "internal", traceId });
    } finally {
      const ms = +(performance.now() - t0).toFixed(1);
      log(status >= 500 || status === 0 ? "error" : "info", "request", { fn, traceId, status, ms, userId });
      sb("/rest/v1/edge_metrics", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ fn, status, duration_ms: ms, trace_id: traceId, user_id: userId }),
      }).catch(() => {});
      exportOtlp(fn, traceId, started, status, { "tsb.user_id": userId || "" });
    }
  };
}
