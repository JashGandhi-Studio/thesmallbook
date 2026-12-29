// TheSmallBook job-worker (v439)
// Cron-invoked durable queue consumer. Claims up to 10 ready jobs with
// tsb_claim_job (SKIP LOCKED, safe with several workers), runs the handler,
// then marks done or schedules a retry with exponential backoff.
//
// Deploy: supabase functions deploy job-worker
// Secrets needed: CRON_SECRET (random string), SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.
// Schedule (Supabase Cron / pg_cron + pg_net), every minute:
//   select net.http_post(
//     url := 'https://<project>.supabase.co/functions/v1/job-worker',
//     headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','<CRON_SECRET>'),
//     body := '{}'::jsonb);
// Supported kinds: noop, weekly_digest, push_notify, prune.
import { json, log, withObs } from "../_shared/obs.ts";

const SB = Deno.env.get("SUPABASE_URL") || "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";

async function rpc(name: string, body: Record<string, unknown> = {}) {
  const r = await fetch(SB + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const text = await r.text();
  if (!r.ok) throw new Error(name + " " + r.status + " " + text.slice(0, 200));
  return text ? JSON.parse(text) : null;
}

async function callFunction(name: string, payload: unknown) {
  const headers: Record<string, string> = { apikey: SERVICE, Authorization: "Bearer " + SERVICE, "Content-Type": "application/json" };
  /* weekly-digest and push-notify require the cron secret; without it every queued run 401s. */
  if (CRON_SECRET) headers["x-cron-secret"] = CRON_SECRET;
  const r = await fetch(SB + "/functions/v1/" + name, {
    method: "POST",
    headers,
    body: JSON.stringify(payload || {}),
  });
  await r.text();
  if (!r.ok) throw new Error(name + " returned " + r.status);
}

const HANDLERS: Record<string, (payload: Record<string, unknown>) => Promise<void>> = {
  async noop() { /* health probe for the queue */ },
  async weekly_digest(p) { await callFunction("weekly-digest", p); },
  async push_notify(p) { await callFunction("push-notify", p); },
  async prune() {
    await rpc("tsb_prune_platform");
    await rpc("tsb_reap_jobs");
  },
};

Deno.serve(withObs("job-worker", async (req, ctx) => {
  if (req.method !== "POST") return json(405, { ok: false, error: "POST only" });
  const secret = req.headers.get("x-cron-secret") || "";
  const auth = req.headers.get("Authorization") || "";
  const isCron = !!CRON_SECRET && secret === CRON_SECRET;
  const isService = !!SERVICE && auth === "Bearer " + SERVICE;
  if (!isCron && !isService) return json(401, { ok: false, error: "cron secret required", traceId: ctx.traceId });
  if (!SB || !SERVICE) return json(500, { ok: false, error: "env missing", traceId: ctx.traceId });

  let processed = 0, failed = 0;
  const worker = "worker-" + (req.headers.get("x-worker-id") || ctx.traceId.slice(0, 8));
  for (let i = 0; i < 10; i++) {
    let jobs: Array<Record<string, unknown>> = [];
    try { jobs = (await rpc("tsb_claim_job", { p_worker: worker })) || []; } catch (e) { log("error", "claim failed", { traceId: ctx.traceId, error: String(e) }); break; }
    const job = jobs[0];
    if (!job) break;
    const kind = String(job.kind || "");
    try {
      const fn = HANDLERS[kind];
      if (!fn) throw new Error("unknown job kind: " + kind);
      await fn((job.payload as Record<string, unknown>) || {});
      await rpc("tsb_complete_job", { p_id: job.id });
      processed++;
      log("info", "job done", { traceId: ctx.traceId, id: job.id, kind });
    } catch (e) {
      failed++;
      await rpc("tsb_fail_job", { p_id: job.id, p_error: String(e) }).catch(() => {});
      log("error", "job failed", { traceId: ctx.traceId, id: job.id, kind, error: String(e) });
    }
  }
  return json(200, { ok: true, worker, processed, failed, traceId: ctx.traceId });
}));
