import { handlePaymentApi } from "../_shared/payment-api.mjs";

export async function onRequest(context) {
  return handlePaymentApi(context.request, context.env);
}
