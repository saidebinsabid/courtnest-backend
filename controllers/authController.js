const jwt = require("jsonwebtoken");
const { getDB } = require("../config/db");
const { isConfigured, verifyFirebaseToken } = require("../lib/firebaseAdmin");
const asyncHandler = require("../utils/asyncHandler");
const ApiError = require("../utils/ApiError");

const secret = process.env.JWT_SECRET;
const isProduction = process.env.NODE_ENV === "production";

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const cookieConfig = () => ({
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
  maxAge: SESSION_TTL_MS,
  // In production set COOKIE_DOMAIN (e.g. ".courtnest.com") so the cookie is
  // shared between the app and the API subdomain and the Next middleware can
  // read it. Left undefined in dev (host-only on localhost, port-agnostic).
  ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
});

// POST /api/jwt
// Issues a session cookie ONLY after verifying the caller's Firebase ID token.
// The email is taken from the verified token, never from the request body.
const issueToken = asyncHandler(async (req, res) => {
  const { idToken, email: bodyEmail } = req.body;
  let email;

  if (isConfigured) {
    try {
      const decoded = await verifyFirebaseToken(idToken);
      email = decoded.email;
    } catch {
      throw new ApiError(401, "Invalid or expired ID token");
    }
  } else if (!isProduction) {
    console.warn(
      "[auth] FIREBASE_* not set — issuing JWT without verifying the ID token (dev only)."
    );
    email = bodyEmail;
  } else {
    console.error("[auth] FIREBASE_* env vars are missing in production.");
    throw new ApiError(503, "Authentication is not configured on the server.");
  }

  if (!email || typeof email !== "string") {
    throw new ApiError(400, "Email is required");
  }

  const db = getDB();
  const user = await db.collection("users").findOne({ email });
  if (!user) {
    throw new ApiError(401, "User not found");
  }

  const token = jwt.sign({ email }, secret, { expiresIn: "7d" });
  res.cookie("accessToken", token, cookieConfig());
  return res.json({ success: true });
});

// GET /api/logout
const logout = (req, res) => {
  const clearConfig = { ...cookieConfig(), maxAge: 0, expires: new Date(0) };
  res.cookie("accessToken", "", clearConfig);
  res.cookie("token", "", clearConfig);
  return res.json({ message: "Logged out successfully" });
};

module.exports = { issueToken, logout };
