# 3pine storefront

A responsive botanical home-fragrance shop built with React, Vite, Tailwind CSS and an Express API. The local edition persists PostgreSQL data with PGlite. The hosted configuration uses Supabase PostgreSQL, Auth and Storage, with optional Razorpay online payments.

## Run locally

Use Node 22.13 or later. Run `npm ci`, then `npm run dev`. Open the local URL printed by Vite. The first request initialises the catalogue and creates the local database in `.data/`. Local accounts support email and password. Guest orders, saved products and the bag follow the browser session. Signing in associates the guest shopping activity with the account.

Stop the local server before provisioning an administrator. Run `npm run admin:create -- owner@example.com` with a new email address. The command prints a generated password once. Restart the server, sign in from the account icon, and choose **Store dashboard**. Administrators can manage products, variant prices, categories, promotions, banners, order statuses and review publication. Removing a product archives it to preserve order history.

For a local production build, run `npm run build` and `npm start`. The default port is 4173.

## Supabase and Vercel

1. Create a Supabase project. Run `db/schema.sql`, `db/seed.sql` and `db/supabase.sql` in that order using the SQL editor. Apply the seed only once.
2. Copy `.env.example` to `.env.local` for development. Configure the same variables in Vercel for hosted use. Supply the server-only database connection from Supabase's Connect panel. Use a pooled connection with verified TLS for serverless deployment. Supply the project URL and public anonymous or publishable key in the two VITE_SUPABASE variables.
3. Enable email sign-in in Supabase Auth. Set the project's Site URL and permitted redirects to the storefront origin. Hosted customers receive an email magic link. Set an authorised user's `app_metadata.role` to `admin` through a trusted Supabase administration interface. Renew the user's session before opening the dashboard.
4. The product-images bucket accepts JPEG, PNG and WebP images up to 8 MB. Administrators can upload from the image field of a product or banner form. The catalogue stores its public URL. Supplied product photography can also be copied into `public/images/` and referenced directly.
5. Import this directory into Vercel with the Vite preset, build command `npm run build` and output directory `dist`. The serverless entry point is `api/index.js`. Apply the SQL before opening the deployed site.
6. To enable online checkout, configure server-only Razorpay key ID and secret, and automatic capture on the merchant account. Validate a full transaction with test credentials before enabling live payments. The API creates the gateway order, verifies the payment signature and checks captured status, amount, currency and order ownership. Register the payment.captured webhook at /api/razorpay/webhook and set RAZORPAY_WEBHOOK_SECRET to the matching signing secret. This reconciles successful payments if the shopper closes the browser before confirmation. Cash on delivery works without merchant credentials.

All catalogue and customer operations go through the API. The database owner connection is server-only. Row-level security and explicit revocation prevent browser roles from accessing the commerce tables directly. The Storage upload policy checks the administrator's signed Auth metadata.

## Verification

- `npm test` runs the commerce and role checks against an isolated in-memory PostgreSQL database and a local Auth fixture.
- `npm run test:e2e` launches an isolated Vite server and verifies the shopping journey in installed Google Chrome at 1440, 820 and 390 pixels. Screenshots are written to the ignored test-results folder.
- `npm run build` creates the production bundle.

## Content and assets

The workspace started empty. The seven reference screenshots and original product photographs were unavailable during implementation. Both banner slides, generated product photographs, prices, ingredient descriptions, policies and support email are provisional. Replace these with approved merchant content before launch. The footer social action shares the storefront. A brand social profile URL can be substituted when available.
# 3pine-e-commere-
