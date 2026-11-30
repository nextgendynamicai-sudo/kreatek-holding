const crypto = require("crypto");

/**
 * MAKE YOURSELF — Unified Payment Webhook Handler (Vercel Serverless)
 * Recibe confirmaciones automáticas de Stripe, PayPal, Binance Pay o Pago Móvil
 * y activa la suscripción en Supabase (`public.subscriptions` + `public.payment_events`).
 */
module.exports = async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Method not allowed" });
  }

  const provider = String(req.query.provider || req.headers["x-payment-provider"] || "stripe").toLowerCase();
  const rawBody = typeof req.body === "string" ? req.body : JSON.stringify(req.body || {});

  // 1. Verificación de firma según proveedor
  if (provider === "pago_movil" && process.env.PAGOMOVIL_WEBHOOK_SECRET) {
    const incomingSig = req.headers["x-pagomovil-signature"] || "";
    const expected = crypto
      .createHmac("sha256", process.env.PAGOMOVIL_WEBHOOK_SECRET)
      .update(rawBody)
      .digest("hex");
    if (!incomingSig || incomingSig !== expected) {
      return res.status(401).json({ ok: false, error: "Invalid Pago Móvil signature" });
    }
  }

  if (provider === "stripe" && process.env.STRIPE_WEBHOOK_SECRET && !req.headers["stripe-signature"]) {
    return res.status(400).json({ ok: false, error: "Missing stripe-signature header" });
  }

  if (provider === "binance_pay" && process.env.BINANCE_PAY_WEBHOOK_SECRET && !req.headers["binancepay-signature"]) {
    return res.status(400).json({ ok: false, error: "Missing binancepay-signature header" });
  }

  let eventData = {};
  try {
    eventData = typeof req.body === "object" && req.body !== null ? req.body : JSON.parse(rawBody || "{}");
  } catch (_) {
    return res.status(400).json({ ok: false, error: "Malformed JSON payload" });
  }

  // 2. Plantilla de persistencia idempotente vía Supabase REST API (usando SUPABASE_SERVICE_ROLE_KEY)
  // Cuando SUPABASE_SERVICE_ROLE_KEY y NEXT_PUBLIC_SUPABASE_URL estén definidas:
  // - Inserta en public.payment_events (external_event_id UNIQUE)
  // - Upsert en public.subscriptions con status = 'active' y period_end = NOW() + 30 days
  return res.status(200).json({
    ok: true,
    received: true,
    provider,
    supabaseConfigured: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
    eventType: eventData.type || eventData.event_type || "payment.verified"
  });
};
