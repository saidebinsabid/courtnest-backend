const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

// GET /api/courts/details (Public — available courts only)
const getAvailableCourts = asyncHandler(async (req, res) => {
  const db = getDB();
  const courts = await db.collection("courts").find({ status: "Available" }).toArray();
  return res.json(courts);
});

// GET /api/courts (Admin only)
const listCourts = asyncHandler(async (req, res) => {
  const category = req.query.category;
  let query = {};
  if (category && category !== "all") {
    query = { type: { $regex: new RegExp(`^${category}$`, "i") } };
  }
  const db = getDB();
  const courts = await db.collection("courts").find(query).toArray();
  return res.json(courts);
});

// POST /api/courts (Admin only)
const createCourt = asyncHandler(async (req, res) => {
  const {
    image, name, description, type, courtId, surface, environment,
    capacity, slotDuration, slots, closedDays, status, amenities, price,
  } = req.body;

  if (
    !image || !name || !description || !type || !courtId || !surface ||
    !environment || !capacity || !slotDuration || !slots || !status || !price
  ) {
    throw new ApiError(400, "All required fields must be provided");
  }
  if (!Array.isArray(slots) || slots.length === 0) {
    throw new ApiError(400, "Slots must be a non-empty array");
  }

  const newCourt = {
    image, name, description, type, courtId, surface, environment,
    capacity: parseInt(capacity),
    slotDuration,
    slots,
    closedDays: Array.isArray(closedDays) ? closedDays : [],
    status,
    amenities: Array.isArray(amenities) ? amenities : [],
    price: parseFloat(price),
    created_at: new Date(),
  };

  const db = getDB();
  const result = await db.collection("courts").insertOne(newCourt);
  return res.status(201).json({ message: "Court added successfully", courtId: result.insertedId });
});

// PATCH /api/courts/:id (Admin only)
const updateCourt = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid court ID");

  const {
    image, name, description, type, surface, environment,
    capacity, slotDuration, slots, closedDays, amenities, status, price,
  } = req.body;

  const updateFields = {};
  if (image) updateFields.image = image;
  if (name) updateFields.name = name;
  if (description) updateFields.description = description;
  if (type) updateFields.type = type;
  if (surface) updateFields.surface = surface;
  if (environment) updateFields.environment = environment;
  if (capacity !== undefined) updateFields.capacity = parseInt(capacity);
  if (slotDuration) updateFields.slotDuration = slotDuration;
  if (slots) updateFields.slots = Array.isArray(slots) ? slots : [];
  if (closedDays) updateFields.closedDays = Array.isArray(closedDays) ? closedDays : [];
  if (amenities) updateFields.amenities = Array.isArray(amenities) ? amenities : [];
  if (status) updateFields.status = status;
  if (price !== undefined) updateFields.price = parseFloat(price);

  const db = getDB();
  const result = await db
    .collection("courts")
    .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

  if (result.matchedCount === 0) throw new ApiError(404, "Court not found");
  return res.json({ message: "Court updated successfully" });
});

// DELETE /api/courts/:id (Admin only)
const deleteCourt = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid court ID");

  const db = getDB();
  const result = await db.collection("courts").deleteOne({ _id: new ObjectId(id) });
  if (result.deletedCount === 0) throw new ApiError(404, "Court not found");

  return res.json({ message: "Court deleted successfully", deletedCount: result.deletedCount });
});

module.exports = {
  getAvailableCourts,
  listCourts,
  createCourt,
  updateCourt,
  deleteCourt,
};
