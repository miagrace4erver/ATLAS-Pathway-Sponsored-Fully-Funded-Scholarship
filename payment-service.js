"use strict";

const crypto = require("node:crypto");

const PAYSTACK_API = "https://api.paystack.co";
const AMOUNT_MINOR = 500;
const CURRENCY = "GHS";

async function request(secret, endpoint, options = {}, fetchImpl = fetch) {
  const response = await fetchImpl(`${PAYSTACK_API}${endpoint}`, {
    method: options.method || "GET",
    headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" },
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    signal: AbortSignal.timeout(12_000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.status !== true) throw new Error("Paystack request failed");
  return result.data;
}

function initializeTransaction(secret, { email, reference, callbackUrl, applicationId, amount = AMOUNT_MINOR, currency = CURRENCY }, fetchImpl = fetch) {
  return request(secret, "/transaction/initialize", {
    method: "POST",
    body: {
      email,
      amount,
      currency,
      reference,
      callback_url: callbackUrl,
      metadata: { application_id: applicationId, service: "Enrollment Processing & Application-Support Service Fee" },
    },
  }, fetchImpl);
}

function verifyTransaction(secret, reference, fetchImpl = fetch) {
  return request(secret, `/transaction/verify/${encodeURIComponent(reference)}`, {}, fetchImpl);
}

function verifyWebhookSignature(rawBody, signature, secret) {
  if (!signature || !/^[a-f0-9]{128}$/i.test(signature)) return false;
  const expected = crypto.createHmac("sha512", secret).update(rawBody).digest();
  const supplied = Buffer.from(signature, "hex");
  return supplied.length === expected.length && crypto.timingSafeEqual(expected, supplied);
}

module.exports = { AMOUNT_MINOR, CURRENCY, initializeTransaction, verifyTransaction, verifyWebhookSignature };
