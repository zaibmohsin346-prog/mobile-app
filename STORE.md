# Store submission guide

Everything the app needs in code is done. The steps below need **your** accounts, so you run them.

## 0. Before you start (one-time)
| What | Where | Cost |
|---|---|---|
| Apple Developer Program (organisation account needs a D-U-N-S number) | developer.apple.com/programs | USD 99/year |
| Google Play Console | play.google.com/console | USD 25 once |
| Expo account | expo.dev | free |
| Supabase project live with all 3 migrations run and functions deployed | see README | free tier ok |
| Stripe account switched to **live** keys | dashboard.stripe.com | per-transaction |

## 1. Publish the privacy policy
The policy is `docs/privacy.html`. Fill in the bracketed company details, then on GitHub: **Settings → Pages → Deploy from branch → main / docs**.
Your URLs become:
- Privacy: `https://zaibmohsin346-prog.github.io/mobile-app/privacy.html`
- Account deletion (Google asks for this): `https://zaibmohsin346-prog.github.io/mobile-app/privacy.html#delete`

## 2. Production settings
Put the **live** values in EAS (not in git):
```bash
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://YOUR.supabase.co --visibility plaintext
```
```bash
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value YOUR_ANON_KEY --visibility plaintext
```
```bash
npx eas-cli@latest env:create --environment production --name EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY --value pk_live_xxx --visibility plaintext
```
Then link the project (adds the EAS project id that push notifications need):
```bash
npx eas-cli@latest init
```

## 3. Build
```bash
npx eas-cli@latest build --platform all --profile production
```
EAS creates the iOS certificates, Android keystore and push keys for you when asked. Say **yes**.

## 4. Create the store entries
**App Store Connect** → My Apps → + → bundle ID `ae.buildlink.app`, name "BuildLink". Copy the Apple ID number it shows into `eas.json` → `ascAppId`.
**Play Console** → Create app → "BuildLink", free, app.

## 5. Submit
```bash
npx eas-cli@latest submit --platform ios --latest
```
```bash
npx eas-cli@latest submit --platform android --latest
```
Android goes to the **internal testing** track as a draft first. Google requires new personal developer accounts to run a closed test with 12 testers for 14 days before production. Organisation accounts skip this.

## 6. Listing text (copy and paste)
- **Name:** BuildLink
- **Subtitle (iOS, 30):** Renovate with escrow-safe pay
- **Short description (Android, 80):** Post your renovation, compare verified UAE contractors, pay safely by stage.
- **Category:** House & Home (Android) · Lifestyle (iOS)
- **Keywords (iOS):** renovation,contractor,fit-out,UAE,Dubai,escrow,villa,kitchen,bathroom,maintenance
- **Description:**
  > Renovating in the UAE? Post your project once and get quotes from contractors our team has checked: trade licence, insurance and past work.
  >
  > • Compare quotes side by side: price, timeline and warranty
  > • Chat with contractors before you decide
  > • Pay into escrow in three stages. Money is released only when you approve the work
  > • Raise a dispute and our team steps in; payments pause until it is settled
  > • Live updates as your job moves from site visit to handover
  >
  > For contractors: find steady, qualified jobs, quote in minutes and get paid straight to your UAE bank account through Stripe.

## 7. Questionnaires
**Apple App Privacy** – Data linked to the user, not used for tracking: Contact info (name, email, phone), User content (photos, messages, documents), Identifiers (user ID), Purchases (payment history). Tracking: **No**.
**Google Data safety** – Collected: name, email, phone, photos, files and docs, messages, purchase history, device IDs (push token). Encrypted in transit: yes. Users can request deletion: yes (link above). Shared: payment info with Stripe as processor.
**Payments** – Renovation work is a physical service, so Stripe is allowed; no in-app purchase is needed. Say so in review notes if asked.
**Content rating** – no objectionable content; users can message each other.
**Export compliance** – already answered in the app config (standard encryption only).

## 8. Review notes (both stores)
Reviewers can't receive email codes, so give them a password account:
1. Supabase → Authentication → Users → **Add user** → `review@yourdomain.ae` with a strong password, "Auto confirm" on.
2. Sign in once in the app as that user, choose Client, and post a demo project. Optionally make a second, verified contractor account that quotes on it.
3. In review notes write: *"Tap 'Sign in with a password' on the first screen and use the account below. Payments are for physical renovation services, processed by Stripe."* and paste the login.

## 9. Screenshots
Needed: iPhone 6.9" (1320×2868) and Android phone (1080×1920 or larger), 3–8 each. Take them on a real build: Home, a project with quotes, Job & payments, Chat, Find work.

## 10. Ready-made store images
- `store/screenshots/ios/` – 5 App Store screenshots, 1320×2868 (iPhone 6.9")
- `store/screenshots/android/` – 5 Play Store screenshots, 1080×1920
- `store/graphics/play-feature-graphic.png` – Play feature graphic, 1024×500
- `store/graphics/play-icon-512.png` – Play high-res icon, 512×512
