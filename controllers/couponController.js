const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

// GET /api/coupons (Admin only)
const listCoupons = asyncHandler(async (req, res) => {
  const db = getDB();
  const coupons = await db.collection("coupons").find().sort({ created_at: -1 }).toArray();
  return res.json(coupons);
});

// POST /api/coupons (Admin only)
const createCoupon = asyncHandler(async (req, res) => {
  const data = req.body;
  if (!data.code) throw new ApiError(400, "Coupon code is required");

  const db = getDB();
  const exists = await db.collection("coupons").findOne({ code: data.code.toUpperCase() });
  if (exists) throw new ApiError(409, "Coupon code must be unique");

  const result = await db.collection("coupons").insertOne({
    ...data,
    code: data.code.toUpperCase(),
  });
  return res.json(result);
});

// PATCH /api/coupons/:id (Admin only)
const updateCoupon = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid coupon ID");

  const updateData = req.body;
  delete updateData._id;

  if (updateData.startDate) updateData.startDate = new Date(updateData.startDate);
  if (updateData.endDate) updateData.endDate = new Date(updateData.endDate);
  if (updateData.value !== undefined) updateData.value = parseFloat(updateData.value);
  if (updateData.minAmount !== undefined) updateData.minAmount = parseFloat(updateData.minAmount);

  const db = getDB();
  const result = await db
    .collection("coupons")
    .updateOne({ _id: new ObjectId(id) }, { $set: updateData });

  if (result.matchedCount === 0) throw new ApiError(404, "Coupon not found");
  return res.json({ message: "Coupon updated successfully" });
});

// DELETE /api/coupons/:id (Admin only)
const deleteCoupon = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid coupon ID");

  const db = getDB();
  const result = await db.collection("coupons").deleteOne({ _id: new ObjectId(id) });
  return res.json(result);
});

// GET /api/active-coupon (Public)
const getActiveCoupons = asyncHandler(async (req, res) => {
  const db = getDB();
  const today = new Date();

  let coupons = await db.collection("coupons").find({ status: "active" }).toArray();
  coupons = coupons.map((coupon) => ({
    ...coupon,
    startDate: typeof coupon.startDate === "string" ? new Date(coupon.startDate) : coupon.startDate,
    endDate: typeof coupon.endDate === "string" ? new Date(coupon.endDate) : coupon.endDate,
  }));

  const activeCoupons = coupons.filter((c) => c.endDate >= today);
  activeCoupons.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  return res.json(activeCoupons);
});

// POST /api/apply-coupon (Member only) — validation for display; the real
// discount is re-validated server-side at payment-intent creation.
const applyCoupon = asyncHandler(async (req, res) => {
  const { code, bookingAmount } = req.body;
  if (!code || bookingAmount === undefined) {
    return res.status(400).json({ valid: false, message: "Invalid input." });
  }

  const db = getDB();
  const coupon = await db.collection("coupons").findOne({
    code: code.toUpperCase(),
    status: "active",
  });
  if (!coupon) {
    return res.json({ valid: false, message: "Coupon not found or inactive." });
  }

  const now = new Date();
  if (now < new Date(coupon.startDate) || now > new Date(coupon.endDate)) {
    return res.json({ valid: false, message: "Coupon expired or not started yet." });
  }

  if (parseFloat(bookingAmount) < parseFloat(coupon.minAmount || 0)) {
    return res.json({
      valid: false,
      message: `Booking amount must be at least $${coupon.minAmount} to use this coupon.`,
      minAmount: coupon.minAmount,
    });
  }

  return res.json({
    valid: true,
    discountAmount: parseFloat(coupon.value),
    minAmount: coupon.minAmount,
    message: "Coupon valid.",
  });
});

module.exports = {
  listCoupons,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  getActiveCoupons,
  applyCoupon,
};
