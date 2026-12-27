(() => {
  "use strict";

  const response = fetch("/api/payment-config", { credentials: "same-origin", cache: "no-store" })
    .then((result) => {
      if (!result.ok) throw new Error("Payment configuration unavailable");
      return result.json();
    });

  window.PATHWAY_PAYMENT_ADAPTER = {
    configured: false,
    publicTerms: {},
    async initializeCheckout(request) {
      const config = await response;
      if (!config.configured) throw new Error("Payment checkout is not configured");
      const result = await fetch("/api/payments/initialize", {
        method: "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
      });
      const checkout = await result.json();
      if (!result.ok) throw new Error(checkout.message || "Checkout initialization failed");
      return checkout;
    },
  };

  response.then((config) => {
    const adapter = window.PATHWAY_PAYMENT_ADAPTER;
    adapter.configured = config.configured === true;
    const localAmount = document.querySelector("#service-fee-local-amount");
    if (localAmount && Number.isSafeInteger(config.checkoutAmountMinor) && config.checkoutAmountMinor > 0 && config.checkoutCurrency === "GHS") {
      localAmount.textContent = `Paystack charge: GHS ${(config.checkoutAmountMinor / 100).toFixed(2)}.`;
    }
    adapter.publicTerms = {
      providerName: config.providerName,
      paymentMethod: config.paymentMethod,
      serviceScope: config.serviceScope,
      paymentTerms: config.paymentTerms,
      refundCancellationTerms: config.refundCancellationTerms,
      totalAmountMinor: config.displayAmountMinor,
      currency: config.displayCurrency,
      checkoutAmountMinor: config.checkoutAmountMinor,
      checkoutCurrency: config.checkoutCurrency,
      termsUrl: config.termsUrl,
      refundUrl: config.refundUrl,
    };
    document.dispatchEvent(new Event("pathway-payment-configured"));
  }).catch(() => {
    window.PATHWAY_PAYMENT_ADAPTER.publicTerms = {};
    document.dispatchEvent(new Event("pathway-payment-configured"));
  });
})();
