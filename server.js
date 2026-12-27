"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
const { AMOUNT_MINOR, CURRENCY, initializeTransaction, verifyTransaction, verifyWebhookSignature } = require("./payment-service");

const ROOT = __dirname;
const AMOUNT = AMOUNT_MINOR;
const SERVICE = "Enrollment Processing & Application-Support Service Fee";

function loadEnv(file = path.join(ROOT, ".env")) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
    }
  }
}

function configuration() {
  const termsUrl = process.env.SERVICE_TERMS_URL || "";
  const refundUrl = process.env.REFUND_POLICY_URL || "";
  const supportEmail = process.env.SUPPORT_EMAIL || "";
  const supportPhone = process.env.SUPPORT_PHONE || "";
  const isProduction = process.env.NODE_ENV === "production";
  const configuredBaseUrl = process.env.APP_BASE_URL || "";
  const secret = process.env.PAYSTACK_SECRET_KEY || "";
  const usdToGhsRate = Number(process.env.USD_TO_GHS_RATE || 0);
  const chargeAmount = Number.isFinite(usdToGhsRate) && usdToGhsRate > 0 ? Math.round(500 * usdToGhsRate) : 0;
  const isTest = process.env.NODE_ENV === "test";
  const isConfigured = (value) => Boolean(value) && (isTest || !/(replace|example\.(test|com)|your[-_]actual|yourdomain)/i.test(value));
  const policyReady = [termsUrl, refundUrl, supportEmail, supportPhone, configuredBaseUrl].every(isConfigured) && isHttpsUrl(termsUrl) && isHttpsUrl(refundUrl) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supportEmail);
  const localBaseUrl = `http://localhost:${Number(process.env.PORT) || 3000}`;
  const baseUrl = isProduction || (isHttpsUrl(configuredBaseUrl) && isConfigured(configuredBaseUrl)) ? configuredBaseUrl : (/^http:\/\/localhost(?::\d+)?$/.test(configuredBaseUrl) ? configuredBaseUrl : localBaseUrl);
  const safeBase = isProduction ? isHttpsUrl(baseUrl) && isConfigured(baseUrl) : (isHttpsUrl(baseUrl) || /^http:\/\/localhost(?::\d+)?$/.test(baseUrl));
  const keyModeValid = /^sk_live_[A-Za-z0-9]{20,}$/.test(secret);
  return {
    secret,
    ready: keyModeValid && isConfigured(secret) && safeBase && Number.isSafeInteger(chargeAmount) && chargeAmount > 0,
    mode: "live",
    policyReady: policyReady && safeBase,
    termsUrl,
    refundUrl,
    supportEmail,
    supportPhone,
    baseUrl: safeBase ? baseUrl.replace(/\/$/, "") : "",
    chargeAmount: Number.isSafeInteger(chargeAmount) && chargeAmount > 0 ? chargeAmount : 0,
    usdToGhsRate,
  };
}

function isHttpsUrl(value) {
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}

