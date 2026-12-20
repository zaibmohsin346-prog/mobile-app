// BuildLink staff settle a dispute: refund held money to the client, release it to the
// contractor, or order re-work (money stays in escrow and the job continues).
import { admin, caller, HttpError, json, serve, stripe } from "../_shared/util.ts";
import { payOut } from "../_shared/payout.ts";

serve(async (req, body) => {
  const me = await caller(req);
  if (me.role !== "admin") throw new HttpError(403, "Admins only.");
  const outcome = String(body.outcome);
  if (!["refund", "release", "rework"].includes(outcome)) throw new HttpError(400, "Unknown outcome.");
  const { data: d } = await admin.from("disputes").select("*, projects(*)").eq("id", body.dispute_id).single();
  if (!d || d.status !== "open") throw new HttpError(409, "This dispute is not open.");
  const p = d.projects;
  const { data: held } = await admin.from("milestones").select("*").eq("project_id", p.id).eq("status", "funded");

  // Unfreeze first so payOut's checks pass, then move the money.
  await admin.from("projects").update({ dispute_open: false }).eq("id", p.id);
  for (const m of held ?? []) {
    if (outcome === "refund") {
      const r = await stripe.refunds.create({ payment_intent: m.payment_intent }, { idempotencyKey: `refund_${m.id}` });
      await admin.from("milestones").update({ status: "refunded", refund_id: r.id }).eq("id", m.id);
    } else if (outcome === "release") {
      await payOut(m, p);
    }
  }
  await admin.from("disputes").update({ status: "resolved", resolution: outcome, resolved_at: new Date().toISOString() }).eq("id", d.id);
  return json({ resolved: true });
});
