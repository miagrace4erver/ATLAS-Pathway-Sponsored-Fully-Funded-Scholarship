const PAYSTACK_API = "https://api.paystack.co";
const USD_FEE_MINOR = 500;
const CURRENCY = "GHS";
const REFERENCE_PATTERN = /^[A-Za-z0-9.=\-]{10,100}$/;

const json = (status, body) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
  },
});

function configuration(env) {
  const secret = String(env.PAYSTACK_SECRET_KEY || "");
  const baseInput = String(env.APP_BASE_URL || "");
  let baseUrl = "";
  try {
    const parsed = new URL(baseInput);
    if (parsed.protocol === "https:" && parsed.pathname === "/" && !parsed.search && !parsed.hash && !parsed.username && !parsed.password) {
      baseUrl = parsed.origin;
    }
  } catch {
    // Invalid or absent production URL leaves checkout unavailable.
  }
  const rate = Number(env.USD_TO_GHS_RATE || 0);
  const amount = Number.isFinite(rate) && rate > 0 ? Math.round(USD_FEE_MINOR * rate) : 0;
  const validSecret = /^sk_live_[A-Za-z0-9]{20,}$/.test(secret) && !/replace|example|your[-_]actual/i.test(secret);
  return {
    secret,
    baseUrl,
    rate,
    amount: Number.isSafeInteger(amount) ? amount : 0,
    termsUrl: httpsUrl(env.SERVICE_TERMS_URL),
    refundUrl: httpsUrl(env.REFUND_POLICY_URL),
    ready: validSecret && Boolean(baseUrl) && Number.isSafeInteger(amount) && amount > 0,
  };
}

function httpsUrl(value) {
  try {
    const url = new URL(String(value || ""));
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function requireDatabase(env) {
  if (!env.DB || typeof env.DB.prepare !== "function") throw new Error("D1 binding is unavailable");
  return env.DB;
}

async function readJson(request, limit = 32_768) {
  const raw = await request.arrayBuffer();
  if (raw.byteLength > limit) return { error: json(413, { message: "Request too large." }) };
  try {
    return { value: raw.byteLength ? JSON.parse(new TextDecoder().decode(raw)) : {} };
  } catch {
    return { error: json(400, { message: "Invalid JSON." }) };
  }
}

async function paystackRequest(secret, endpoint, { method = "GET", body } = {}, fetchImpl = fetch) {
  const response = await fetchImpl(`${PAYSTACK_API}${endpoint}`, {
    method,
    headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(12_000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== true) throw new Error("Paystack request failed");
  return result.data;
}

async function verifyWebhookSignature(rawBody, signature, secret) {
  if (!/^[a-f0-9]{128}$/i.test(String(signature || ""))) return false;
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-512" },
      false,
      ["sign"],
    );
    const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, rawBody));
    const suppliedHex = signature.toLowerCase();
    let difference = 0;
    for (let index = 0; index < expected.length; index += 1) {
      difference |= expected[index] ^ Number.parseInt(suppliedHex.slice(index * 2, index * 2 + 2), 16);
    }
    return difference === 0;
  } catch {
    return false;
  }
}

function checkoutResponse(payment) {
  if (payment.status === "success") return json(409, { message: "This application already has a verified payment." });
  if (payment.status === "pending" && payment.authorization_url) {
    return json(200, {
      checkoutUrl: payment.authorization_url,
      status: "pending",
      transactionId: payment.reference,
      amountMinor: payment.amount,
      currency: payment.currency,
    });
  }
  return json(409, { message: "This payment attempt is being recovered. Check its status before starting another payment." });
}

