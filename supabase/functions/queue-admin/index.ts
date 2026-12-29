// TheSmallBook queue-admin (v439)
// Founder-only queue control:
//   GET  → latest 50 jobs + counts
//   POST { kind, payload, runAt? } → enqueue a job
//   POST { retry: id } → put a failed job back in the queue
// Deploy: supabase functions deploy queue-admin
import { json, requireRole, withObs } from "../_shared/obs.ts";

const SB = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const KINDS = new Set(["noop", "weekly_digest", "push_notify", "prune"]);

async function rest(path: string, init: RequestInit = {}) {
  const r = await fetch(SB + path, {
    ...init,
    headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json", Prefer: "return=representation", ...(init.headers || {}) },
  });
  const text = await r.text();
  if (!r.ok) throw new Error("rest " + r.status + " " + text.slice(0, 200));
  return text ? JSON.parse(text) : null;
}

Deno.serve(withObs("queue-admin", async (req, ctx) => {
  const gate = await requireRole(req, "founder");
  if (!gate.ok) return json(403, { ok: false, error: "founder role required", traceId: ctx.traceId });
  if (!SB || !SERVICE) return json(500, { ok: false, error: "env missing", traceId: ctx.traceId });

  if (req.method === "GET") {
    const jobs = await rest("/rest/v1/job_queue?select=*&order=id.desc&limit=50");
    return json(200, { ok: true, jobs, traceId: ctx.traceId });
  }
  if (req.method !== "POST") return json(405, { ok: false, error: "GET or POST only" });
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json(400, { ok: false, error: "invalid json" }); }

  if (body.retry) {
    const id = Number(body.retry);
    if (!Number.isFinite(id)) return json(400, { ok: false, error: "retry needs a job id" });
    const rows = await rest("/rest/v1/job_queue?id=eq." + id, {
      method: "PATCH",
      body: JSON.stringify({ status: "queued", attempts: 0, run_at: new Date().toISOString(), locked_at: null, locked_by: null, last_error: null }),
    });
    return json(200, { ok: true, job: rows && rows[0], traceId: ctx.traceId });
  }

  const kind = String(body.kind || "");
  if (!KINDS.has(kind)) return json(400, { ok: false, error: "unknown kind", allowed: [...KINDS] });
  const payload = body.payload && typeof body.payload === "object" ? body.payload : {};
  const row = await rest("/rest/v1/job_queue", {
    method: "POST",
    body: JSON.stringify({ kind, payload, run_at: body.runAt || new Date().toISOString() }),
  });
  return json(200, { ok: true, job: row && row[0], traceId: ctx.traceId });
}));
