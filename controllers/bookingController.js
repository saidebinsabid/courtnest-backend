const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");
const {
  sendBookingRequestEmail,
  sendBookingApprovedEmail,
} = require("../lib/email");

// GET /api/bookings-request (Admin only — all bookings)
const listAllBookings = asyncHandler(async (req, res) => {
  const db = getDB();
  const bookings = await db.collection("bookings").find().sort({ created_at: -1 }).toArray();
  return res.json(bookings);
});

// GET /api/bookings/approved (Admin only)
const listApproved = asyncHandler(async (req, res) => {
  const db = getDB();
  const bookings = await db.collection("bookings").find({ status: "approved" }).toArray();
  return res.json(bookings);
});

// GET /api/bookings/confirmed (Admin only)
const listConfirmed = asyncHandler(async (req, res) => {
  const db = getDB();
  const bookings = await db.collection("bookings").find({ status: "confirmed" }).toArray();
  return res.json(bookings);
});

// GET /api/bookings/member-approved (Member only) — scoped to the caller
const listMemberApproved = asyncHandler(async (req, res) => {
  const db = getDB();
  const bookings = await db
    .collection("bookings")
    .find({ status: "approved", userEmail: req.decoded.email })
    .sort({ created_at: -1 })
    .toArray();
  return res.json(bookings);
});

// GET /api/bookings/member-confirmed (Member only) — scoped to the caller
const listMemberConfirmed = asyncHandler(async (req, res) => {
  const db = getDB();
  const bookings = await db
    .collection("bookings")
    .find({ status: "confirmed", userEmail: req.decoded.email })
    .sort({ created_at: -1 })
    .toArray();
  return res.json(bookings);
});

// GET /api/bookings/payments (Member only) — scoped to the caller
const listMemberPayments = asyncHandler(async (req, res) => {
  const db = getDB();
  const payments = await db
    .collection("bookings")
    .find({ paid: true, userEmail: req.decoded.email })
    .sort({ paidAt: -1 })
    .toArray();
  return res.json(payments);
});

// GET /api/bookings/approved/:id (Member only) — ownership enforced
const getApprovedById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid booking ID");

  const db = getDB();
  const booking = await db.collection("bookings").findOne({
    _id: new ObjectId(id),
    status: "approved",
    userEmail: req.decoded.email,
  });
  if (!booking) throw new ApiError(404, "Booking not found or not approved");
  return res.json(booking);
});

// PATCH /api/bookings/approve/:id (Admin only)
const approveBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid booking ID");

  const { email } = req.body;
  if (!email) throw new ApiError(400, "User email is required.");

  const db = getDB();
  const bookingUpdate = await db
    .collection("bookings")
    .updateOne({ _id: new ObjectId(id) }, { $set: { status: "approved" } });

  const userUpdate = await db.collection("users").updateOne(
    { email },
    { $set: { role: "member", member_since: new Date().toISOString() } }
  );

  // Fetch full booking details for the approval email (id only in the request).
  const booking = await db
    .collection("bookings")
    .findOne({ _id: new ObjectId(id) });

  if (booking) {
    const user = await db.collection("users").findOne({ email });
    sendBookingApprovedEmail(booking.userEmail, user?.name || booking.userName, {
      courtName: booking.courtName,
      courtType: booking.courtType,
      date: booking.date,
      slots: booking.slots,
      totalPrice: booking.totalPrice,
      bookingId: id,
    }).catch((err) => console.error("[email] bookingApproved:", err.message));
  }

  return res.json({
    message: "Booking approved and user promoted to member.",
    bookingUpdate,
    userUpdate,
  });
});

// PATCH /api/bookings/reject/:id (Admin only)
const rejectBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid booking ID");

  const db = getDB();
  const result = await db
    .collection("bookings")
    .updateOne({ _id: new ObjectId(id) }, { $set: { status: "rejected" } });

  if (result.modifiedCount === 0) {
    throw new ApiError(404, "Booking not found or already rejected.");
  }
  return res.json({ message: "Booking status updated to rejected." });
});

// GET /api/bookings (Authenticated) — admins see all, others only their own
const listBookings = asyncHandler(async (req, res) => {
  const db = getDB();
  const decodedEmail = req.decoded.email;
  const user = await db.collection("users").findOne({ email: decodedEmail });
  if (!user) throw new ApiError(403, "forbidden access");

  const query = user.role === "admin" ? {} : { userEmail: decodedEmail };
  const bookings = await db
    .collection("bookings")
    .find(query)
    .sort({ created_at: -1 })
    .toArray();
  return res.json(bookings);
});

// POST /api/bookings (User/Member) — price + court details read from the DB
const createBooking = asyncHandler(async (req, res) => {
  const { courtId, date, slots } = req.body;

  const userEmail = req.decoded.email;
  const userName = req.user?.name || req.body.userName || "No Name";

  if (
    !courtId || !ObjectId.isValid(courtId) || !date ||
    !Array.isArray(slots) || slots.length === 0
  ) {
    throw new ApiError(400, "Missing or invalid required fields.");
  }

  const db = getDB();
  const court = await db.collection("courts").findOne({
    _id: new ObjectId(courtId),
    status: "Available",
  });
  if (!court) throw new ApiError(404, "Court not available.");

  const validSlots = Array.isArray(court.slots) ? court.slots : [];
  if (!slots.every((s) => validSlots.includes(s))) {
    throw new ApiError(400, "One or more slots are invalid.");
  }

  const totalPrice = parseFloat(court.price) * slots.length;

  const result = await db.collection("bookings").insertOne({
    courtId: new ObjectId(courtId),
    courtName: court.name,
    userEmail,
    userName,
    courtType: court.type,
    date,
    slots,
    totalPrice,
    status: "pending",
    created_at: new Date(),
  });

  // Fire-and-forget — email failure must never block the response.
  sendBookingRequestEmail(userEmail, userName, {
    courtName: court.name,
    courtType: court.type,
    date,
    slots,
    totalPrice,
  }).catch((err) => console.error("[email] bookingRequest:", err.message));

  return res.status(201).json({
    message: "Booking request submitted.",
    bookingId: result.insertedId,
  });
});

// DELETE /api/bookings/:id (User/Member) — ownership enforced
const deleteBooking = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid booking ID");

  const db = getDB();
  const result = await db.collection("bookings").deleteOne({
    _id: new ObjectId(id),
    userEmail: req.decoded.email,
  });
  if (result.deletedCount === 0) throw new ApiError(404, "Booking not found.");
  return res.json({ message: "Booking deleted successfully." });
});

module.exports = {
  listAllBookings,
  listApproved,
  listConfirmed,
  listMemberApproved,
  listMemberConfirmed,
  listMemberPayments,
  getApprovedById,
  approveBooking,
  rejectBooking,
  listBookings,
  createBooking,
  deleteBooking,
};
