# Pathway Atlas

Pathway Atlas is a multi-page scholarship and institution directory with an enrollment flow and a Node.js backend for LIVE Paystack checkout, server-side verification, and webhook handling.

## Requirements

- Node.js 24 or newer
- npm
- A writable local directory for SQLite data

The app has no third-party npm dependencies and no separate frontend bundler. The Node server serves the frontend and API from the same origin.

## Local setup

1. Copy `.env.example` to `.env`.
2. Set `PAYSTACK_SECRET_KEY` to the server-side LIVE secret key, `USD_TO_GHS_RATE` to the approved current rate, and `APP_BASE_URL` to the local app origin for local use.
3. Run `npm start` and open `http://localhost:3000`.
4. Run `npm test` for the automated checks.

Never commit `.env` or put a Paystack secret key in browser code. `.env.example` contains placeholders only.

## Hosting

Deploy the repository as one Node.js web service. Use Node.js 24 or newer and run `npm start`. There is no production build step or generated output directory; the server serves the existing HTML, CSS, JavaScript, and assets directly. The service listens on `PORT` and binds to `0.0.0.0`. Frontend requests use same-origin relative `/api/...` paths, so no separate frontend API URL or CORS configuration is needed.

Configure these environment variables in the hosting platform:

| Variable | Production use |
| --- | --- |
| `PAYSTACK_SECRET_KEY` | Required LIVE Paystack secret key; keep server-side and private. |
| `USD_TO_GHS_RATE` | Required existing USD-to-GHS rate. The current configuration yields GHS 59.65 for the displayed USD 5.00 fee. |
| `APP_BASE_URL` | Required deployed HTTPS origin, with no path suffix. The server derives the callback URL as `/api/payments/return`. |
| `PORT` | Usually supplied by the host; the app defaults to `3000`. |
| `NODE_ENV` | Set to `production`. |
| `DATA_DIR` | Writable persistent volume mount for `payments.sqlite`; do not use ephemeral storage for production payment records. |
| `SERVICE_TERMS_URL` | Optional published HTTPS terms page. |
| `REFUND_POLICY_URL` | Optional published HTTPS refund policy. |
| `SUPPORT_EMAIL` | Optional customer support email. |
| `SUPPORT_PHONE` | Optional customer support phone. |

Configure the Paystack LIVE webhook URL in the Paystack dashboard as:

`https://<production-host>/api/payments/webhook`

The successful return callback is derived from `APP_BASE_URL` as:

`https://<production-host>/api/payments/return`

The application provides `GET /api/health` for a process health check and `GET /api/payment-config` for non-secret public checkout terms. Do not expose the secret key through hosting logs or client-side configuration.

## Payment and database notes

Checkout initialization sends the enrollment to Paystack's LIVE API and redirects to Paystack's returned hosted checkout URL. The backend verifies the reference, amount, currency, and enrollment association before recording a successful payment. The webhook uses the raw request body and the Paystack HMAC SHA-512 signature. Callback returns alone do not mark a payment successful.

SQLite is stored under `DATA_DIR` (default `./data`). Production must attach a persistent writable volume at that path. Back up the payment database according to the hosting provider's persistent-storage guidance.

## Verification

```sh
npm test
node --check server.js
node --check script.js
node --check payment-adapter.js
```

There is no separate frontend build command in this repository.
