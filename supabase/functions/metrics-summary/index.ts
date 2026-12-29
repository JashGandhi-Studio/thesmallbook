// TheSmallBook metrics-summary (v439)
// GET → P95/P99 latency per function, error counts, queue depth, recent 5xx.
// Founder only: requires a signed-in user whose user_roles.role = 'founder'.
// Deploy: supabase functions deploy metrics-summary
import { json, requireRole, withObs } from "../_shared/obs.ts";

const SB = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";

function headers(extra: Record<string, string> = {}) {
  return { apikey: SERVICE, Authorization: "Bearer " + SERVICE, ...extra };
}

async function rest(path: string, extraHeaders: Record<string, string> = {}) {
  if (!SB || !SERVICE) throw new Error("env missing");
  const r = await fetch(SB + path, { headers: headers(extraHeaders) });
  if (!r.ok) throw new Error("rest " + r.status);
  return r.json();
}

async function countJobs(status: string): Promise<number> {
  if (!SB || !SERVICE) return 0;
  try {
    const r = await fetch(SB + "/rest/v1/job_queue?status=eq." + encodeURIComponent(status) + "&select=id&limit=1", {
      headers: headers({ Prefer: "count=exact" }),
    });
    if (!r.ok) return 0;
    const range = r.headers.get("content-range") || "";
    const total = parseInt(range.split("/")[1] || "0", 10);
    if (!isNaN(total)) return total;
    const rows = await r.json();
    return Array.isArray(rows) ? rows.length : 0;
  } catch {
    return 0;
  }
}

async function p95(hours: number) {
  if (!SB || !SERVICE) return [];
  try {
    const r = await fetch(SB + "/rest/v1/rpc/edge_p95", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ p_hours: hours }),
    });
    if (!r.ok) return [];
    const rows = await r.json();
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

Deno.serve(withObs("metrics-summary", async (req, ctx) => {
  const gate = await requireRole(req, "founder");
  if (!gate.ok) return json(403, { ok: false, error: "founder role required", traceId: ctx.traceId });

  const url = new URL(req.url);
  const hours = Math.max(1, Math.min(24 * 30, parseInt(url.searchParams.get("hours") || "24", 10) || 24));

  const [latency, queued, running, done, failed, oldest, errors] = await Promise.all([
    p95(hours),
    countJobs("queued"),
    countJobs("running"),
    countJobs("done"),
    countJobs("failed"),
    rest("/rest/v1/job_queue?status=eq.queued&select=created_at&order=created_at.asc&limit=1").catch(() => []),
    rest("/rest/v1/edge_metrics?status=gte.500&select=fn,status,duration_ms,trace_id,at&order=at.desc&limit=20").catch(() => []),
  ]);

  return json(200, {
    ok: true,
    traceId: ctx.traceId,
    hours,
    latency,
    queue: {
      queued,
      running,
      done,
      failed,
      oldestQueuedAt: Array.isArray(oldest) && oldest[0] ? oldest[0].created_at : null,
    },
    recentErrors: Array.isArray(errors) ? errors : [],
    at: new Date().toISOString(),
  });
}));
