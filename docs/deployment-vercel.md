# AfyaLink deployment on Vercel

## Architecture

- **Frontend:** React 18/Vite single-page app, built to `frontend/dist`.
- **API:** Existing Node.js/Express app, served by the shared Vercel function in `api/index.js`. The `/api/:path*` rewrite preserves the API path and query string before dispatching to the existing Express routes; it does not replace them with mock endpoints.
- **Database:** MongoDB through Mongoose. Vercel must use an existing reachable hosted MongoDB database. A local `localhost` database is not reachable from Vercel, and this deployment does not copy or delete records.
- **Authentication:** Existing bcrypt password hashes, JWT bearer tokens, role checks, and facility scoping are retained. The browser stores its JWT in `localStorage`.
- **Payments:** Existing M-Pesa Daraja and Stripe routes remain in the Express app. Provider credentials stay in server-side Vercel environment variables.

The Vercel project uses the repository root as its **Root Directory** and the **Other** framework preset. Its Production alias is `https://afya-link-inky.vercel.app`. The frontend no longer embeds the old Render host. The Vercel function and same-domain API routing are deployed, but database-backed flows remain unverified until the MongoDB connection is restored. No Render deployment or Render environment settings were changed or verified.

## API route inventory

`/api/health` is the public Vercel API health check and includes the database connection state. The existing Express `/health` route remains for local or long-running server use.

| Route prefix | Endpoints | Access |
|---|---|---|
| `/api/auth` | `POST /register`, `POST /login`, `GET /me`, `POST /logout` | Login/registration public; profile/logout require JWT |
| `/api/users` | `PUT /profile`, `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id` | JWT; staff management endpoints are administrator/facility scoped |
| `/api/patients` | `GET /`, `POST /`, `GET /handover`, `GET /handover/staff`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/visits`, `POST /:id/handovers`, `GET /:id/audit` | JWT; clinical, healthcare-worker, or administrator access according to endpoint |
| `/api/emergency` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/status`, `PATCH /:id/assign` | JWT; status and assignment updates are staff-restricted |
| `/api/referrals` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/status` | JWT; healthcare or authorized clinical staff |
| `/api/notifications` | `GET /`, `PATCH /read-all`, `DELETE /read`, `PATCH /:id/read`, `DELETE /:id` | JWT; current user only |
| `/api/analytics` | `GET /dashboard`, `GET /emergencies`, `GET /referrals` | JWT; healthcare staff or specifically authorized roles |
| `/api/dashboard` | `GET /stats` | JWT; authorized dashboard administrators |
| `/api/facilities` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/status` | JWT; administrator and facility-scoped |
| `/api/fundraising` | `GET /campaigns`, `GET /campaigns/:id`, `GET /payment-methods`, `POST /donations`, `GET /donations/me`, `GET /donations/:reference`, `POST /mpesa/callback`, `POST /mpesa/b2c/result`, `POST /mpesa/b2c/timeout`, `POST /stripe/webhook`, `GET /admin/campaigns`, `POST /admin/campaigns`, `PATCH /admin/campaigns/:id/review`, `GET /admin/donations`, `GET /admin/payouts`, `GET /admin/payout-recipients`, `POST /admin/payout-recipients`, `POST /admin/payouts`, `GET /admin/financial-audit` | Public campaign/payment-method reads and provider callbacks; donor routes require JWT; admin routes require authorized facility-scoped staff |

## Vercel project settings

Set these project settings before deploying:

| Setting | Value |
|---|---|
| Root Directory | Repository root (not `frontend`) |
| Framework Preset | Other |
| Install Command | `npm ci --prefix backend && npm ci --prefix frontend` |
| Build Command | `npm run build --prefix frontend` |
| Output Directory | `frontend/dist` |

`vercel.json` contains the API rewrite, build, and SPA fallback configuration. Do not remove the root `api/` function or change the project root back to `frontend`.

## Environment variables

Configure backend secrets for Vercel **Production** and any environment used for API testing. Never place backend secrets in a `VITE_*` variable.

