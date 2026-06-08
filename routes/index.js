/**
 * Aggregates every API route under a single router that app.js mounts at /api.
 * External paths are unchanged from the original flat layout.
 */
const express = require("express");

const { verifyJWT, verifyMember, verifyAdmin } = require("../middlewares/auth");

const authRoutes = require("./auth.routes");
const userRoutes = require("./user.routes");
const courtRoutes = require("./court.routes");
const bookingRoutes = require("./booking.routes");
const couponRoutes = require("./coupon.routes");
const announcementRoutes = require("./announcement.routes");
const paymentRoutes = require("./payment.routes");
const serviceRoutes = require("./service.routes");
const reviewRoutes = require("./review.routes");

const couponController = require("../controllers/couponController");
const announcementController = require("../controllers/announcementController");
const statsController = require("../controllers/statsController");

const router = express.Router();

// Routers that live at the /api root
router.use("/", authRoutes);
router.use("/", userRoutes);
router.use("/", courtRoutes);
router.use("/", bookingRoutes);
router.use("/", paymentRoutes);
router.use("/", serviceRoutes);
router.use("/", reviewRoutes);

// Sub-mounted routers
router.use("/coupons", couponRoutes);
router.use("/announcements", announcementRoutes);

// Standalone public/member endpoints (kept at their original paths)
router.get("/active-coupon", couponController.getActiveCoupons);
router.post("/apply-coupon", verifyJWT, verifyMember, couponController.applyCoupon);

router.get("/upadte-announcements", announcementController.listByCategory);
router.get("/public-announcements", announcementController.listPublic);
router.get("/public-announcements/:id", announcementController.getPublicById);
router.get("/recent-event-announcements", announcementController.listRecentEvents);

router.get("/admin-stats", verifyJWT, verifyAdmin, statsController.getAdminStats);

module.exports = router;