async function verifyAndRecord(db, config, reference, fetchImpl) {
  if (!REFERENCE_PATTERN.test(reference)) return false;
  const payment = await db.prepare(
    "SELECT p.*, a.email FROM payments p JOIN applications a ON a.id=p.application_id WHERE p.reference=?",
  ).bind(reference).first();
  if (!payment) return false;
  if (payment.status === "success") return true;

  const verified = await paystackRequest(config.secret, `/transaction/verify/${encodeURIComponent(reference)}`, {}, fetchImpl);
  let metadata = verified.metadata;
  if (typeof metadata === "string") {
    try { metadata = JSON.parse(metadata); } catch { return false; }
  }
  if (
    verified.domain !== "live" ||
    verified.reference !== reference ||
    verified.amount !== payment.amount ||
    verified.currency !== payment.currency ||
    metadata?.application_id !== payment.application_id
  ) return false;

  if (["failed", "abandoned"].includes(verified.status)) {
    await db.prepare("UPDATE payments SET status=? WHERE reference=? AND status!='success'")
      .bind(verified.status, reference).run();
    return false;
  }
  if (verified.status !== "success") return false;

  const paidAt = verified.paid_at || new Date().toISOString();
  await db.prepare(
    "UPDATE payments SET status='success', verified_at=? WHERE reference=? AND application_id=? AND amount=? AND currency=? AND status!='success'",
  ).bind(paidAt, reference, payment.application_id, payment.amount, payment.currency).run();
  return true;
}

