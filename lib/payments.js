/**
 * Shared payment helpers used by both the Stripe webhook (source of truth)
 * and the client-driven /payments fallback. Both paths are idempotent: a
 * booking is only moved from "approved" -> "confirmed" once.
 */
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { sendBookingConfirmationEmail } = require("./email");

/**
 * Server-side coupon validation. Returns the discount in the SAME currency
 * unit as bookingAmount (dollars). Never trust a discount sent by the client.
 */
async function resolveCouponDiscount(code, bookingAmount) {
  if (!code || typeof code !== "string") return 0;

  const db = getDB();
  const coupon = await db.collection("coupons").findOne({
    code: code.toUpperCase(),
    status: "active",
  });
  if (!coupon) return 0;

  const now = new Date();
  const startDate = new Date(coupon.startDate);
  const endDate = new Date(coupon.endDate);
  if (now < startDate || now > endDate) return 0;

  if (bookingAmount < parseFloat(coupon.minAmount || 0)) return 0;

  const discount = parseFloat(coupon.value || 0);
  if (!Number.isFinite(discount) || discount < 0) return 0;

  // Never let a discount exceed the booking total.
  return Math.min(discount, bookingAmount);
}

/**
 * Confirm a booking from a verified Stripe PaymentIntent.
 * Idempotent — only updates a booking that is still "approved".
 * Returns { confirmed: boolean, booking } where booking is the updated doc.
 */
async function confirmBookingFromIntent(paymentIntent) {
  const db = getDB();
  const bookingId = paymentIntent?.metadata?.bookingId;

  if (!bookingId || !ObjectId.isValid(bookingId)) {
    return { confirmed: false, booking: null };
  }

  const _id = new ObjectId(bookingId);
  const amountPaid = (paymentIntent.amount_received ?? paymentIntent.amount) / 100;
  const method = paymentIntent.payment_method_types?.[0] || "card";

  const result = await db.collection("bookings").updateOne(
    { _id, status: "approved" },
    {
      $set: {
        status: "confirmed",
        paid: true,
        transactionId: paymentIntent.id,
        paymentMethod: method,
        paidAt: new Date(),
        payerEmail: paymentIntent.metadata?.userEmail || null,
        paymentAmount: amountPaid,
      },
    }
  );

  const booking = await db.collection("bookings").findOne({ _id });
  const confirmed = result.modifiedCount > 0;

  // Send the confirmation email exactly once, when the booking first flips to
  // confirmed (best-effort, non-blocking).
  if (confirmed && booking) {
    sendBookingConfirmationEmail(booking);
  }

  return { confirmed, booking };
}

module.exports = {
  resolveCouponDiscount,
  confirmBookingFromIntent,
};
