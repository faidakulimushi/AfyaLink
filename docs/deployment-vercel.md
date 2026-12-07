# AfyaLink deployment: Vercel frontend and hosted API

## What is in this project

- **Frontend:** React 18 single-page app built with Vite. Its production output is `frontend/dist`.
- **API:** Node.js 18+ / Express. It runs as a long-lived server with `npm start` and exposes `/health` plus `/api/*`.
- **Database:** MongoDB via Mongoose. The current local configuration points to a loopback MongoDB instance; this is not a permanent production database.
- **Authentication and authorization:** JWT Bearer tokens; the React app currently stores its token in browser `localStorage`. API routes use role checks and facility scoping. Patient routes require authentication; clinical access is further restricted by role. Public campaign browsing and payment-provider callbacks are deliberate public exceptions.
- **Persistence models:** users, facilities, patients, clinical visits, handovers, emergency cases, referrals, notifications, campaigns, donations, payouts, payout recipients, and patient/financial audit logs.

This setup does not convert the current Express listener into Vercel Functions: it expects a long-lived Node process and connects to MongoDB at startup. Making it serverless would require changing its process and database-connection lifecycle. The recommended deployment is therefore a Vercel static frontend plus a separate Render Node web service for the API. No backend features are removed or replaced.

## API route inventory

`/health` is a public GET health check.

| Route prefix | Endpoints | Access |
|---|---|---|
| `/api/auth` | `POST /register`, `POST /login`, `GET /me`, `POST /logout` | Login/registration public; profile/logout require JWT |
| `/api/users` | `PUT /profile`, `GET /`, `POST /`, `GET /:id`, `PUT /:id`, `DELETE /:id` | JWT; staff management endpoints are administrator/facility scoped |
| `/api/patients` | `GET /`, `POST /`, `GET /handover`, `GET /handover/staff`, `GET /:id`, `PUT /:id`, `DELETE /:id`, `POST /:id/visits`, `POST /:id/handovers`, `GET /:id/audit` | JWT; clinical, healthcare-worker, or administrator access according to endpoint |
| `/api/emergency` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/status`, `PATCH /:id/assign` | JWT; status and assignment updates are staff-restricted |
| `/api/referrals` | `GET /`, `POST /`, `GET /:id`, `PATCH /:id/status` | JWT; healthcare or authorized clinical staff |
| `/api/notifications` | `GET /`, `PATCH /read-all`, `DELETE /read`, `PATCH /:id/read`, `DELETE /:id` | JWT; current user only |
| `/api/analytics` | `GET /dashboard`, `GET /emergencies`, `GET /referrals` | JWT; healthcare staff or specifically authorized roles |
| `/api/dashboard` | `GET /stats` | JWT; dashboard administrator access |
| `/api/facilities` | `GET /`, `GET /:id`, `POST /`, `PUT /:id`, `PATCH /:id/status` | JWT; administrator and facility-scoped |
| `/api/fundraising` | `GET /campaigns`, `GET /campaigns/:id`, `GET /payment-methods`, `POST /donations`, `GET /donations/me`, `GET /donations/:reference`, `POST /mpesa/callback`, `POST /mpesa/b2c/result`, `POST /mpesa/b2c/timeout`, `POST /stripe/webhook`, `GET /admin/campaigns`, `POST /admin/campaigns`, `PATCH /admin/campaigns/:id/review`, `GET /admin/donations`, `GET /admin/payouts`, `GET /admin/payout-recipients`, `POST /admin/payout-recipients`, `POST /admin/payouts`, `GET /admin/financial-audit` | Public campaign/payment-method reads and provider callbacks; donor routes require JWT; admin routes require authorized facility-scoped staff |

## Database and patient-data warning

The local `.env` currently targets loopback MongoDB, so production data will **not** persist there. Create a hosted MongoDB Atlas database, use a dedicated least-privilege database user, enable backups, and restrict network access to the API host's documented outbound addresses or a private network connection. Do not use a broad `0.0.0.0/0` database allowlist.

This deployment setup does not run seed scripts, database migrations, or data deletion. If the local database contains records that must be retained, take a verified backup and plan a one-time migration to Atlas before launch. Do not point production at an empty database and assume local records will appear.

Before putting real patient data online, confirm the hosting providers' data-processing terms, region/residency, access controls, retention, and incident-response terms meet AfyaLink's legal and health-data obligations. The JWT is currently held in `localStorage`; review the XSS threat model and consider an HttpOnly-cookie session design before relying on browser-held bearer tokens for sensitive records.

## Environment variables

### Vercel (frontend only)

Set this variable for both **Production** and **Preview** deployments:

| Variable | Value |
|---|---|
| `VITE_API_BASE_URL` | `https://<your-render-api-host>/api` |

This URL is public and is compiled into the frontend. Never put database credentials, JWT secrets, Daraja credentials, Stripe secrets, or other private values in `VITE_*` variables.

### Render (backend)

Configure these in the Render service's Environment settings. `render.yaml` declares the service and its variable names. Render generates `JWT_SECRET`; fill the remaining `sync: false` values in Render's dashboard.

