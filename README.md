# BuildLink

UAE renovation marketplace with stage-based escrow. Clients post projects, verified contractors quote, clients award a quote and pay into escrow by milestone (30 / 40 / 30), and money is released to the contractor as stages are completed. Admins verify contractors and settle disputes.

**Stack:** Expo (React Native, expo-router) · Supabase (Postgres + row level security, auth, storage, realtime, Edge Functions) · Stripe (PaymentSheet + Connect Express payouts, AED).

## Setup

### 1. Supabase
1. Create a project at supabase.com.
2. SQL editor → run `supabase/migrations/20261220000000_init.sql` (or `supabase db push`).
3. Authentication → Providers → Email: enable, and set the email template to send the **OTP code** (`{{ .Token }}`).
4. Sign up in the app once, then make yourself admin in the SQL editor:
   ```sql
   update profiles set role = 'admin' where id = (select id from auth.users where email = 'you@example.com');
   ```

### 2. Stripe
1. Enable **Connect** (Express) in your Stripe dashboard. The platform account must support AED.
2. Set the function secrets (never commit these):
   ```bash
   supabase secrets set STRIPE_SECRET_KEY=sk_test_... STRIPE_WEBHOOK_SECRET=whsec_... PLATFORM_FEE_PCT=10 APP_RETURN_URL=buildlink://account
   ```
3. Deploy the functions:
   ```bash
   supabase functions deploy create-payment-intent release-milestone connect-onboard resolve-dispute delete-account
   supabase functions deploy stripe-webhook --no-verify-jwt
   ```
4. Stripe → Developers → Webhooks → add `https://YOUR-PROJECT.supabase.co/functions/v1/stripe-webhook` with events `payment_intent.succeeded`, `payment_intent.payment_failed`, `payment_intent.canceled`, `account.updated`.

### 3. App
```bash
cp .env.example .env   # fill in the three public keys
npm install
npx eas build --profile development --platform android   # or ios
npx expo start --dev-client
```
Stripe's native SDK does not run in Expo Go, so use a development build.

## Store submission
See **STORE.md**. Run `supabase/migrations/20261222000000_account_deletion.sql` and deploy the `delete-account` function first.

## Push notifications
1. Run `npx eas init` once so the app gets an EAS project id (needed for push tokens).
2. Android: add your Firebase `google-services.json` to EAS credentials (`npx eas credentials`). iOS: EAS sets up the push key on your first build.
3. Run `supabase/migrations/20261221000000_push.sql`. It turns on `pg_net`, and triggers send pushes through Expo for:
   new quote → client · new message → the other person · job won → contractor · stage moved → client ·
   payment in escrow / released → contractor · refund → client · verification decision → contractor ·
   dispute opened → other party and admins · dispute resolved → both.
Tapping a notification opens the right screen. People can switch them off in Profile. Pushes only arrive on real phones, not simulators.

## How money moves
- Award → three milestones are created (30% / 40% / 30%), unlocking at stages Materials, Snagging and Handover.
- Client funds a milestone → PaymentIntent charged to the platform → webhook marks it **funded**.
- Client releases → transfer to the contractor's connected account minus the platform fee.
- Dispute → stage changes and releases freeze until an admin refunds, releases, or orders rework.

## Project layout
- `src/app` – screens (client tabs, contractor tabs, project, job & payments, chat, admin)
- `src/lib` – Supabase client, auth, theme, file uploads
- `supabase/migrations` – schema, policies, RPCs, storage buckets
- `supabase/functions` – Stripe Edge Functions (Deno)
