const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");
const cookieParser = require("cookie-parser");

const apiRoutes = require("./routes");
const { handleStripeWebhook } = require("./controllers/webhookController");
const { notFound, errorHandler } = require("./middlewares/errorHandler");

const app = express();

// Behind a proxy (host) so secure cookies + rate-limit IPs work.
app.set("trust proxy", 1);

// Security headers
app.use(helmet());

// CORS — origins from env (comma-separated), localhost default for dev.
const allowedOrigins = (process.env.CORS_ORIGINS || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// Stripe webhook needs the RAW body for signature verification — mount BEFORE
// express.json(). Do not move this below the JSON parser.
app.post(
  "/api/stripe-webhook",
  express.raw({ type: "application/json" }),
  handleStripeWebhook
);

// Body parsing (size-limited to blunt large-payload abuse)
app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Strip MongoDB operators ($, .) from user input (NoSQL-injection defense).
app.use(mongoSanitize());

// Rate limiting
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(globalLimiter);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});
app.use("/api/jwt", authLimiter);

// Health check
app.get("/", (req, res) => {
  res.json({ message: "CourtNest Backend Running Successfully!" });
});

// API
app.use("/api", apiRoutes);

// 404 + central error handler (must be last)
app.use(notFound);
app.use(errorHandler);

module.exports = app;