| Variable | Required | Notes |
|---|---:|---|
| `NODE_ENV` | Yes | `production` |
| `MONGO_URI` | Yes | Hosted MongoDB Atlas connection string; never use localhost |
| `JWT_SECRET` | Yes | At least 32 random characters; keep stable between deployments |
| `JWT_EXPIRE` | No | Defaults to `7d` |
| `CLIENT_URL` | Yes | Exact HTTPS production Vercel origin, without a path |
| `CORS_ALLOWED_ORIGINS` | Preview use | Comma-separated, exact HTTPS preview origins; do not allow every `vercel.app` origin |
| `DASHBOARD_ADMIN_EMAIL` | Yes | Email configured as AfyaLink's system administrator |
| `DARAJA_ENVIRONMENT` | Payment use | Start with `sandbox` |
| `DARAJA_LIVE_ENABLED` | Payment use | Keep `false` until production collection approval |
| `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE`, `DARAJA_PASSKEY` | M-Pesa | Use Safaricom sandbox credentials for testing |
| `DARAJA_TRANSACTION_TYPE` | No | Defaults to `CustomerPayBillOnline` |
| `DARAJA_CALLBACK_URL` | M-Pesa | `https://<your-render-api-host>/api/fundraising/mpesa/callback` |
| `PAYMENT_PII_HASH_SECRET` | M-Pesa | Long, random application secret; keep stable because it hashes phone numbers |
| `DARAJA_B2C_ENABLED`, `DARAJA_B2C_LIVE_ENABLED` | Payouts | Keep both `false` until sandbox testing and production approval |
| `DARAJA_B2C_INITIATOR_NAME`, `DARAJA_B2C_SECURITY_CREDENTIAL` | B2C payouts | Approved initiator and environment-specific encrypted credential; never use the plaintext initiator password |
| `DARAJA_B2C_RESULT_URL`, `DARAJA_B2C_TIMEOUT_URL` | B2C payouts | HTTPS callback routes on the Render API host |
| `DARAJA_B2C_CALLBACK_TOKEN` | B2C payouts | Random secret of at least 32 characters |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Optional card payments | Use test-mode values and an HTTPS webhook endpoint before production |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `ALERT_EMAIL` | Optional email | Configure only if email receipts/alerts are needed |

Render supplies `PORT` at runtime. Do not copy the development `backend/.env` into Vercel or commit it. The root `.gitignore` excludes `backend/.env`.

## GitHub and Vercel setup

This workspace currently has no Git repository or remote, so it cannot be imported into Vercel or pushed automatically from this environment.

1. Create a **private, empty** GitHub repository. Do not ask GitHub to create a README or overwrite any files.
2. In the workspace, initialize Git and inspect the staged file list before committing. Confirm `backend/.env` is not staged and do not stage any local credential files.
3. Push the existing project to the new repository's `main` branch.
4. In Vercel, choose **Add New → Project**, import that repository, and set:
   - Root Directory: `frontend`
   - Framework Preset: `Vite`
   - Install Command: `npm ci`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Initially deploy the static frontend to obtain its Vercel origin. The API-dependent flows will not work until the backend is deployed.
5. In Render, create a Blueprint from the same GitHub repository and select the root `render.yaml`. Set `MONGO_URI`, `CLIENT_URL`, `DASHBOARD_ADMIN_EMAIL`, `CORS_ALLOWED_ORIGINS`, and any payment/email variables in the Render dashboard.
6. After Render provides the API URL, set Vercel's `VITE_API_BASE_URL` to `<API URL>/api` for both Production and Preview, and set Render's `CLIENT_URL` to the final Vercel production origin. Redeploy both services after changing environment variables.
7. Vercel creates preview deployments for pull requests/branches and a production deployment from the configured production branch. Render's blueprint is configured to deploy on commits. Add each preview origin that needs API access to `CORS_ALLOWED_ORIGINS`; the API intentionally does not trust arbitrary origins.
8. Use a paid, always-on backend plan appropriate for the app's availability and data-protection requirements. Confirm current pricing and compliance before creating paid resources.

## Verification before public launch

1. Check `https://<your-render-api-host>/health` returns JSON with `success: true`.
2. Check `https://<your-render-api-host>/api/fundraising/payment-methods` reports only providers that are configured.
3. Open a Vercel preview and verify direct navigation/refresh on `/login` and other React routes works.
4. With a non-production test account and synthetic patient data, exercise registration/login, role restrictions, patient record access, notifications, fundraising campaigns, and donor history.
5. Confirm an unauthorized request to patient routes returns `401` and a user without the required role/facility scope cannot access restricted records.
6. Configure Daraja sandbox credentials and the public HTTPS callback URLs, then verify the callback, donation record, campaign progress, and donor history against the sandbox provider. Keep all live flags disabled. No payment-provider transaction is performed by this deployment preparation.
7. Test a Vercel preview and production domain on mobile and desktop. Review host logs for API/database errors without logging secrets or patient data.

Do not announce a live deployment until Atlas connectivity, authentication, authorization, privacy, payment callbacks, and all required user workflows have been verified with production-like test data.
