"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const { createImportSql, parseRows, prepareBackup, snapshotDigest, snapshotSummary } = require("../scripts/migrate-sqlite-to-d1.js");

const root = path.join(__dirname, "..");
const migration = fs.readFileSync(path.join(root, "migrations", "0001_initial_schema.sql"), "utf8");
const key = ["sk", "live"].join("_") + "_" + "fixture".repeat(4);

class LocalD1Statement {
  constructor(database, sql, values = []) { this.database = database; this.sql = sql; this.values = values; }
  bind(...values) { return new LocalD1Statement(this.database, this.sql, values); }
  first() { return this.database.prepare(this.sql).get(...this.values) || null; }
  all() { return { results: this.database.prepare(this.sql).all(...this.values), success: true }; }
  run() { return { success: true, meta: this.database.prepare(this.sql).run(...this.values) }; }
}

class LocalD1 {
  constructor(database) { this.database = database; }
  prepare(sql) { return new LocalD1Statement(this.database, sql); }
  async batch(statements) {
    this.database.exec("BEGIN");
    try {
      const results = statements.map((statement) => statement.run());
      this.database.exec("COMMIT");
      return results;
    } catch (error) {
      this.database.exec("ROLLBACK");
      throw error;
    }
  }
}

async function createFixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "pathway-pages-test-"));
  const sqlite = new DatabaseSync(path.join(directory, "test.sqlite"));
  sqlite.exec("PRAGMA foreign_keys=ON");
  sqlite.exec(migration);
  const db = new LocalD1(sqlite);
  const { handlePaymentApi } = await import("../functions/_shared/payment-api.mjs");
  return { directory, sqlite, db, handlePaymentApi };
}

function runtime(db) {
  return {
    DB: db,
    PAYSTACK_SECRET_KEY: key,
    APP_BASE_URL: "https://pathway.example",
    USD_TO_GHS_RATE: "11.93",
  };
}

function enrollment(idempotencyKey = "pages-checkout-idempotency-001") {
  return {
    idempotencyKey,
    enrollment: { applicant: { fullName: "Test Applicant", email: "test@example.invalid" } },
  };
}

async function initialized(fixture, idempotencyKey = "pages-checkout-idempotency-001") {
  let initializeCount = 0;
  const fetchImpl = async (url, options) => {
    initializeCount += 1;
    assert.equal(String(url), "https://api.paystack.co/transaction/initialize");
    const body = JSON.parse(options.body);
    assert.equal(body.amount, 5965);
    assert.equal(body.currency, "GHS");
    assert.equal(body.callback_url, "https://pathway.example/api/payments/return");
    return {
      ok: true,
      json: async () => ({ status: true, data: { authorization_url: "https://checkout.paystack.com/session-fixture", reference: body.reference } }),
    };
  };
  const response = await fixture.handlePaymentApi(
    new Request("https://pathway.example/api/payments/initialize", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment(idempotencyKey)) }),
    runtime(fixture.db),
    fetchImpl,
  );
  return { response, data: await response.json(), initializeCount };
}

test("Pages build copies public assets and creates API-only routing without server files", async () => {
  const { execFileSync } = require("node:child_process");
  execFileSync(process.execPath, [path.join(root, "scripts", "build-pages.js")], { cwd: root });
  const dist = path.join(root, "dist");
  const routes = JSON.parse(fs.readFileSync(path.join(dist, "_routes.json"), "utf8"));
  assert.deepEqual(routes, { version: 1, include: ["/api/*"], exclude: [] });
  for (const file of ["index.html", "institution.html", "scholarship.html", "script.js", "payment-adapter.js", "styles.css", "assets/universities/campus-02.jpg"]) {
    assert.ok(fs.existsSync(path.join(dist, file)), `${file} is in the Pages output`);
  }
  for (const file of ["server.js", "payment-service.js", "package.json", ".env.example", "data/payments.sqlite", "test/payment.test.js"]) {
    assert.equal(fs.existsSync(path.join(dist, file)), false, `${file} is excluded from public output`);
  }
});

