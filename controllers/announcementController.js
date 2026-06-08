const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

const COLLECTION = "newAnnouncement";

// GET /api/announcements (Admin or Member)
const listAnnouncements = asyncHandler(async (req, res) => {
  const db = getDB();
  const announcements = await db.collection(COLLECTION).find().sort({ created_at: -1 }).toArray();
  return res.json(announcements);
});

// POST /api/announcements (Admin only)
const createAnnouncement = asyncHandler(async (req, res) => {
  const data = req.body;
  if (
    !data.title || !data.description || !data.category || !data.priority ||
    !data.startDate || !data.endDate || !data.photoUrl || !data.createdBy
  ) {
    throw new ApiError(400, "All fields are required.");
  }

  data.created_at = new Date();
  const db = getDB();
  const result = await db.collection(COLLECTION).insertOne(data);
  return res.status(201).json({ message: "Announcement added successfully.", id: result.insertedId });
});

// PATCH /api/announcements/:id (Admin only)
const updateAnnouncement = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid announcement ID");

  const updatedData = req.body;
  delete updatedData._id;

  const db = getDB();
  const result = await db
    .collection(COLLECTION)
    .updateOne({ _id: new ObjectId(id) }, { $set: updatedData });

  if (result.matchedCount === 0) throw new ApiError(404, "Announcement not found or unchanged.");
  return res.json({ message: "Announcement updated successfully." });
});

// DELETE /api/announcements/:id (Admin only)
const deleteAnnouncement = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid announcement ID");

  const db = getDB();
  const result = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) });
  if (result.deletedCount === 0) throw new ApiError(404, "Announcement not found.");
  return res.json({ message: "Announcement deleted successfully." });
});

// GET /api/upadte-announcements (Public) — list, optional category filter
const listByCategory = asyncHandler(async (req, res) => {
  const category = req.query.category;
  const query = category ? { category } : {};
  const db = getDB();
  const announcements = await db.collection(COLLECTION).find(query).sort({ created_at: -1 }).toArray();
  return res.json(announcements);
});

// GET /api/public-announcements (Public) — list with count
const listPublic = asyncHandler(async (req, res) => {
  const category = req.query.category;
  const filter = {};
  if (category && category !== "All") filter.category = category;

  const db = getDB();
  const announcements = await db.collection(COLLECTION).find(filter).sort({ created_at: -1 }).toArray();
  return res.json({ count: announcements.length, data: announcements });
});

// GET /api/public-announcements/:id (Public)
const getPublicById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid announcement ID");

  const db = getDB();
  const announcement = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
  if (!announcement) throw new ApiError(404, "Announcement not found");
  return res.json(announcement);
});

// GET /api/announcements/home (Public) — admin-selected (showOnHome) for the
// homepage; falls back to the 4 most recent if the admin hasn't picked any yet.
const listHomeAnnouncements = asyncHandler(async (req, res) => {
  const db = getDB();
  let items = await db
    .collection(COLLECTION)
    .find({ showOnHome: true })
    .sort({ created_at: -1 })
    .toArray();

  if (items.length === 0) {
    items = await db
      .collection(COLLECTION)
      .find()
      .sort({ created_at: -1 })
      .limit(4)
      .toArray();
  }
  return res.json(items);
});

// GET /api/recent-event-announcements (Public) — upcoming events
const listRecentEvents = asyncHandler(async (req, res) => {
  const { category, startDate } = req.query;
  const query = {};
  if (category) query.category = category;
  if (startDate) query.startDate = { $gte: startDate };

  const db = getDB();
  const events = await db
    .collection(COLLECTION)
    .find(query)
    .sort({ startDate: 1 })
    .limit(10)
    .toArray();
  return res.json(events);
});

module.exports = {
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listByCategory,
  listPublic,
  getPublicById,
  listRecentEvents,
  listHomeAnnouncements,
};
