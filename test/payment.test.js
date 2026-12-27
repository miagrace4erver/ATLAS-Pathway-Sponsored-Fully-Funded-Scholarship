"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { createApp, createStore } = require("../server");
const { verifyWebhookSignature } = require("../payment-service");

const savedEnv = {};
const testEnv = {
  PAYSTACK_SECRET_KEY: ["sk", "live"].join("_") + "_" + "fixture".repeat(4),
  SERVICE_TERMS_URL: "https://example.test/terms",
  REFUND_POLICY_URL: "https://example.test/refunds",
  SUPPORT_EMAIL: "support@example.test",
  SUPPORT_PHONE: "+233200000000",
  APP_BASE_URL: "http://localhost:3219",
  USD_TO_GHS_RATE: "11.93",
  NODE_ENV: "test",
};

test.before(() => {
  for (const [key, value] of Object.entries(testEnv)) {
    savedEnv[key] = process.env[key];
    process.env[key] = value;
  }
});
test.after(() => {
  for (const key of Object.keys(testEnv)) {
    if (savedEnv[key] === undefined) delete process.env[key]; else process.env[key] = savedEnv[key];
  }
});

function db() {
  const store = new DatabaseSync(":memory:");
  store.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE applications (id TEXT PRIMARY KEY, student_name TEXT NOT NULL, email TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE payments (reference TEXT PRIMARY KEY, idempotency_key TEXT NOT NULL UNIQUE, application_id TEXT NOT NULL REFERENCES applications(id), amount INTEGER NOT NULL, currency TEXT NOT NULL, provider TEXT NOT NULL DEFAULT 'paystack', status TEXT NOT NULL, authorization_url TEXT, created_at TEXT NOT NULL, verified_at TEXT, receipt_status TEXT NOT NULL DEFAULT 'not_ready', receipt_attempted_at TEXT);`);
  return store;
}

function fixture(verify = { status: "success", amount: 5965, currency: "GHS", domain: "live" }, fixtureOptions = {}) {
  let initCalls = 0;
  const requests = [];
  const referenceApplications = new Map();
  const fetchMock = async (url, options = {}) => {
    requests.push({ url: String(url), options });
    if (String(url).endsWith("/transaction/initialize")) {
      initCalls += 1;
      if (fixtureOptions.initFailure) throw new Error("Paystack unavailable");
      const data = JSON.parse(options.body);
      referenceApplications.set(data.reference, data.metadata.application_id);
      return Response.json({ status: true, data: { reference: data.reference, authorization_url: fixtureOptions.authorizationUrl || "https://checkout.paystack.com/test-session" } });
    }
    if (String(url).includes("/transaction/verify/")) {
      const reference = decodeURIComponent(String(url).split("/").at(-1));
      return Response.json({ status: true, data: { domain: "live", reference, ...verify, metadata: { application_id: referenceApplications.get(reference) }, paid_at: "2026-12-27T12:00:00.000Z" } });
    }
    throw new Error(`Unexpected test URL ${url}`);
  };
  const server = createApp({ db: db(), fetchImpl: fetchMock });
  return { server, fetchMock, requests, counts: () => ({ initCalls }) };
}

async function listening(server) {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${server.address().port}`;
}
async function close(server) { await new Promise((resolve) => server.close(resolve)); }
function enrollment(id = "stable-payment-request-id-001") {
  return { idempotencyKey: id, enrollment: { applicant: { fullName: "Test Student", email: "student@example.test" } } };
}

test("reports configured terms and serves the existing site", async () => {
  const app = fixture();
  const base = await listening(app.server);
  try {
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.deepEqual(health, { status: "ok" });
    const config = await (await fetch(`${base}/api/payment-config`)).json();
    assert.equal(config.configured, true);
    assert.equal(config.displayAmountMinor, 500);
    assert.equal(config.displayCurrency, "USD");
    assert.equal(config.checkoutAmountMinor, 5965);
    assert.equal(config.checkoutCurrency, "GHS");
    assert.match(await (await fetch(`${base}/`)).text(), /Pathway Atlas/);
    assert.equal((await fetch(`${base}/server.js`)).status, 404);
    assert.equal((await fetch(`${base}/payment-service.js`)).status, 404);
    assert.equal((await fetch(`${base}/.env.example`)).status, 404);
    assert.equal((await fetch(`${base}/package.json`)).status, 404);
  } finally { await close(app.server); }
});

test("keeps payment status out of the enrollment review and preserves qualification details", async () => {
  const app = fixture();
  const base = await listening(app.server);
  try {
    const page = await (await fetch(`${base}/`)).text();
    const script = fs.readFileSync(path.join(__dirname, "..", "script.js"), "utf8");
    const adapter = fs.readFileSync(path.join(__dirname, "..", "payment-adapter.js"), "utf8");
    assert.doesNotMatch(page, /NOT PAID|Payment status/i);
    assert.doesNotMatch(script, /\[\s*["']Payment status["']/i);
    assert.match(page, /Other educational qualification/);
    assert.match(page, /id="qualification"/);
    assert.match(adapter, /fetch\("\/api\/payments\/initialize"/);
    assert.match(script, /window\.location\.assign\(checkoutUrl\.href\)/);
  } finally { await close(app.server); }
});

test("displays the configured GHS charge and does not require optional policy or support details", async () => {
  const app = fixture();
  const base = await listening(app.server);
  const saved = {};
  const optional = ["SERVICE_TERMS_URL", "REFUND_POLICY_URL", "SUPPORT_EMAIL", "SUPPORT_PHONE"];
  try {
    for (const key of optional) { saved[key] = process.env[key]; delete process.env[key]; }
    const config = await (await fetch(`${base}/api/payment-config`)).json();
    const page = await (await fetch(`${base}/`)).text();
    const adapter = fs.readFileSync(path.join(__dirname, "..", "payment-adapter.js"), "utf8");
    const reviewStep = page.match(/<section class="enrollment-step" data-enrollment-step="4"[\s\S]*?<\/section>/)?.[0] || "";
    const paymentStep = page.match(/<section class="enrollment-step" data-enrollment-step="5"[\s\S]*?<\/section>/)?.[0] || "";
    assert.equal(config.configured, true);
    assert.equal(config.checkoutAmountMinor, 5965);
    assert.equal(config.checkoutCurrency, "GHS");
    assert.doesNotMatch(reviewStep, /service fee|\$5\.00|GHS 59\.65/i);
    assert.match(paymentStep, /\$5\.00/);
    assert.match(paymentStep, /GHS 59\.65/);
    assert.match(adapter, /config\.checkoutAmountMinor \/ 100/);
  } finally {
    for (const key of optional) { if (saved[key] === undefined) delete process.env[key]; else process.env[key] = saved[key]; }
    await close(app.server);
  }
});

test("initializes the exact GHS charge and reuses a pending checkout idempotently", async () => {
  const app = fixture();
  const base = await listening(app.server);
  try {
    const first = await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment()) });
    const firstData = await first.json();
    assert.equal(first.status, 200);
    assert.equal(firstData.amountMinor, 5965);
    assert.equal(firstData.currency, "GHS");
    const apiBody = JSON.parse(app.requests.find((request) => request.url.endsWith("/transaction/initialize")).options.body);
    assert.equal(apiBody.amount, 5965);
    assert.equal(apiBody.currency, "GHS");
    const second = await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment()) });
    assert.equal((await second.json()).transactionId, firstData.transactionId);
    assert.equal(app.counts().initCalls, 1);
  } finally { await close(app.server); }
});

