const express = require("express");
const { verifyJWT, verifyAdmin, verifyMember } = require("../middlewares/auth");
const c = require("../controllers/reviewController");

const router = express.Router();

// Public
router.get("/reviews/home", c.listHomeReviews);

// Member
router.get("/reviews/my", verifyJWT, verifyMember, c.listMyReviews);
router.post("/reviews", verifyJWT, verifyMember, c.createReview);

// Admin
router.get("/reviews", verifyJWT, verifyAdmin, c.listReviews);
router.patch("/reviews/:id", verifyJWT, verifyAdmin, c.updateReview);
router.delete("/reviews/:id", verifyJWT, verifyAdmin, c.deleteReview);

module.exports = router;
