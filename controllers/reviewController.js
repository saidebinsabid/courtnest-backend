const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

const COLLECTION = "reviews";

// POST /api/reviews (Member only) — submit a review (starts as "pending")
const createReview = asyncHandler(async (req, res) => {
  const { rating, comment, title } = req.body;

  const numericRating = parseInt(rating, 10);
  if (!numericRating || numericRating < 1 || numericRating > 5) {
    throw new ApiError(400, "Rating must be between 1 and 5.");
  }
  if (!comment || typeof comment !== "string" || comment.trim().length < 3) {
    throw new ApiError(400, "Please write a short review.");
  }

  // Identity comes from the verified member — never trusted from the body.
  const db = getDB();
  const result = await db.collection(COLLECTION).insertOne({
    name: req.user?.name || "Member",
    email: req.decoded.email,
    photoURL: req.user?.photoURL || "",
    title: typeof title === "string" ? title.trim().slice(0, 60) : "",
    rating: numericRating,
    comment: comment.trim().slice(0, 600),
    status: "pending",
    showOnHome: false,
    created_at: new Date(),
  });

  return res.status(201).json({ message: "Review submitted for approval.", id: result.insertedId });
});

// GET /api/reviews/home (Public) — approved + flagged for the homepage
const listHomeReviews = asyncHandler(async (req, res) => {
  const db = getDB();
  const reviews = await db
    .collection(COLLECTION)
    .find({ status: "approved", showOnHome: true })
    .sort({ created_at: -1 })
    .toArray();
  return res.json(reviews);
});

// GET /api/reviews/my (Member only) — the caller's own reviews + statuses
const listMyReviews = asyncHandler(async (req, res) => {
  const db = getDB();
  const reviews = await db
    .collection(COLLECTION)
    .find({ email: req.decoded.email })
    .sort({ created_at: -1 })
    .toArray();
  return res.json(reviews);
});

// GET /api/reviews (Admin only) — all reviews for moderation
const listReviews = asyncHandler(async (req, res) => {
  const status = typeof req.query.status === "string" ? req.query.status : null;
  const query = status ? { status } : {};
  const db = getDB();
  const reviews = await db
    .collection(COLLECTION)
    .find(query)
    .sort({ created_at: -1 })
    .toArray();
  return res.json(reviews);
});

// PATCH /api/reviews/:id (Admin only) — approve / reject / toggle homepage
const updateReview = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid review ID");

  const { status, showOnHome } = req.body;
  const updateFields = {};
  if (status !== undefined) {
    if (!["pending", "approved", "rejected"].includes(status)) {
      throw new ApiError(400, "Invalid status");
    }
    updateFields.status = status;
    // Hide rejected/pending reviews from the homepage automatically.
    if (status !== "approved") updateFields.showOnHome = false;
  }
  if (showOnHome !== undefined) updateFields.showOnHome = Boolean(showOnHome);

  if (Object.keys(updateFields).length === 0) {
    throw new ApiError(400, "Nothing to update");
  }

  const db = getDB();
  const result = await db
    .collection(COLLECTION)
    .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

  if (result.matchedCount === 0) throw new ApiError(404, "Review not found");
  return res.json({ message: "Review updated" });
});

// DELETE /api/reviews/:id (Admin only)
const deleteReview = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid review ID");

  const db = getDB();
  const result = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) });
  if (result.deletedCount === 0) throw new ApiError(404, "Review not found");
  return res.json({ message: "Review deleted" });
});

module.exports = {
  createReview,
  listHomeReviews,
  listMyReviews,
  listReviews,
  updateReview,
  deleteReview,
};