function createStore(file = path.join(process.env.DATA_DIR || path.join(ROOT, "data"), "payments.sqlite")) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      student_name TEXT NOT NULL,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS payments (
      reference TEXT PRIMARY KEY,
      idempotency_key TEXT NOT NULL UNIQUE,
      application_id TEXT NOT NULL REFERENCES applications(id),
      amount INTEGER NOT NULL,
      currency TEXT NOT NULL,
      provider TEXT NOT NULL DEFAULT 'paystack',
      status TEXT NOT NULL CHECK(status IN ('initializing','pending','success','failed','abandoned')),
      authorization_url TEXT,
      created_at TEXT NOT NULL,
      verified_at TEXT,
      receipt_status TEXT NOT NULL DEFAULT 'not_ready' CHECK(receipt_status IN ('not_ready','pending','sending','sent')),
      receipt_attempted_at TEXT,
      UNIQUE(application_id, reference)
    );
    CREATE INDEX IF NOT EXISTS payments_application_status ON payments(application_id, status);`);
  const columns = db.prepare("PRAGMA table_info(payments)").all().map((column) => column.name);
  if (!columns.includes("receipt_attempted_at")) db.exec("ALTER TABLE payments ADD COLUMN receipt_attempted_at TEXT");
  return db;
}

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" });
  res.end(data);
}

function readBody(req, limit = 32_768) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > limit) { reject(Object.assign(new Error("Request too large"), { status: 413 })); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try { const data = Buffer.concat(chunks).toString("utf8"); resolve(data ? JSON.parse(data) : {}); }
      catch { reject(Object.assign(new Error("Invalid JSON"), { status: 400 })); }
    });
    req.on("error", reject);
  });
}

function createApp({ db = createStore(), fetchImpl = fetch, env = process.env } = {}) {
  const server = http.createServer(async (req, res) => {
    const requestUrl = new URL(req.url, "http://localhost");
    const config = configuration();
    try {
      if (req.method === "GET" && requestUrl.pathname === "/api/health") {
        return json(res, 200, { status: "ok" });
      }
      if (req.method === "GET" && requestUrl.pathname === "/api/payment-config") {
        return json(res, 200, { configured: config.ready, termsUrl: config.termsUrl, refundUrl: config.refundUrl, displayAmountMinor: 500, displayCurrency: "USD", checkoutAmountMinor: config.chargeAmount, checkoutCurrency: CURRENCY });
      }

      if (req.method === "POST" && requestUrl.pathname === "/api/payments/initialize") {
        if (!config.ready) return json(res, 503, { message: "Payment checkout is not configured yet." });
        const body = await readBody(req);
        const enrollment = body.enrollment || {};
        const applicant = enrollment.applicant || {};
        const name = String(applicant.fullName || "").trim();
        const email = String(applicant.email || "").trim().toLowerCase();
        const requestId = String(body.idempotencyKey || "");
        if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || requestId.length < 16 || requestId.length > 100) return json(res, 400, { message: "Complete the required applicant information before payment." });
        const existing = db.prepare("SELECT * FROM payments WHERE idempotency_key=?").get(requestId);
        if (existing) {
          const application = db.prepare("SELECT email FROM applications WHERE id=?").get(existing.application_id);
          if (!application || application.email !== email) return json(res, 409, { message: "This payment request cannot be reused." });
          if (existing.status === "success") return json(res, 409, { message: "This application already has a verified payment." });
          if (existing.status === "pending" && existing.authorization_url) return json(res, 200, { checkoutUrl: existing.authorization_url, status: "pending", transactionId: existing.reference, amountMinor: existing.amount, currency: existing.currency });
          return json(res, 409, { message: "This payment attempt is being recovered. Check its status before starting another payment." });
        }
        const alreadyPaid = db.prepare("SELECT p.reference FROM payments p JOIN applications a ON a.id=p.application_id WHERE a.email=? AND p.status='success' LIMIT 1").get(email);
        if (alreadyPaid) return json(res, 409, { message: "A verified payment already exists for this email address." });
        const paymentRef = `PA${crypto.randomBytes(18).toString("hex")}`;
        const applicationId = crypto.randomUUID();
        const now = new Date().toISOString();
        db.prepare("INSERT INTO applications(id, student_name, email, created_at) VALUES (?, ?, ?, ?)").run(applicationId, name, email, now);
        db.prepare("INSERT INTO payments(reference, idempotency_key, application_id, amount, currency, status, created_at) VALUES (?, ?, ?, ?, ?, 'initializing', ?)").run(paymentRef, requestId, applicationId, config.chargeAmount, CURRENCY, now);
        try {
          const data = await initializeTransaction(config.secret, { email, reference: paymentRef, callbackUrl: `${config.baseUrl}/api/payments/return`, applicationId, amount: config.chargeAmount, currency: CURRENCY }, fetchImpl);
          if (!isHttpsUrl(data.authorization_url) || new URL(data.authorization_url).hostname !== "checkout.paystack.com" || data.reference !== paymentRef) throw new Error("Invalid Paystack response");
          db.prepare("UPDATE payments SET status='pending', authorization_url=? WHERE reference=?").run(data.authorization_url, paymentRef);
          return json(res, 200, { checkoutUrl: data.authorization_url, status: "pending", transactionId: paymentRef, amountMinor: config.chargeAmount, currency: CURRENCY });
        } catch {
          db.prepare("UPDATE payments SET status='failed' WHERE reference=?").run(paymentRef);
          return json(res, 502, { message: "Payment initialization failed. No payment was confirmed." });
        }
      }

      if (req.method === "POST" && requestUrl.pathname === "/api/payments/webhook") {
        const raw = await new Promise((resolve, reject) => { const chunks = []; let size = 0; req.on("data", (chunk) => { size += chunk.length; if (size > 256_000) return reject(new Error("Webhook too large")); chunks.push(chunk); }); req.on("end", () => resolve(Buffer.concat(chunks))); req.on("error", reject); });
        const signature = req.headers["x-paystack-signature"] || "";
        if (!config.secret || !verifyWebhookSignature(raw, signature, config.secret)) return json(res, 401, { message: "Invalid webhook signature." });
        let event;
        try { event = JSON.parse(raw.toString("utf8")); } catch { return json(res, 400, { message: "Invalid webhook payload." }); }
        if (event.event !== "charge.success") return json(res, 200, { received: true });
        await verifyAndRecord(db, config, String(event.data?.reference || ""), fetchImpl);
        return json(res, 200, { received: true });
      }

      if (req.method === "GET" && requestUrl.pathname === "/api/payments/return") {
        const reference = requestUrl.searchParams.get("reference") || "";
        await verifyAndRecord(db, config, reference, fetchImpl);
        res.writeHead(303, { location: `/?payment_reference=${encodeURIComponent(reference)}`, "cache-control": "no-store" });
        return res.end();
      }

      if (req.method === "GET" && requestUrl.pathname === "/api/payments/status") {
        const reference = requestUrl.searchParams.get("reference") || "";
        if (!/^[A-Za-z0-9.=\-]{10,100}$/.test(reference)) return json(res, 400, { message: "Invalid payment reference." });
        const payment = db.prepare("SELECT status, amount, currency FROM payments WHERE reference=?").get(reference);
        if (!payment) return json(res, 404, { status: "unknown" });
        if (payment.status !== "success") await verifyAndRecord(db, config, reference, fetchImpl);
        const updated = db.prepare("SELECT status, amount, currency FROM payments WHERE reference=?").get(reference);
        return json(res, 200, { status: updated.status, amountMinor: updated.amount, currency: updated.currency });
      }

      if (req.method === "GET" && requestUrl.pathname.startsWith("/api/")) return json(res, 404, { message: "Not found." });
      if (req.method !== "GET" && req.method !== "HEAD") return json(res, 405, { message: "Method not allowed." });
      return serveStatic(requestUrl.pathname, res, req.method === "HEAD");
    } catch (error) {
      if (!res.headersSent) json(res, error.status || 500, { message: error.status ? error.message : "Request could not be completed." });
      if (!error.status) console.error("Request failed:", req.method, requestUrl.pathname);
    }
  });
  return server;
}

async function verifyAndRecord(db, config, reference, fetchImpl = fetch) {
  if (!config.secret || !/^[A-Za-z0-9.=\-]{10,100}$/.test(reference)) return false;
  const payment = db.prepare("SELECT * FROM payments WHERE reference=?").get(reference);
  if (!payment) return false;
  if (payment.status === "success") return true;
  const verified = await verifyTransaction(config.secret, reference, fetchImpl);
  let metadata = verified.metadata;
  if (typeof metadata === "string") {
    try { metadata = JSON.parse(metadata); } catch { return false; }
  }
  const expectedDomain = config.secret.startsWith("sk_live_") ? "live" : "test";
  if (verified.domain !== expectedDomain || verified.reference !== reference || verified.amount !== payment.amount || verified.currency !== payment.currency || metadata?.application_id !== payment.application_id) return false;
  if (verified.status !== "success") {
    if (["failed", "abandoned"].includes(verified.status)) db.prepare("UPDATE payments SET status=? WHERE reference=? AND status!='success'").run(verified.status, reference);
    return false;
  }
  const now = verified.paid_at || new Date().toISOString();
  db.prepare("UPDATE payments SET status='success', verified_at=? WHERE reference=? AND status!='success'").run(now, reference);
  return true;
}

function serveStatic(urlPath, res, headOnly = false) {
  let decoded;
  try { decoded = decodeURIComponent(urlPath); } catch { res.writeHead(400); return res.end(); }
  const requested = decoded === "/" ? "/index.html" : decoded;
  const firstSegment = requested.slice(1).split(/[\\/]/, 1)[0].toLowerCase();
  if (firstSegment.startsWith(".") || ["data", "test", "node_modules"].includes(firstSegment) || ["server.js", "payment-service.js", "package.json", "package-lock.json"].includes(firstSegment)) { res.writeHead(404); return res.end("Not found"); }
  const file = path.resolve(ROOT, `.${requested}`);
  if (!file.startsWith(`${ROOT}${path.sep}`) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end("Not found"); }
  const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".json": "application/json; charset=utf-8" };
  res.writeHead(200, { "content-type": types[path.extname(file).toLowerCase()] || "application/octet-stream", "x-content-type-options": "nosniff", "referrer-policy": "strict-origin-when-cross-origin" });
  if (headOnly) return res.end();
  fs.createReadStream(file).pipe(res);
}

if (require.main === module) {
  loadEnv();
  const server = createApp();
  server.listen(Number(process.env.PORT || 3000), "0.0.0.0", () => console.log(`Pathway Atlas server listening on port ${Number(process.env.PORT || 3000)}`));
}

module.exports = { createApp, createStore, configuration, verifyWebhookSignature, verifyAndRecord, loadEnv, AMOUNT, CURRENCY };
