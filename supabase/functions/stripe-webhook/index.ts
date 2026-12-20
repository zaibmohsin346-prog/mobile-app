// Stripe tells us when a payment succeeds or fails, and when a contractor finishes payout setup.
// Deploy with --no-verify-jwt; requests are verified with the webhook signing secret instead.
import { admin, stripe } from "../_shared/util.ts";

Deno.serve(async (req) => {
  const sig = req.headers.get("stripe-signature");
  const raw = await req.text();
  let event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, sig!, Deno.env.get("STRIPE_WEBHOOK_SECRET")!);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }
  switch (event.type) {
    case "payment_intent.succeeded": {
      const pi = event.data.object;
      await admin.from("milestones")
        .update({ status: "funded", charge_id: pi.latest_charge as string, funded_at: new Date().toISOString() })
        .eq("payment_intent", pi.id).in("status", ["unfunded", "processing"]);
      break;
    }
    case "payment_intent.payment_failed":
    case "payment_intent.canceled": {
      const pi = event.data.object;
      await admin.from("milestones").update({ status: "unfunded" }).eq("payment_intent", pi.id).eq("status", "processing");
      break;
    }
    case "account.updated": {
      const a = event.data.object;
      await admin.from("profiles").update({ payouts_enabled: !!a.payouts_enabled }).eq("stripe_account_id", a.id);
      break;
    }
  }
  return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
});
