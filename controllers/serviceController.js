const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

const COLLECTION = "services";

// GET /api/services (Public) — all services, newest first
const listServices = asyncHandler(async (req, res) => {
  const db = getDB();
  const services = await db
    .collection(COLLECTION)
    .find()
    .sort({ order: 1, created_at: -1 })
    .toArray();
  return res.json(services);
});

// GET /api/services/home (Public) — only the ones flagged to show on home
const listHomeServices = asyncHandler(async (req, res) => {
  const db = getDB();
  const services = await db
    .collection(COLLECTION)
    .find({ showOnHome: true })
    .sort({ order: 1, created_at: -1 })
    .toArray();
  return res.json(services);
});

// GET /api/services/:id (Public)
const getService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid service ID");

  const db = getDB();
  const service = await db.collection(COLLECTION).findOne({ _id: new ObjectId(id) });
  if (!service) throw new ApiError(404, "Service not found");
  return res.json(service);
});

// POST /api/services (Admin only)
const createService = asyncHandler(async (req, res) => {
  const { title, description, image, price, category, showOnHome } = req.body;

  if (!title || !description || !image) {
    throw new ApiError(400, "Title, description and image are required.");
  }

  const db = getDB();
  const result = await db.collection(COLLECTION).insertOne({
    title,
    description,
    image,
    price: price !== undefined && price !== "" ? parseFloat(price) : null,
    category: category || "General",
    showOnHome: Boolean(showOnHome),
    order: 0,
    created_at: new Date(),
  });

  return res.status(201).json({ message: "Service created", id: result.insertedId });
});

// PATCH /api/services/:id (Admin only)
const updateService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid service ID");

  const { title, description, image, price, category, showOnHome } = req.body;
  const updateFields = {};
  if (title !== undefined) updateFields.title = title;
  if (description !== undefined) updateFields.description = description;
  if (image !== undefined) updateFields.image = image;
  if (category !== undefined) updateFields.category = category;
  if (price !== undefined) updateFields.price = price === "" ? null : parseFloat(price);
  if (showOnHome !== undefined) updateFields.showOnHome = Boolean(showOnHome);

  if (Object.keys(updateFields).length === 0) {
    throw new ApiError(400, "Nothing to update");
  }

  const db = getDB();
  const result = await db
    .collection(COLLECTION)
    .updateOne({ _id: new ObjectId(id) }, { $set: updateFields });

  if (result.matchedCount === 0) throw new ApiError(404, "Service not found");
  return res.json({ message: "Service updated" });
});

// DELETE /api/services/:id (Admin only)
const deleteService = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) throw new ApiError(400, "Invalid service ID");

  const db = getDB();
  const result = await db.collection(COLLECTION).deleteOne({ _id: new ObjectId(id) });
  if (result.deletedCount === 0) throw new ApiError(404, "Service not found");
  return res.json({ message: "Service deleted" });
});

module.exports = {
  listServices,
  listHomeServices,
  getService,
  createService,
  updateService,
  deleteService,
};
