/**
 * MAKE YOURSELF — Checkout Session Initializer (Vercel Serverless)
 * Preparado para conectar Stripe, PayPal, Binance Pay y Pago Móvil automatizado.
 */
module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(204).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  let body = req.body || {};
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch (_) {
      body = {};
    }
  }

  const plan = body.plan === "fisico" ? "fisico" : "digital";
  const provider = ["stripe", "paypal", "binance_pay", "pago_movil"].includes(body.provider)
    ? body.provider
    : "stripe";
  const amountUsd = plan === "fisico" ? 5 : 3;
  const orderId = `MYS-${Date.now().toString(36).toUpperCase()}`;

  // Punto de integración automática según variables de entorno configuradas:
  // - Stripe: process.env.STRIPE_SECRET_KEY + STRIPE_PRICE_ID_DIGITAL / STRIPE_PRICE_ID_FISICO
  // - PayPal: process.env.PAYPAL_CLIENT_ID + PAYPAL_CLIENT_SECRET
  // - Binance Pay: process.env.BINANCE_PAY_API_KEY + BINANCE_PAY_SECRET_KEY
  // - Pago Móvil: process.env.PAGOMOVIL_GATEWAY_URL + PAGOMOVIL_API_KEY
  const gatewayConfigured = Boolean(
    (provider === "stripe" && process.env.STRIPE_SECRET_KEY) ||
    (provider === "paypal" && process.env.PAYPAL_CLIENT_ID) ||
    (provider === "binance_pay" && process.env.BINANCE_PAY_API_KEY) ||
    (provider === "pago_movil" && process.env.PAGOMOVIL_API_KEY)
  );

  return res.status(200).json({
    ok: true,
    mode: gatewayConfigured ? "gateway_ready" : "mvp_onboarding",
    orderId,
    plan,
    amountUsd,
    provider,
    checkoutUrl: `/MakeYourSelf/gracias?plan=${encodeURIComponent(plan)}&method=${encodeURIComponent(provider)}&order=${encodeURIComponent(orderId)}`
  });
};
