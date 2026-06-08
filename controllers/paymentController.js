const { ObjectId } = require("mongodb");
const stripe = require("stripe")(process.env.STRIPE_SECRET_KEY);
const { getDB } = require("../config/db");
const { resolveCouponDiscount, confirmBookingFromIntent } = require("../lib/payments");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

// Stripe enforces a minimum charge (≈ $0.50 for USD).
const MIN_CHARGE_CENTS = 50;

// POST /api/create-payment-intent (Member only)
// Amount is computed on the server from the booking + a server-validated coupon.
const createPaymentIntent = asyncHandler(async (req, res) => {
  const { bookingId, couponCode } = req.body;
  if (!bookingId || !ObjectId.isValid(bookingId)) {
    throw new ApiError(400, "A valid bookingId is required.");
  }

  const db = getDB();
  const booking = await db.collection("bookings").findOne({
    _id: new ObjectId(bookingId),
    userEmail: req.decoded.email,
    status: "approved",
  });
  if (!booking) throw new ApiError(404, "Approved booking not found for this account.");

  const baseAmount = parseFloat(booking.totalPrice);
  if (!Number.isFinite(baseAmount) || baseAmount <= 0) {
    throw new ApiError(400, "Invalid booking amount.");
  }

  const discount = await resolveCouponDiscount(couponCode, baseAmount);
  const finalAmount = Math.max(0, baseAmount - discount);
  const amountInCents = Math.round(finalAmount * 100);

  if (amountInCents < MIN_CHARGE_CENTS) {
    throw new ApiError(400, "Final amount is below the minimum charge.");
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount: amountInCents,
    currency: "usd",
    payment_method_types: ["card"],
    metadata: {
      bookingId: String(booking._id),
      userEmail: req.decoded.email,
      couponCode: discount > 0 ? String(couponCode).toUpperCase() : "",
    },
  });

  return res.json({
    clientSecret: paymentIntent.client_secret,
    amount: finalAmount,
    discount,
  });
});

// POST /api/payments (Member only)
// Verifies the PaymentIntent with Stripe before confirming. The webhook is the
// primary source of truth; this is the client-driven fallback.
const recordPayment = asyncHandler(async (req, res) => {
  const { transactionId } = req.body;
  if (!transactionId || typeof transactionId !== "string") {
    throw new ApiError(400, "transactionId is required.");
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(transactionId);
  if (!paymentIntent || paymentIntent.status !== "succeeded") {
    throw new ApiError(400, "Payment has not succeeded.");
  }
  if (paymentIntent.metadata?.userEmail !== req.decoded.email) {
    throw new ApiError(403, "forbidden access");
  }

  const { confirmed, booking } = await confirmBookingFromIntent(paymentIntent);
  if (!booking) throw new ApiError(404, "Booking not found.");

  return res.json({
    message: confirmed
      ? "Payment recorded and booking confirmed."
      : "Booking already confirmed.",
    bookingId: String(booking._id),
  });
});

module.exports = { createPaymentIntent, recordPayment };
