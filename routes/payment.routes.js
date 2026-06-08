const express = require("express");
const { verifyJWT, verifyMember } = require("../middlewares/auth");
const c = require("../controllers/paymentController");

const router = express.Router();

router.post("/create-payment-intent", verifyJWT, verifyMember, c.createPaymentIntent);
router.post("/payments", verifyJWT, verifyMember, c.recordPayment);

module.exports = router;
