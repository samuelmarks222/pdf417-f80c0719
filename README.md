# PDF417.LIVE

## Project info

Online PDF417 barcode generation tools for authorized educational and testing workflows.

## How can I edit this code?

There are several ways of editing your application.

The only requirement is having Node.js & npm installed - [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)

Follow these steps:

```sh
# Step 1: Clone the repository using the project's Git URL.
git clone <YOUR_GIT_URL>

# Step 2: Navigate to the project directory.
cd <YOUR_PROJECT_NAME>

# Step 3: Install the necessary dependencies.
npm i

# Step 4: Start the development server with auto-reloading and an instant preview.
npm run dev
```

**Edit a file directly in GitHub**

- Navigate to the desired file(s).
- Click the "Edit" button (pencil icon) at the top right of the file view.
- Make your changes and commit the changes.

**Use GitHub Codespaces**

- Navigate to the main page of your repository.
- Click on the "Code" button (green button) near the top right.
- Select the "Codespaces" tab.
- Click on "New codespace" to launch a new Codespace environment.
- Edit files directly within the Codespace and commit and push your changes once you're done.

## What technologies are used for this project?

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## How can I deploy this project?

Build the production bundle with `npm run build`, then deploy the generated `dist` directory to your hosting provider.

## Credits and payments (Supabase)

The existing Vite application uses Supabase for Google sign-in, user credit balances, the transaction ledger, package configuration, payment records, and server-side provider integrations. Do not put service-role, SasaPay, or Plisio credentials in `VITE_*` variables.

### Configure the project

1. Create or select a Supabase project and configure `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the frontend hosting environment (Vercel) (or copy `.env.example` to `.env.local`). Vite explicitly maps only these two values into its client bundle; the publishable key is intended for browser use, and database access is restricted by RLS. The equivalent `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` names are also supported. Payment-provider variables do not belong in Vercel: configure them as Supabase Edge Function secrets in step 4.
2. In Supabase Authentication, enable Google and configure the Google OAuth client. Add the Supabase callback URL (`https://<project-ref>.supabase.co/auth/v1/callback`) in Google Cloud, and allow the deployed app URL plus `http://localhost:5173/account` in Supabase redirect URLs.
3. Link the Supabase CLI to the project and apply the database migration:

   ```sh
   supabase link --project-ref <project-ref>
   supabase db push
   ```

   For an existing project, check `supabase migration list` and `supabase db push --dry-run` first. If a migration was already applied manually in the SQL Editor but is missing from the migration history, verify its schema and repair the history before pushing; do not blindly rerun an already-applied migration.

4. If existing SasaPay payments still need callback verification, configure the legacy Edge Function secrets in Supabase (never in the frontend):

   ```sh
   supabase secrets set APP_ORIGIN=https://pdf417.live
   supabase secrets set SASAPAY_BASE_URL=https://api.sasapay.app
   supabase secrets set SASAPAY_CLIENT_ID=<rotated-SasaPay-client-id>
   supabase secrets set SASAPAY_CLIENT_SECRET=<rotated-SasaPay-client-secret>
   supabase secrets set SASAPAY_MERCHANT_CODE=<merchant-code>
   ```

   The Account page offers manual crypto only for new checkouts. Keep the SasaPay secrets only while pending or historical SasaPay payments may still need callback verification. Set `SASAPAY_BASE_URL` to the matching production API host; the function adds `/api/v1` automatically if it is not already present. The default status path is `payments/transaction-status/`; if your merchant's active API documents a different path, set optional `SASAPAY_STATUS_PATH`. Admins configure receiving addresses in Admin → Website → Crypto payment wallets; each address can be changed there without redeploying, and a blank address disables that coin. Addresses are public to buyers, so use only wallets you control and ensure each matches the displayed coin/network: BTC on Bitcoin, LTC on Litecoin, ETH on Ethereum (ERC-20), USDT on Tron (TRC-20), and USDC on Ethereum (ERC-20). Buyers see instructions to contact the admin through the site's Telegram support chat after paying. Admins verify receipt (including network, recipient, amount, and confirmations for on-chain payments) before selecting "Approve & credit"; that action immediately grants the package credits. Plisio is no longer offered for new checkouts; keep `PLISIO_API_KEY` set only if you still need to process callbacks or reconcile older Plisio payments.
5. Deploy the Edge Functions:

   ```sh
   supabase functions deploy create-payment
   supabase functions deploy submit-crypto-payment
   supabase functions deploy payments-webhook
   supabase functions deploy admin-reconcile-payment
   ```

   Set the frontend variables in the hosting provider and rebuild/redeploy the Vite app. The SasaPay callback uses the deployed Supabase function URL ending in `/payments-webhook?provider=sasapay`. The webhook function intentionally disables gateway JWT verification because payment providers do not send a Supabase user token; it verifies older Plisio callbacks and checks SasaPay status using the server-side API.