| Variable | Required | Notes |
|---|---:|---|
| `MONGO_URI` | Yes | Connection string for the existing hosted MongoDB database; never use `localhost`. Preserve existing records. The backend trims surrounding whitespace, encodes raw credential characters, and authenticates against `admin`; the supplied Atlas password must still match the database user. |
| `JWT_SECRET` | Yes | At least 32 characters; keep stable between deployments so issued tokens remain valid. |
| `CLIENT_URL` | Yes | Exact HTTPS frontend origin, e.g. `https://afya-link-inky.vercel.app`, without a trailing path. |
| `DASHBOARD_ADMIN_EMAIL` | Yes | Email of the existing configured system administrator. Do not create a new account for deployment. |
| `NODE_ENV` | Recommended | `production`; Vercel production deployments generally set this automatically. |
| `JWT_EXPIRE` | No | Defaults to `7d`. |
| `CORS_ALLOWED_ORIGINS` | Preview only | Comma-separated exact HTTPS preview origins; do not allow every `vercel.app` origin. Same-domain production requests do not need cross-origin access. |
| `VITE_API_BASE_URL` | Recommended | Set to `/api` for Production and Preview. Production is configured to use `/api`; do not set it to the old Render origin. The frontend also defaults to `/api`. |
| `VITE_DASHBOARD_ADMIN_EMAIL` | Yes for system-admin UI | Must match `DASHBOARD_ADMIN_EMAIL`; this public build variable is used only for frontend role-gating, not as a credential. |
| `DARAJA_ENVIRONMENT` | Payment use | Start with `sandbox`. |
| `DARAJA_LIVE_ENABLED` | Payment use | Keep `false` until production collections are approved. |
| `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE`, `DARAJA_PASSKEY` | M-Pesa | Use Safaricom sandbox credentials for testing. |
| `DARAJA_TRANSACTION_TYPE` | No | Defaults to `CustomerPayBillOnline`. |
| `DARAJA_CALLBACK_URL` | M-Pesa | `https://afya-link-inky.vercel.app/api/fundraising/mpesa/callback`. |
| `PAYMENT_PII_HASH_SECRET` | M-Pesa | Long, random application secret; keep stable because it hashes phone numbers. |
| `DARAJA_B2C_ENABLED`, `DARAJA_B2C_LIVE_ENABLED` | Payouts | Keep both `false` until sandbox testing and production approval. |
| `DARAJA_B2C_INITIATOR_NAME`, `DARAJA_B2C_SECURITY_CREDENTIAL` | B2C payouts | Approved initiator and environment-specific encrypted credential; never use the plaintext initiator password. |
| `DARAJA_B2C_RESULT_URL`, `DARAJA_B2C_TIMEOUT_URL` | B2C payouts | HTTPS routes on the Vercel origin: `/api/fundraising/mpesa/b2c/result` and `/api/fundraising/mpesa/b2c/timeout`. |
| `DARAJA_B2C_CALLBACK_TOKEN` | B2C payouts | Random secret of at least 32 characters. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Optional card payments | Use test-mode values and register `https://afya-link-inky.vercel.app/api/fundraising/stripe/webhook`. |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `ALERT_EMAIL` | Optional email | Configure only if email receipts/alerts are needed. |

`frontend/.env.example` contains a placeholder password, not a working credential, and `.env.example` files do not configure Vercel. In the Vercel project settings, add the real `MONGO_URI` privately for the **Production** environment and redeploy. Keep it pointed at the existing `cluster0.5lelmjp.mongodb.net` cluster and `afyalink` database; do not put it in a `VITE_*` variable or commit it. The Atlas database user must have the needed access to `afyalink`, and Atlas Network Access must permit the Vercel deployment's outbound connectivity.

Do not copy `backend/.env` into Vercel or commit it. The project excludes this local file. If the existing database is only on a developer machine, it must first be backed up and migrated to a hosted MongoDB service; no records are copied by this deployment.

## Deployment and verification

1. Verify Vercel's Root Directory is the repository root and apply the project settings above.
2. Set `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and `DASHBOARD_ADMIN_EMAIL` privately in Vercel. Mirror the administrator email in `VITE_DASHBOARD_ADMIN_EMAIL`. Set `VITE_API_BASE_URL=/api`; rebuild the frontend after any change to a `VITE_*` variable.
3. Configure payment variables only when using the matching provider. Keep all live-payment flags disabled while validating with sandbox credentials.
4. Deploy and check `https://afya-link-inky.vercel.app/api/health`; it must return `success: true` and `databaseConnected: true`.
   The health response also reports `apiStatus` and `databaseName`. If Atlas is unavailable, it returns HTTP 503 with `databaseConnected: false` and does not include credentials or connection details.
5. Test registration, valid/invalid login, token-backed profile access, role-denied dashboards, logout/relogin, patient-data authorization, and payment-method availability using test accounts and synthetic data.
6. Test Daraja callbacks with sandbox provider traffic and Stripe webhooks with test-mode events. Do not initiate real payments or mark callbacks as successful without provider verification.
7. Remove old Render resources only after the Vercel API, existing database, authentication, and required callback routes have all been confirmed in production.

## Latest production verification

The latest Vercel deployment (`dpl_GBU7H6FqksZ89kZLPmx4J9DLPW9N`) is Ready and aliased to `https://afya-link-inky.vercel.app`. The frontend build succeeded and nested API requests reach the Vercel function. The backend explicitly selects `afyalink`, reuses a module-level connection promise, and caps each function instance's pool at 10 connections with an 8-second server-selection timeout. It trims the Mongo URI, percent-encodes raw credential characters, and sets `authSource=admin`.

Production diagnostics confirmed the URI's host and username match the stated Atlas configuration, but the saved value has surrounding whitespace and unescaped reserved characters in the password. The code now normalizes those formatting issues. Atlas still rejects authentication with code `8000` (`AtlasError`); `/api/health`, login, and handover requests therefore return HTTP 503. This indicates the remaining blocker is the Atlas credential/user configuration (for example, the password stored in Vercel does not match the Atlas database user's password); it cannot be corrected or verified without resetting/checking that database user's credentials in Atlas. Vercel's sensitive secret value was not retrieved or printed. Production login, registration, patient reads/writes, and handover have not passed. No database records were changed.

Before storing real patient data, confirm hosting data-processing terms, region/residency, access controls, retention, and incident-response terms meet AfyaLink's legal and health-data obligations. The JWT remains in browser `localStorage`; review the XSS threat model before relying on it for sensitive records.
