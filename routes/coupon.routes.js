const express = require("express");
const { verifyJWT, verifyAdmin } = require("../middlewares/auth");
const c = require("../controllers/couponController");

// Mounted at /api/coupons
const router = express.Router();

router.get("/", verifyJWT, verifyAdmin, c.listCoupons);
router.post("/", verifyJWT, verifyAdmin, c.createCoupon);
router.patch("/:id", verifyJWT, verifyAdmin, c.updateCoupon);
router.delete("/:id", verifyJWT, verifyAdmin, c.deleteCoupon);

module.exports = router;
