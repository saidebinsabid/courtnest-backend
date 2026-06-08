const jwt = require("jsonwebtoken");
const { getDB } = require("../config/db");

const secret = process.env.JWT_SECRET;

// Middleware to verify JWT from cookie or authorization header
async function verifyJWT(req, res, next) {
  const token = req.cookies.accessToken;

  if (!token) {
    return res.status(401).json({ message: "unauthorized access" });
  }

  try {
    const decoded = jwt.verify(token, secret);
    req.decoded = decoded;
    next();
  } catch (error) {
    return res.status(403).json({ message: "forbidden access" });
  }
}

// Middleware to verify Admin role
async function verifyAdmin(req, res, next) {
  try {
    const email = req.decoded.email;
    const db = getDB();
    const user = await db.collection("users").findOne({ email });

    if (!user || user.role !== "admin") {
      return res.status(403).json({ message: "forbidden access" });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("verifyAdmin error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

// Middleware to verify Member role
async function verifyMember(req, res, next) {
  try {
    const email = req.decoded.email;
    const db = getDB();
    const user = await db.collection("users").findOne({ email });

    if (!user || user.role !== "member") {
      return res.status(403).json({ message: "forbidden access" });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("verifyMember error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

// Middleware to verify Admin or Member role
async function verifyAdminOrMember(req, res, next) {
  try {
    const email = req.decoded.email;
    const db = getDB();
    const user = await db.collection("users").findOne({ email });

    if (!user || (user.role !== "admin" && user.role !== "member")) {
      return res.status(403).json({ message: "forbidden access" });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("verifyAdminOrMember error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

// Middleware to verify User or Member role
async function verifyUserOrMember(req, res, next) {
  try {
    const email = req.decoded.email;
    const db = getDB();
    const user = await db.collection("users").findOne({ email });

    if (!user || (user.role !== "user" && user.role !== "member")) {
      return res.status(403).json({ message: "forbidden access" });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error("verifyUserOrMember error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

module.exports = {
  verifyJWT,
  verifyAdmin,
  verifyMember,
  verifyAdminOrMember,
  verifyUserOrMember,
};
