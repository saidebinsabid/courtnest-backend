/**
 * Vercel Serverless Entry Point
 * ─────────────────────────────
 * Local development uses the root `index.js` which calls `app.listen()`.
 * Vercel routes ALL traffic here instead via vercel.json.
 *
 * The DB connection is cached across warm invocations so each request
 * does NOT open a new MongoDB connection (crucial for serverless cold starts).
 */

require("dotenv").config();

const { connectDB } = require("../config/db");
const app = require("../app");

let dbReady = false;

module.exports = async (req, res) => {
  if (!dbReady) {
    await connectDB();
    dbReady = true;
  }
  return app(req, res);
};
