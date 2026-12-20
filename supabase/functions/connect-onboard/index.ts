// Contractor sets up payouts: creates their Stripe Express account once, then returns
// a Stripe-hosted onboarding link (bank details and ID are collected by Stripe, not us).
import { admin, caller, HttpError, json, serve, stripe } from "../_shared/util.ts";

serve(async (req, body) => {
  const me = await caller(req);
  if (me.role !== "contractor") throw new HttpError(403, "Only contractors receive payouts.");
  let account = me.stripe_account_id;
  if (!account) {
    account = (await stripe.accounts.create({
      type: "express", country: "AE",
      capabilities: { transfers: { requested: true } },
      business_type: "company",
      metadata: { user_id: me.id },
    })).id;
    await admin.from("profiles").update({ stripe_account_id: account }).eq("id", me.id);
  }
  const back = String(body.return_url ?? Deno.env.get("APP_RETURN_URL") ?? "https://buildlink.ae");
  const link = await stripe.accountLinks.create({ account, type: "account_onboarding", refresh_url: back, return_url: back });
  return json({ url: link.url });
});
