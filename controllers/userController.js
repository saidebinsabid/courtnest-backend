const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { isConfigured, verifyFirebaseToken } = require("../lib/firebaseAdmin");
const { sendWelcomeEmail } = require("../lib/email");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

const isProduction = process.env.NODE_ENV === "production";

// Fields safe to return to the owner/admin (never leak the whole document).
function publicUser(user) {
  if (!user) return null;
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    photoURL: user.photoURL,
    role: user.role,
    registered_at: user.registered_at || user.registerd_at,
    member_since: user.member_since,
    last_log_in: user.last_log_in,
  };
}

// GET /api/users (Admin only)
const listUsers = asyncHandler(async (req, res) => {
  const role = typeof req.query.role === "string" ? req.query.role : null;
  const query = role ? { role } : {};
  const db = getDB();
  const users = await db.collection("users").find(query).toArray();
  return res.json(users.map(publicUser));
});

// POST /api/users
// Called right after Firebase signup, BEFORE a session cookie exists, so it is
// authenticated with the Firebase ID token. Identity comes from the verified
// token; `role` is never read from the body (only set on insert).
const upsertUser = asyncHandler(async (req, res) => {
  let email, name, photoURL;

  if (isConfigured) {
    try {
      const decoded = await verifyFirebaseToken(req.body.idToken);
      email = decoded.email;
      name = decoded.name || req.body.name;
      photoURL = decoded.picture || req.body.photoURL;
    } catch {
      throw new ApiError(401, "Invalid or expired ID token");
    }
  } else if (!isProduction) {
    console.warn("[users] FIREBASE_* not set — trusting request body (dev only).");
    ({ email, name, photoURL } = req.body);
  } else {
    throw new ApiError(503, "Auth is not configured on the server.");
  }

  if (!email || typeof email !== "string") {
    throw new ApiError(400, "Email is required");
  }

  const updateDoc = {
    $setOnInsert: { role: "user", registered_at: new Date() },
    $set: {
      name: name || "No Name",
      photoURL: photoURL || "",
      last_log_in: new Date(),
    },
  };

  const db = getDB();
  const result = await db
    .collection("users")
    .updateOne({ email }, updateDoc, { upsert: true });

  // Welcome email on first registration only (best-effort, non-blocking).
  if (result.upsertedCount) {
    sendWelcomeEmail(email, name);
  }

  return res.json({ message: result.upsertedCount ? "User created" : "User updated" });
});

// GET /api/users/role/:email (Authenticated — self or admin)
const getUserRole = asyncHandler(async (req, res) => {
  const requested = decodeURIComponent(req.params.email);
  const db = getDB();

  const caller = await db.collection("users").findOne({ email: req.decoded.email });
  const isAdmin = caller?.role === "admin";

  if (!isAdmin && requested !== req.decoded.email) {
    throw new ApiError(403, "forbidden access");
  }

  const user = await db.collection("users").findOne({ email: requested });
  if (!user) return res.json({ role: "user" });

  const role = user.role === "admin" || user.role === "member" ? user.role : "user";
  return res.json({ role });
});

// GET /api/users/:idOrEmail (Authenticated — self or admin only)
const getUser = asyncHandler(async (req, res) => {
  const { idOrEmail } = req.params;
  const db = getDB();

  const caller = await db.collection("users").findOne({ email: req.decoded.email });
  const isAdmin = caller?.role === "admin";

  let query = {};
  if (idOrEmail.includes("@")) {
    const email = decodeURIComponent(idOrEmail);
    if (!isAdmin && email !== req.decoded.email) {
      throw new ApiError(403, "forbidden access");
    }
    query = { email };
  } else {
    if (!ObjectId.isValid(idOrEmail)) {
      throw new ApiError(400, "Invalid user ID");
    }
    query = { _id: new ObjectId(idOrEmail) };
  }

  const user = await db.collection("users").findOne(query);
  if (user && !isAdmin && user.email !== req.decoded.email) {
    throw new ApiError(403, "forbidden access");
  }

  return res.json(publicUser(user));
});

// DELETE /api/users/:id (Admin only)
const deleteUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!ObjectId.isValid(id)) {
    throw new ApiError(400, "Invalid user ID");
  }
  const db = getDB();
  const result = await db.collection("users").deleteOne({ _id: new ObjectId(id) });
  return res.json(result);
});

// PATCH /api/users/profile (Authenticated)
const updateProfile = asyncHandler(async (req, res) => {
  const { name, photoURL } = req.body;
  const email = req.decoded?.email;
  if (!email) throw new ApiError(400, "Email is required");

  const updateDoc = {};
  if (typeof name === "string") updateDoc.name = name;
  if (typeof photoURL === "string") updateDoc.photoURL = photoURL;

  if (Object.keys(updateDoc).length === 0) {
    throw new ApiError(400, "Nothing to update");
  }

  const db = getDB();
  const result = await db
    .collection("users")
    .updateOne({ email }, { $set: updateDoc });

  return res.json({
    message: "Profile updated successfully",
    modifiedCount: result.modifiedCount,
  });
});

module.exports = {
  listUsers,
  upsertUser,
  getUserRole,
  getUser,
  deleteUser,
  updateProfile,
};
