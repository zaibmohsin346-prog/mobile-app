// Transfers a funded milestone (minus the platform fee) to the contractor.
import { admin, feePct, fils, HttpError, stripe } from "./util.ts";

export async function payOut(m: Record<string, any>, p: Record<string, any>) {
  const { data: pro } = await admin.from("profiles").select("stripe_account_id, payouts_enabled").eq("id", p.awarded_to).single();
  if (!pro?.stripe_account_id || !pro.payouts_enabled) {
    throw new HttpError(409, "The contractor has not finished payout setup yet. We have asked them to.");
  }
  const amount = fils(m.amount * (1 - feePct() / 100));
  const t = await stripe.transfers.create({
    amount, currency: "aed", destination: pro.stripe_account_id,
    source_transaction: m.charge_id, transfer_group: `project_${p.id}`,
    metadata: { milestone_id: m.id, project_id: p.id },
  }, { idempotencyKey: `release_${m.id}` });
  await admin.from("milestones").update({ status: "released", transfer_id: t.id, released_at: new Date().toISOString() }).eq("id", m.id);
  const { count } = await admin.from("milestones").select("id", { count: "exact", head: true }).eq("project_id", p.id).neq("status", "released");
  if (count === 0) await admin.from("projects").update({ status: "done" }).eq("id", p.id);
  return { released: true };
}