export async function handlePaymentApi(request, env, fetchImpl = fetch) {
  const url = new URL(request.url);
  const config = configuration(env);

  try {
    if (request.method === "GET" && url.pathname === "/api/health") {
      const db = requireDatabase(env);
      await db.prepare("SELECT 1 AS ok").first();
      return json(200, { status: "ok" });
    }
    if (request.method === "GET" && url.pathname === "/api/payment-config") {
      return json(200, {
        configured: config.ready,
        termsUrl: config.termsUrl,
        refundUrl: config.refundUrl,
        displayAmountMinor: USD_FEE_MINOR,
        displayCurrency: "USD",
        checkoutAmountMinor: config.amount,
        checkoutCurrency: CURRENCY,
      });
    }

    if (request.method === "POST" && url.pathname === "/api/payments/initialize") {
      if (!config.ready) return json(503, { message: "Payment checkout is not configured yet." });
      const db = requireDatabase(env);
      const parsed = await readJson(request);
      if (parsed.error) return parsed.error;
      const body = parsed.value || {};
      const enrollment = body.enrollment || {};
      const applicant = enrollment.applicant || {};
      const name = String(applicant.fullName || "").trim();
      const email = String(applicant.email || "").trim().toLowerCase();
      const idempotencyKey = String(body.idempotencyKey || "");
      if (name.length < 2 || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || idempotencyKey.length < 16 || idempotencyKey.length > 100) {
        return json(400, { message: "Complete the required applicant information before payment." });
      }

      const existing = await db.prepare("SELECT * FROM payments WHERE idempotency_key=?")
        .bind(idempotencyKey).first();
      if (existing) {
        const application = await db.prepare("SELECT email FROM applications WHERE id=?")
          .bind(existing.application_id).first();
        if (!application || application.email !== email) return json(409, { message: "This payment request cannot be reused." });
        return checkoutResponse(existing);
      }

      const alreadyPaid = await db.prepare(
        "SELECT p.reference FROM payments p JOIN applications a ON a.id=p.application_id WHERE a.email=? AND p.status='success' LIMIT 1",
      ).bind(email).first();
      if (alreadyPaid) return json(409, { message: "A verified payment already exists for this email address." });

      const reference = `PA${crypto.randomUUID().replaceAll("-", "")}`;
      const applicationId = crypto.randomUUID();
      const now = new Date().toISOString();
      try {
        const results = await db.batch([
          db.prepare("INSERT INTO applications(id, student_name, email, created_at) VALUES (?, ?, ?, ?)")
            .bind(applicationId, name, email, now),
          db.prepare("INSERT INTO payments(reference, idempotency_key, application_id, amount, currency, status, created_at) VALUES (?, ?, ?, ?, ?, 'initializing', ?)")
            .bind(reference, idempotencyKey, applicationId, config.amount, CURRENCY, now),
        ]);
        if (results?.some((result) => result.success === false)) throw new Error("D1 batch failed");
      } catch {
        const racedPayment = await db.prepare("SELECT * FROM payments WHERE idempotency_key=?")
          .bind(idempotencyKey).first();
        if (racedPayment) {
          const racedApplication = await db.prepare("SELECT email FROM applications WHERE id=?")
            .bind(racedPayment.application_id).first();
          if (!racedApplication || racedApplication.email !== email) return json(409, { message: "This payment request cannot be reused." });
          return checkoutResponse(racedPayment);
        }
        return json(409, { message: "This payment request could not be reserved. Please try again." });
      }

      try {
        const data = await paystackRequest(config.secret, "/transaction/initialize", {
          method: "POST",
          body: {
            email,
            reference,
            amount: config.amount,
            currency: CURRENCY,
            callback_url: `${config.baseUrl}/api/payments/return`,
            metadata: { application_id: applicationId, service: "Enrollment Processing & Application-Support Service Fee" },
          },
        }, fetchImpl);
        const checkoutUrl = new URL(data.authorization_url);
        if (checkoutUrl.protocol !== "https:" || checkoutUrl.hostname !== "checkout.paystack.com" || data.reference !== reference) {
          throw new Error("Invalid Paystack checkout response");
        }
        await db.prepare("UPDATE payments SET status='pending', authorization_url=? WHERE reference=? AND status='initializing'")
          .bind(checkoutUrl.href, reference).run();
        return json(200, {
          checkoutUrl: checkoutUrl.href,
          status: "pending",
          transactionId: reference,
          amountMinor: config.amount,
          currency: CURRENCY,
        });
      } catch {
        await db.prepare("UPDATE payments SET status='failed' WHERE reference=? AND status='initializing'")
          .bind(reference).run();
        return json(502, { message: "Payment initialization failed. No payment was confirmed." });
      }
    }

    if (request.method === "POST" && url.pathname === "/api/payments/webhook") {
      const rawBody = await request.arrayBuffer();
      if (rawBody.byteLength > 256_000) return json(413, { message: "Webhook payload too large." });
      const signature = request.headers.get("x-paystack-signature") || "";
      if (!config.secret || !(await verifyWebhookSignature(rawBody, signature, config.secret))) {
        return json(401, { message: "Invalid webhook signature." });
      }
      let event;
      try { event = JSON.parse(new TextDecoder().decode(rawBody)); } catch { return json(400, { message: "Invalid webhook payload." }); }
      if (event.event !== "charge.success") return json(200, { received: true });
      await verifyAndRecord(requireDatabase(env), config, String(event.data?.reference || ""), fetchImpl);
      return json(200, { received: true });
    }

    if (request.method === "GET" && url.pathname === "/api/payments/return") {
      const reference = url.searchParams.get("reference") || "";
      if (config.ready && reference) await verifyAndRecord(requireDatabase(env), config, reference, fetchImpl);
      return new Response(null, {
        status: 303,
        headers: {
          location: `${config.baseUrl || url.origin}/?payment_reference=${encodeURIComponent(reference)}`,
          "cache-control": "no-store",
        },
      });
    }

    if (request.method === "GET" && url.pathname === "/api/payments/status") {
      const reference = url.searchParams.get("reference") || "";
      if (!REFERENCE_PATTERN.test(reference)) return json(400, { message: "Invalid payment reference." });
      const db = requireDatabase(env);
      let payment = await db.prepare("SELECT status, amount, currency FROM payments WHERE reference=?")
        .bind(reference).first();
      if (!payment) return json(404, { status: "unknown" });
      if (payment.status !== "success" && config.ready) {
        await verifyAndRecord(db, config, reference, fetchImpl);
        payment = await db.prepare("SELECT status, amount, currency FROM payments WHERE reference=?")
          .bind(reference).first();
      }
      return json(200, { status: payment.status, amountMinor: payment.amount, currency: payment.currency });
    }

    return json(404, { message: "Not found." });
  } catch {
    return json(500, { message: "Request could not be completed." });
  }
}