6. Apply the `20261029000200_set_initial_admin.sql` migration, then sign in with Google using the verified `samuelmarks222@gmail.com` account. The migration grants this account the admin role whether its profile already exists or is created later. Admin access is stored and checked in Supabase; it is not granted by a client-side email check. The Admin dashboard link appears in the site header and on the account page. Package defaults are seeded only when absent, so package edits survive future deployments. Admins can update the ten seeded packages, and confirmed payments retain the package quantity and USD price captured at checkout.

   The `/admin` page also includes site appearance, homepage content, and SEO settings. Apply the migrations before using this section. Administrators can update the public site name and tagline, upload a PNG/JPEG/WebP/GIF/SVG/AVIF logo and social-sharing image or a PNG/SVG/ICO favicon directly to the `site-assets` Supabase Storage bucket, and edit homepage and SEO content. Each upload is limited to 2 MB; uploaded images are publicly readable and only administrators can upload to the bucket. Other settings are stored in `public.site_settings`, read publicly, and writable only through an administrator-checked RPC. The shared header, homepage, footer, favicon, and document metadata use the saved values. Payment provider credentials remain Supabase Edge Function secrets and are never exposed in the browser or admin UI. The latest homepage copy defaults are set by `20261028204500_homepage_barcode_copy.sql`; it updates only a site-settings row that still has the original uncustomized homepage copy.

### VCAM PRO prepaid access

The dedicated `/vcam-pro` page offers VCAM PRO plans for **$100/1 month**, **$300/5 months**, and **$700/1 year**, separate from the PDF417 credit packages in the Account page. These are one-time manual-crypto payments, not auto-renewing subscriptions. VCAM PRO uses its own wallet addresses, configured separately from barcode credit wallets in Admin → Website settings. Payments are recorded as VCAM PRO access, not barcode credits. After sending payment, buyers click **PAID** to open the support confirmation panel and chat directly with the admin; the payment ID is included in the message. Access starts only after an administrator verifies and approves the payment. Buying another plan while access is active extends the expiry from the current expiry.

Apply the `20261218000100_vcam_prepaid_licenses.sql`, `20261218000200_vcam_separate_crypto_wallets.sql`, and `20261218000300_fix_vcam_payment_approval.sql` migrations before deploying the website update. If earlier migrations were already applied, apply only the new migrations that are not yet in the project's migration history; do not rerun applied migrations. The approval fix should be applied before retrying any pending VCAM PRO payment. Then deploy the functions:

```sh
supabase functions deploy create-vcam-payment
supabase functions deploy submit-vcam-payment
supabase functions deploy admin-approve-vcam-payment
supabase functions deploy create-vcam-activation-code
supabase functions deploy activate-vcam-device
supabase functions deploy check-vcam-device
supabase functions deploy download-vcam-apk
```

The migration creates a private `vcam-releases` Storage bucket. In the private `princegilton123-byte/VCAMPRO` repository, configure the existing release-signing secrets plus `VCAM_SUPABASE_SERVICE_ROLE_KEY` in GitHub Actions; the project URL is shared with the Android build through its Gradle configuration, so no URL secret is needed. A pushed version tag uploads the signed APK and SHA-256 metadata to private storage. The VCAM PRO page issues a five-minute signed download link only to users with an active license. After payment approval, the user creates a single-use activation code on that page and enters it in the Android app; the code expires after 15 minutes. The app checks its device license online at launch and automatically locks when its prepaid term expires.

### Verification notes

- Credit deductions are atomic database RPCs; failed barcode rendering is not charged, and successful payment credits are granted once in a locked, idempotent database transaction.
- Payment status changes and admin credit adjustments are recorded. Provider callbacks and verification errors are available in the admin panel. Manual crypto approval is available only to admins and should be used only after independently verifying receipt; when no transaction hash is available, the admin confirms receipt directly.
- VCAM PRO access is recorded separately from barcode credits. Activation codes are stored as hashes, device tokens are stored as hashes, and the APK bucket is private; only the license-protected Edge Functions issue customer download links.
- The project does not include Supabase project credentials, Google OAuth credentials, or SasaPay/Plisio merchant credentials. Provider sandbox flows, Google sign-in, webhook delivery, and production conversion rates must be tested/configured in the merchant's Supabase/provider accounts before launch. No successful test payment is assumed.
