# Pathway Atlas

Pathway Atlas is a static scholarship and institution directory with an enrollment flow. The existing Node server remains available for local use. Cloudflare Pages Functions provide the production API and use D1 for persistent enrollment/payment state.

## Local Node development

- Requires Node.js 24 or newer.
- Copy `.env.example` to `.env` and set local values securely.
- Run `npm start` and open `http://localhost:3000`.
- Run `npm test` for the Node and Pages Function checks.

The existing `server.js` and SQLite database remain the local Node implementation. Do not copy `.env` or `data/payments.sqlite` into a deployment or commit them.

## Cloudflare Pages settings

Connect this repository to Cloudflare Pages with:

| Setting | Value |
| --- | --- |
| Framework preset | None |
| Root directory | Repository root |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Install command | `npm ci` |

The build copies only the public pages, frontend scripts, styles, and assets into `dist`. It also writes `dist/_routes.json`, which sends `/api/*` requests to Pages Functions while static assets stay on the asset path. Backend source, local database files, tests, environment files, and package metadata are not in `dist`.

Pages Functions are defined under `functions/`. Bind the production D1 database in the Pages project under **Settings → Bindings → D1 database** using binding name `DB`. Apply `migrations/0001_initial_schema.sql` to that D1 database before using the API.

## Cloudflare production settings

Add these values under the Pages project’s production Variables and Secrets settings:

| Name | Setting |
| --- | --- |
| `PAYSTACK_SECRET_KEY` | Encrypted secret containing the existing LIVE Paystack secret. Never expose it to browser code. |
| `APP_BASE_URL` | Production HTTPS origin, without a path suffix. |
| `USD_TO_GHS_RATE` | Approved existing conversion rate; current charge calculation yields GHS 59.65 for USD 5.00. |
| `SERVICE_TERMS_URL` | Optional HTTPS terms page. |
| `REFUND_POLICY_URL` | Optional HTTPS refund policy. |
| `SUPPORT_EMAIL` | Optional public support email. |
| `SUPPORT_PHONE` | Optional public support phone. |

`DB` is a D1 binding, not an environment-variable value. `PORT`, `DATA_DIR`, and `NODE_ENV` are not needed by the Pages Functions. Frontend API requests remain same-origin and relative.

Set the Paystack LIVE webhook URL to `https://<production-host>/api/payments/webhook`. The callback URL is derived from `APP_BASE_URL` as `https://<production-host>/api/payments/return`.

## Existing SQLite data migration

The D1 migration contains schema only. It does not contain enrollment data. The guarded utility makes and verifies a local SQLite backup, exports records to an ephemeral private SQL file, imports them idempotently, then checks counts, statuses, the migration marker, and payment associations. Personal values are never printed. The generated export is deleted after the import attempt. The original SQLite database is not deleted or modified. Backups are kept under ignored `data/migration-backups/`.

Do not run the import until the production D1 database has been created, its schema has been applied, and the record migration has been explicitly authorized. The required command is:

```sh
node scripts/migrate-sqlite-to-d1.js --apply --confirm-production-migration --database <d1-database-name>
```

The command uses Wrangler’s existing Cloudflare authentication. Without both confirmation flags, it performs no database action.

## Verification

```sh
npm ci
npm run build
npm test
```

For local Pages Function development, use Wrangler with a local D1 binding and local persistence. Do not connect development to the production D1 database. Automated Paystack tests use stub responses; they do not initiate LIVE transactions.