test("blocks missing or invalid credentials and rejects Paystack failures or non-Paystack checkout URLs", async () => {
  const app = fixture();
  const base = await listening(app.server);
  const originalSecret = process.env.PAYSTACK_SECRET_KEY;
  try {
    for (const secret of ["", "not-a-paystack-key"]) {
      process.env.PAYSTACK_SECRET_KEY = secret;
      const response = await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment(`bad-key-${crypto.randomUUID()}`)) });
      assert.equal(response.status, 503);
    }
  } finally {
    process.env.PAYSTACK_SECRET_KEY = originalSecret;
    await close(app.server);
  }

  for (const options of [{ initFailure: true }, { authorizationUrl: "https://attacker.example/checkout" }]) {
    const failing = fixture({ status: "pending", amount: 5965, currency: "GHS" }, options);
    const failingBase = await listening(failing.server);
    try {
      const response = await fetch(`${failingBase}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment(`init-failure-${crypto.randomUUID()}`)) });
      assert.equal(response.status, 502);
      assert.equal(failing.counts().initCalls, 1);
    } finally { await close(failing.server); }
  }
});

test("backend rejects a test-prefixed key instead of calling Paystack", async () => {
  const app = fixture();
  const base = await listening(app.server);
  const saved = { nodeEnv: process.env.NODE_ENV, appBaseUrl: process.env.APP_BASE_URL, liveKey: process.env.PAYSTACK_SECRET_KEY };
  try {
    process.env.NODE_ENV = "production";
    process.env.APP_BASE_URL = "https://pathway-atlas.invalid";
    for (const key of ["", "sk_test_" + "0123456789abcdef".repeat(2)]) {
      process.env.PAYSTACK_SECRET_KEY = key;
      const response = await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment(`production-mode-${crypto.randomUUID()}`)) });
      assert.equal(response.status, 503);
    }
    assert.equal(app.counts().initCalls, 0);
  } finally {
    process.env.NODE_ENV = saved.nodeEnv;
    process.env.APP_BASE_URL = saved.appBaseUrl;
    if (saved.liveKey === undefined) delete process.env.PAYSTACK_SECRET_KEY; else process.env.PAYSTACK_SECRET_KEY = saved.liveKey;
    await close(app.server);
  }
});

test("verifies successful payment server-side and processes duplicate webhooks idempotently", async () => {
  const app = fixture();
  const base = await listening(app.server);
  try {
    const initialized = await (await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment()) })).json();
    const payload = Buffer.from(JSON.stringify({ event: "charge.success", data: { reference: initialized.transactionId } }));
    const signature = crypto.createHmac("sha512", testEnv.PAYSTACK_SECRET_KEY).update(payload).digest("hex");
    for (let i = 0; i < 2; i += 1) {
      const response = await fetch(`${base}/api/payments/webhook`, { method: "POST", headers: { "x-paystack-signature": signature, "content-type": "application/json" }, body: payload });
      assert.equal(response.status, 200);
    }
    const status = await (await fetch(`${base}/api/payments/status?reference=${initialized.transactionId}`)).json();
    assert.equal(status.status, "success");
  } finally { await close(app.server); }
});

test("rejects invalid webhook signatures and invalid references", async () => {
  const app = fixture();
  const base = await listening(app.server);
  try {
    const invalidSignature = await fetch(`${base}/api/payments/webhook`, { method: "POST", headers: { "x-paystack-signature": "0".repeat(128) }, body: "{}" });
    assert.equal(invalidSignature.status, 401);
    const invalidReference = await fetch(`${base}/api/payments/status?reference=bad`);
    assert.equal(invalidReference.status, 400);
    const unknownReference = await fetch(`${base}/api/payments/status?reference=PA0123456789abcdef0123456789abcdef0123`);
    assert.equal(unknownReference.status, 404);
    assert.equal(verifyWebhookSignature(Buffer.from("{}"), "0".repeat(128), testEnv.PAYSTACK_SECRET_KEY), false);
  } finally { await close(app.server); }
});

test("does not accept incorrect amount or currency and records failed or abandoned states", async () => {
  for (const bad of [
    { status: "success", amount: 4999, currency: "GHS" },
    { status: "success", amount: 5965, currency: "USD" },
    { status: "success", amount: 5965, currency: "GHS", domain: "test" },
    { status: "pending", amount: 5965, currency: "GHS" },
    { status: "failed", amount: 5965, currency: "GHS" },
    { status: "abandoned", amount: 5965, currency: "GHS" },
  ]) {
    const app = fixture(bad);
    const base = await listening(app.server);
    try {
      const checkout = await (await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment(`request-key-${crypto.randomUUID()}`)) })).json();
      const status = await (await fetch(`${base}/api/payments/status?reference=${checkout.transactionId}`)).json();
      assert.notEqual(status.status, "success");
      if (bad.status === "failed" || bad.status === "abandoned") assert.equal(status.status, bad.status);
    } finally { await close(app.server); }
  }
});

test("return callback and later status checks recover payment without trusting the browser redirect", async () => {
  const app = fixture();
  const base = await listening(app.server);
  try {
    const initialized = await (await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment("return-recovery-request-001")) })).json();
    const returned = await fetch(`${base}/api/payments/return?reference=${initialized.transactionId}`, { redirect: "manual" });
    assert.equal(returned.status, 303);
    assert.match(returned.headers.get("location"), /payment_reference=/);
    const recovered = await (await fetch(`${base}/api/payments/status?reference=${initialized.transactionId}`)).json();
    assert.equal(recovered.status, "success");
  } finally { await close(app.server); }
});

test("requires completed applicant data and refuses repeated paid application checkout", async () => {
  const app = fixture();
  const base = await listening(app.server);
  try {
    const invalid = await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ idempotencyKey: "request-key-with-no-student", enrollment: {} }) });
    assert.equal(invalid.status, 400);
    const body = enrollment("stable-payment-request-id-002");
    const initialized = await (await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
    const verified = await fetch(`${base}/api/payments/status?reference=${initialized.transactionId}`);
    assert.equal((await verified.json()).status, "success");
    const next = await fetch(`${base}/api/payments/initialize`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment("stable-payment-request-id-003")) });
    assert.equal(next.status, 409);
  } finally { await close(app.server); }
});

test("payment records persist after closing and reopening the SQLite database", (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "pathway-payments-"));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const filename = path.join(directory, "payments.sqlite");
  let store = createStore(filename);
  store.prepare("INSERT INTO applications(id, student_name, email, created_at) VALUES (?, ?, ?, ?)").run("app-persist-test", "Test Student", "persist@example.test", new Date().toISOString());
  store.prepare("INSERT INTO payments(reference, idempotency_key, application_id, amount, currency, status, created_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)").run("PA0123456789abcdef0123456789abcdef0123", "persistence-idempotency-key", "app-persist-test", 5965, "GHS", new Date().toISOString());
  store.close();
  store = createStore(filename);
  assert.equal(store.prepare("SELECT status FROM payments WHERE reference=?").get("PA0123456789abcdef0123456789abcdef0123").status, "pending");
  store.close();
});
