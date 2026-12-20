// Client funds one milestone into escrow. Money lands in the BuildLink platform account
// and stays there until the client releases it (see release-milestone).
import { admin, caller, fils, HttpError, json, serve, stripe } from "../_shared/util.ts";

serve(async (req, body) => {
  const me = await caller(req);
  const { data: m } = await admin.from("milestones").select("*, projects(*)").eq("id", body.milestone_id).single();
  if (!m) throw new HttpError(404, "Milestone not found.");
  const p = m.projects;
  if (p.owner_id !== me.id) throw new HttpError(403, "Only the client can fund this milestone.");
  if (p.dispute_open) throw new HttpError(409, "Payments are paused while a dispute is open.");
  if (!["unfunded", "processing"].includes(m.status)) throw new HttpError(409, "This milestone is already funded.");

  // One Stripe customer per client, so saved cards work next time.
  const { data: { user } } = await admin.auth.admin.getUserById(me.id);
  let customer = (user?.app_metadata as Record<string, string>)?.stripe_customer_id;
  if (!customer) {
    customer = (await stripe.customers.create({ name: me.name, email: user?.email, phone: user?.phone, metadata: { user_id: me.id } })).id;
    await admin.auth.admin.updateUserById(me.id, { app_metadata: { stripe_customer_id: customer } });
  }

  // Reuse an unfinished PaymentIntent instead of creating duplicates.
  let pi = m.payment_intent ? await stripe.paymentIntents.retrieve(m.payment_intent) : null;
  if (!pi || ["canceled", "succeeded"].includes(pi.status)) {
    pi = await stripe.paymentIntents.create({
      amount: fils(m.amount),
      currency: "aed",
      customer,
      automatic_payment_methods: { enabled: true },
      transfer_group: `project_${p.id}`,
      description: `BuildLink escrow · ${p.title} · ${m.title}`,
      metadata: { milestone_id: m.id, project_id: p.id },
    }, { idempotencyKey: `fund_${m.id}_${m.payment_intent ?? "new"}` });
    await admin.from("milestones").update({ payment_intent: pi.id, status: "processing" }).eq("id", m.id);
  }
  const key = await stripe.ephemeralKeys.create({ customer }, { apiVersion: "2024-06-20" });
  return json({ paymentIntent: pi.client_secret, ephemeralKey: key.secret, customer });
});
