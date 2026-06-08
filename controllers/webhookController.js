const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { confirmBookingFromIntent } = require("../lib/payments");

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

// POST /api/stripe-webhook — receives the RAW body (mounted before express.json).
async function handleStripeWebhook(req, res) {
  if (!webhookSecret) {
    console.warn("[webhook] STRIPE_WEBHOOK_SECRET not set — ignoring event.");
    return res.status(503).send("Webhook not configured.");
  }

  let event;
  try {
    const signature = req.headers["stripe-signature"];
    event = stripe.webhooks.constructEvent(req.body, signature, webhookSecret);
  } catch (err) {
    console.error("[webhook] Signature verification failed:", err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  try {
    if (event.type === "payment_intent.succeeded") {
      const paymentIntent = event.data.object;
      const { confirmed, booking } = await confirmBookingFromIntent(paymentIntent);
      if (confirmed && booking) {
        // Confirmation email is sent inside confirmBookingFromIntent (once).
        console.log(`[webhook] Booking ${booking._id} confirmed via webhook.`);
      }
    }
    return res.json({ received: true });
  } catch (err) {
    console.error("[webhook] Handler error:", err);
    return res.status(500).send("Webhook handler failed.");
  }
}

module.exports = { handleStripeWebhook };
