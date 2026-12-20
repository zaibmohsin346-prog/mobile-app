// Client releases a funded milestone: BuildLink keeps its fee and transfers the rest
// to the contractor's Stripe account.
import { admin, caller, HttpError, json, serve } from "../_shared/util.ts";
import { payOut } from "../_shared/payout.ts";

serve(async (req, body) => {
  const me = await caller(req);
  const { data: m } = await admin.from("milestones").select("*, projects(*)").eq("id", body.milestone_id).single();
  if (!m) throw new HttpError(404, "Milestone not found.");
  const p = m.projects;
  if (p.owner_id !== me.id) throw new HttpError(403, "Only the client can release this payment.");
  if (p.dispute_open) throw new HttpError(409, "Payments are frozen while a dispute is open.");
  if (m.status !== "funded") throw new HttpError(409, "Only funded milestones can be released.");
  if (p.stage < m.unlock_stage) throw new HttpError(409, "This payment unlocks at a later stage.");
  return json(await payOut(m, p));
});
