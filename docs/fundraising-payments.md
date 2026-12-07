# Medical fundraising and payments

AfyaLink supports verified medical fundraising campaigns, M-Pesa STK Push, and Stripe-hosted card checkout. Campaigns are private until an authorized administrator verifies both the patient and the fundraising request. Payment records become successful only after provider-side confirmation.

## Local setup

1. Sign up or sign in at the [Safaricom Daraja portal](https://developer.safaricom.co.ke/). Create a sandbox app and enable the M-Pesa Express/STK Push API (it may be listed as Lipa na M-Pesa Online). The app details provide the sandbox consumer key and consumer secret; use the portal's sandbox test credentials for the shortcode and passkey. Do not use production credentials for this test.
2. Keep `backend/.env` local and uncommitted. If it does not exist, copy `backend/.env.example` to create it; if it already exists, preserve its other settings. Set `DARAJA_ENVIRONMENT=sandbox`, then fill `DARAJA_CONSUMER_KEY`, `DARAJA_CONSUMER_SECRET`, `DARAJA_SHORTCODE`, and `DARAJA_PASSKEY` from your Daraja sandbox account. `DARAJA_TRANSACTION_TYPE` defaults to `CustomerPayBillOnline`.
3. Generate a random `PAYMENT_PII_HASH_SECRET` (for example, `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) and store it in `backend/.env`. This is an AfyaLink application secret, not a Daraja credential. The app stores only an HMAC hash of the M-Pesa phone number for callback matching.
4. Start a public HTTPS tunnel to backend port 5000 using a tunnel approved for your environment. Set `DARAJA_CALLBACK_URL` to `<public-https-url>/api/fundraising/mpesa/callback`. Daraja cannot call `localhost`; keep the tunnel running for the whole test and use the exact HTTPS URL it provides.
5. Restart the backend, then check `GET http://localhost:5000/api/fundraising/payment-methods`; M-Pesa should be listed only when the required settings are valid. Use a test MSISDN provided by Daraja to initiate an STK Push. Confirm success only through the provider callback and verify the donation status, campaign total, and donor history afterward.
6. To test card checkout, set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` from a Stripe test-mode endpoint. Forward Stripe's `checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_succeeded`, and `checkout.session.async_payment_failed` events to `<public-https-url>/api/fundraising/stripe/webhook`. Stripe CLI can forward events to a local backend during development.
7. Configure `GMAIL_USER` and `GMAIL_APP_PASSWORD` if donor email receipts are required. Email delivery is separate from payment settlement and does not change donation status.

## B2C patient and facility payouts

Payouts are disabled by default. AfyaLink only submits a payout after an authorized administrator selects a verified campaign recipient, re-enters the verified M-Pesa number, confirms the amount, and the backend confirms available funds. Pending payouts reserve funds; only a valid Safaricom result callback containing the matching provider conversation, amount, and transaction receipt changes a payout to successful. A timeout or ambiguous provider response stays pending and must be reconciled before another request. The recipient's full phone number and M-Pesa PIN are not stored. Safaricom's B2C notification is sent to the recipient where supported.

Before sandbox payout testing:

1. In Daraja, create or enable an app with the B2C API for the sandbox environment and use the sandbox shortcode, initiator name, initiator password, and the matching Safaricom sandbox certificate. Sandbox B2C access may depend on the app/account setup shown in the portal.
2. Set `DARAJA_B2C_ENABLED=true` only after the sandbox B2C API is available. Set `DARAJA_B2C_INITIATOR_NAME` and `DARAJA_B2C_SECURITY_CREDENTIAL`; the latter must be the base64 RSA-encrypted initiator password produced with Safaricom's sandbox certificate. Never put the plaintext initiator password in that variable or in source control.
3. Keep the two B2C callbacks reachable over HTTPS and set `DARAJA_B2C_RESULT_URL` and `DARAJA_B2C_TIMEOUT_URL` to `/api/fundraising/mpesa/b2c/result` and `/api/fundraising/mpesa/b2c/timeout`. Set `DARAJA_B2C_CALLBACK_TOKEN` to a random secret of at least 32 characters. This token is appended to the provider callback URLs and is not written to HTTP access logs.
4. An administrator must record a verification note after independently checking the patient/facility identity and account ownership. Daraja B2C does not establish that the account belongs to the intended patient; AfyaLink does not send a test transfer to verify it. Each payout is limited to the successful donations for that campaign minus its pending and successful payouts.
5. Test using only the sandbox recipient numbers provided by Safaricom. Check the payout reference and status in AfyaLink against the provider result/receipt in the Daraja portal. Do not retry a pending request; it may already be processing.

For production collections, Safaricom must approve the business and the registered AfyaLink/designated PayBill or Till account for the relevant APIs. Configure the production Consumer Key/Secret, shortcode, passkey, and production callback only after approval, then set `DARAJA_ENVIRONMENT=production` and `DARAJA_LIVE_ENABLED=true`. For payouts, Safaricom may additionally require business KYC, shortcode ownership/settlement details, B2C product approval, an initiator account, an environment-specific security credential/certificate, and production result/timeout URLs. Confirm the current checklist and transaction limits directly with Safaricom. Keep `DARAJA_B2C_ENABLED=false` and `DARAJA_B2C_LIVE_ENABLED=false` until those requirements and payout permissions are approved; production B2C requires both explicit flags. Do not switch to production until provider accounts and callback delivery have been tested.

## Workflow and privacy

- Administrators create a campaign for an active patient and record who gave consent and the patient's individual display choices. Every public field defaults to private: campaign title, patient name, condition, and story are independently hidden unless the corresponding choice is explicitly selected; an unconsented title is replaced with a generic public label.
- Administrators verify both patient identity and the fundraising request before activating a campaign. Public endpoints return only active, verified campaigns and consented fields.
- Donors must sign in. M-Pesa phone numbers are used for the STK request and matched against a keyed hash; AfyaLink does not store M-Pesa PINs or card data.
- Stripe Checkout handles card entry. AfyaLink validates signed Stripe webhook events using the raw request body; browser redirects never mark a donation successful.
- M-Pesa callbacks are checked against the provider's STK Push Query API, expected amount, keyed phone hash, and receipt. B2C callbacks require the configured callback token, matching provider conversation identifiers, expected amount, and transaction receipt. Payouts are idempotent; another payout to a recipient is blocked while one is pending.
- Transaction references and donor history are available after sign-in. Authorized administrators can review donations, payout statuses, provider receipts/conversation IDs, and financial audit entries within their facility scope. Pending or failed transfers are never shown as successful.
- Campaign payout availability is calculated from successful donations minus pending and successful payouts. The configured shortcode must be the officially registered fundraising account; account settlement and statements must be reconciled with Safaricom by the organization.

## API overview

- `GET /api/fundraising/campaigns` and `GET /api/fundraising/campaigns/:id`: public, verified campaigns only.
- `POST /api/fundraising/donations`: authenticated; accepts `campaignId`, whole-KES `amountKes`, `method` (`mpesa` or `stripe`), and an `Idempotency-Key`. M-Pesa additionally accepts `phoneNumber`.
- `GET /api/fundraising/donations/me` and `GET /api/fundraising/donations/:reference`: authenticated donor history and status.
- `POST /api/fundraising/mpesa/callback` and `POST /api/fundraising/stripe/webhook`: provider callbacks; no browser success signal is trusted.
- `POST /api/fundraising/mpesa/b2c/result` and `/api/fundraising/mpesa/b2c/timeout`: token-protected Safaricom payout callbacks.
- `/api/fundraising/admin/*`: facility-scoped campaign review, donation/payout records, recipient verification, payout submission, and financial audit history. Access is limited to authorized administrators.

## Operational limits

M-Pesa donations and B2C payouts are whole KES and AfyaLink caps each at KES 150,000; Safaricom may enforce lower limits. Stripe amounts are sent in KES minor units. A donation or payout may remain pending if a provider times out or cannot deliver its callback; inspect Daraja/Stripe records and the AfyaLink reference before asking a donor to retry or requesting another payout. A pending payout continues to reserve its amount until provider confirmation or provider reconciliation resolves it.

The consent checkbox records an administrator's assertion that consent was obtained; it is not a substitute for the organization's consent documentation or applicable Kenyan privacy/data-protection requirements. Keep that evidence in the authorized clinical/administrative process, not in public campaign fields.