test("D1 schema preserves payment constraints and relationships", async () => {
  const standaloneSchema = fs.readFileSync(path.join(root, "pathway-atlas-d1-schema.sql"), "utf8");
  assert.equal(standaloneSchema, migration, "the root schema is an exact standalone copy of the original migration");
  const fixture = await createFixture();
  try {
    const tables = fixture.sqlite.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name);
    assert.ok(tables.includes("applications"));
    assert.ok(tables.includes("payments"));
    assert.ok(tables.includes("migration_imports"));
    assert.throws(() => fixture.sqlite.prepare("INSERT INTO payments(reference,idempotency_key,application_id,amount,currency,status,created_at) VALUES ('r1','same','missing',5965,'GHS','pending','now')").run());
    assert.match(migration, /UNIQUE\s*\(application_id, reference\)/i);
    assert.match(migration, /source_name TEXT PRIMARY KEY/i);
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("D1 export utility preserves fields, escapes data and parses aggregate-only Wrangler output", () => {
  const applications = [{ id: "app-1", student_name: "O'Connor", email: "person@example.invalid", created_at: "2026-01-02T03:04:05.000Z" }];
  const payments = [{
    reference: "PA-reference-001", idempotency_key: "idempotency-key-001", application_id: "app-1", amount: 5965,
    currency: "GHS", provider: "paystack", status: "pending", authorization_url: "https://checkout.paystack.com/session",
    created_at: "2026-01-02T03:04:05.000Z", verified_at: null, receipt_status: "not_ready", receipt_attempted_at: null,
  }];
  const digest = snapshotDigest(applications, payments);
  const sql = createImportSql(applications, payments, digest, "2026-01-02T03:05:00.000Z");
  assert.match(sql, /O''Connor/);
  assert.match(sql, /ON CONFLICT\(id\) DO NOTHING/);
  assert.match(sql, /ON CONFLICT\(reference\) DO NOTHING/);
  assert.match(sql, /migration_imports/);
  assert.deepEqual(snapshotSummary(applications, payments).statuses, { initializing: 0, pending: 1, success: 0, failed: 0, abandoned: 0 });
  assert.deepEqual(parseRows(JSON.stringify([{ results: [{ application_count: 1, payment_count: 1 }] }]), ["application_count", "payment_count"]), [{ application_count: 1, payment_count: 1 }]);
  assert.deepEqual(parseRows(JSON.stringify([{ results: [] }]), ["source_sha256", "application_count", "payment_count"]), []);
});

test("migration backup verifies a synthetic SQLite snapshot without changing its source", async () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "pathway-backup-test-"));
  const sourcePath = path.join(directory, "source.sqlite");
  const backupDirectory = path.join(directory, "backups");
  const source = new DatabaseSync(sourcePath);
  source.exec("CREATE TABLE applications(id TEXT PRIMARY KEY, student_name TEXT, email TEXT, created_at TEXT); CREATE TABLE payments(reference TEXT PRIMARY KEY, idempotency_key TEXT, application_id TEXT, amount INTEGER, currency TEXT, provider TEXT, status TEXT, authorization_url TEXT, created_at TEXT, verified_at TEXT, receipt_status TEXT, receipt_attempted_at TEXT); INSERT INTO applications VALUES('app-1','Private Fixture','private@example.invalid','now'); INSERT INTO payments VALUES('ref-1','request-1','app-1',5965,'GHS','paystack','pending','https://checkout.paystack.com/fixture','now',NULL,'not_ready',NULL);");
  source.close();
  try {
    const snapshot = await prepareBackup(sourcePath, backupDirectory);
    assert.equal(snapshot.applications.length, 1);
    assert.equal(snapshot.payments.length, 1);
    assert.equal(snapshot.payments[0].status, "pending");
    const original = new DatabaseSync(sourcePath, { readOnly: true });
    const backupDb = new DatabaseSync(snapshot.backupPath, { readOnly: true });
    try {
      assert.equal(original.prepare("SELECT COUNT(*) AS count FROM applications").get().count, 1);
      assert.equal(backupDb.prepare("SELECT COUNT(*) AS count FROM payments").get().count, 1);
    } finally {
      original.close();
      backupDb.close();
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test("Pages health and payment config use D1 and expose only public checkout terms", async () => {
  const fixture = await createFixture();
  try {
    const env = runtime(fixture.db);
    const health = await fixture.handlePaymentApi(new Request("https://pathway.example/api/health"), env);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "ok" });
    const config = await fixture.handlePaymentApi(new Request("https://pathway.example/api/payment-config"), env);
    const body = await config.json();
    assert.equal(body.configured, true);
    assert.equal(body.displayAmountMinor, 500);
    assert.equal(body.displayCurrency, "USD");
    assert.equal(body.checkoutAmountMinor, 5965);
    assert.equal(body.checkoutCurrency, "GHS");
    assert.doesNotMatch(JSON.stringify(body), /sk_live_|fixturefixture/);
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("Pages checkout remains unavailable without the server-side LIVE secret", async () => {
  const fixture = await createFixture();
  try {
    const env = runtime(fixture.db);
    delete env.PAYSTACK_SECRET_KEY;
    const config = await fixture.handlePaymentApi(new Request("https://pathway.example/api/payment-config"), env);
    assert.equal((await config.json()).configured, false);
    let paystackCalls = 0;
    const response = await fixture.handlePaymentApi(
      new Request("https://pathway.example/api/payments/initialize", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(enrollment()),
      }),
      env,
      async () => { paystackCalls += 1; throw new Error("Paystack must not be called without configuration"); },
    );
    assert.equal(response.status, 503);
    assert.equal(paystackCalls, 0);
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("Pages initialization redirects to the genuine hosted URL and is idempotent", async () => {
  const fixture = await createFixture();
  try {
    const first = await initialized(fixture);
    assert.equal(first.response.status, 200);
    assert.equal(first.data.checkoutUrl, "https://checkout.paystack.com/session-fixture");
    assert.equal(first.data.amountMinor, 5965);
    assert.equal(first.data.currency, "GHS");
    assert.equal(first.initializeCount, 1);
    const repeated = await initialized(fixture);
    assert.equal(repeated.response.status, 200);
    assert.equal(repeated.data.transactionId, first.data.transactionId);
    assert.equal(repeated.initializeCount, 0);
    const payment = fixture.sqlite.prepare("SELECT * FROM payments WHERE reference=?").get(first.data.transactionId);
    const application = fixture.sqlite.prepare("SELECT * FROM applications WHERE id=?").get(payment.application_id);
    assert.equal(payment.status, "pending");
    assert.equal(payment.amount, 5965);
    assert.equal(payment.currency, "GHS");
    assert.equal(application.email, "test@example.invalid");
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("Pages rejects malformed initialization without calling Paystack", async () => {
  const fixture = await createFixture();
  try {
    let calls = 0;
    const response = await fixture.handlePaymentApi(
      new Request("https://pathway.example/api/payments/initialize", { method: "POST", body: "{}" }),
      runtime(fixture.db),
      async () => { calls += 1; throw new Error("must not run"); },
    );
    assert.equal(response.status, 400);
    assert.equal(calls, 0);
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("Pages verifies reference, amount, currency and enrollment before marking success", async () => {
  const fixture = await createFixture();
  try {
    const checkout = await initialized(fixture);
    const payment = fixture.sqlite.prepare("SELECT * FROM payments WHERE reference=?").get(checkout.data.transactionId);
    const verifiedResponse = {
      ok: true,
      json: async () => ({ status: true, data: {
        domain: "live",
        reference: payment.reference,
        amount: payment.amount,
        currency: payment.currency,
        status: "success",
        paid_at: "2026-12-27T00:00:00.000Z",
        metadata: { application_id: payment.application_id },
      } }),
    };
    const status = await fixture.handlePaymentApi(
      new Request(`https://pathway.example/api/payments/status?reference=${payment.reference}`),
      runtime(fixture.db),
      async () => verifiedResponse,
    );
    assert.deepEqual(await status.json(), { status: "success", amountMinor: 5965, currency: "GHS" });
    assert.equal(fixture.sqlite.prepare("SELECT status FROM payments WHERE reference=?").get(payment.reference).status, "success");
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("Pages verification rejects mismatched amounts and leaves payment pending", async () => {
  const fixture = await createFixture();
  try {
    const checkout = await initialized(fixture);
    const payment = fixture.sqlite.prepare("SELECT * FROM payments WHERE reference=?").get(checkout.data.transactionId);
    const response = await fixture.handlePaymentApi(
      new Request(`https://pathway.example/api/payments/status?reference=${payment.reference}`),
      runtime(fixture.db),
      async () => ({ ok: true, json: async () => ({ status: true, data: {
        domain: "live", reference: payment.reference, amount: payment.amount + 1, currency: payment.currency,
        status: "success", metadata: { application_id: payment.application_id },
      } }) }),
    );
    assert.deepEqual(await response.json(), { status: "pending", amountMinor: 5965, currency: "GHS" });
    assert.equal(fixture.sqlite.prepare("SELECT status FROM payments WHERE reference=?").get(payment.reference).status, "pending");
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("Pages webhook validates the raw body HMAC and duplicate delivery stays idempotent", async () => {
  const fixture = await createFixture();
  try {
    const checkout = await initialized(fixture);
    const payment = fixture.sqlite.prepare("SELECT * FROM payments WHERE reference=?").get(checkout.data.transactionId);
    const rawBody = JSON.stringify({ event: "charge.success", data: { reference: payment.reference } });
    const signature = crypto.createHmac("sha512", key).update(rawBody).digest("hex");
    let verifyCalls = 0;
    const fetchImpl = async () => {
      verifyCalls += 1;
      return { ok: true, json: async () => ({ status: true, data: {
        domain: "live", reference: payment.reference, amount: payment.amount, currency: payment.currency,
        status: "success", metadata: { application_id: payment.application_id },
      } }) };
    };
    const send = () => fixture.handlePaymentApi(
      new Request("https://pathway.example/api/payments/webhook", {
        method: "POST", headers: { "x-paystack-signature": signature, "content-type": "application/json" }, body: rawBody,
      }),
      runtime(fixture.db),
      fetchImpl,
    );
    assert.equal((await send()).status, 200);
    assert.equal((await send()).status, 200);
    assert.equal(verifyCalls, 1);
    assert.equal(fixture.sqlite.prepare("SELECT status FROM payments WHERE reference=?").get(payment.reference).status, "success");

    const invalid = await fixture.handlePaymentApi(
      new Request("https://pathway.example/api/payments/webhook", { method: "POST", body: rawBody }),
      runtime(fixture.db),
      fetchImpl,
    );
    assert.equal(invalid.status, 401);
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});

test("Pages callback redirects after verification and does not trust a return by itself", async () => {
  const fixture = await createFixture();
  try {
    const checkout = await initialized(fixture);
    const payment = fixture.sqlite.prepare("SELECT status FROM payments WHERE reference=?").get(checkout.data.transactionId);
    const returned = await fixture.handlePaymentApi(
      new Request(`https://pathway.example/api/payments/return?reference=${checkout.data.transactionId}`),
      runtime(fixture.db),
      async () => ({ ok: true, json: async () => ({ status: true, data: { domain: "live", reference: checkout.data.transactionId, amount: 5965, currency: "GHS", status: "pending", metadata: { application_id: fixture.sqlite.prepare("SELECT application_id FROM payments WHERE reference=?").get(checkout.data.transactionId).application_id } } }) }),
    );
    assert.equal(returned.status, 303);
    assert.equal(returned.headers.get("location"), `https://pathway.example/?payment_reference=${checkout.data.transactionId}`);
    assert.equal(payment.status, "pending");
    assert.equal(fixture.sqlite.prepare("SELECT status FROM payments WHERE reference=?").get(checkout.data.transactionId).status, "pending");
  } finally {
    fixture.sqlite.close();
    fs.rmSync(fixture.directory, { recursive: true, force: true });
  }
});
