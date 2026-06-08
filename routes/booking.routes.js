const express = require("express");
const {
  verifyJWT,
  verifyAdmin,
  verifyMember,
  verifyUserOrMember,
} = require("../middlewares/auth");
const c = require("../controllers/bookingController");

const router = express.Router();

router.get("/bookings-request", verifyJWT, verifyAdmin, c.listAllBookings);
router.get("/bookings/approved", verifyJWT, verifyAdmin, c.listApproved);
router.get("/bookings/confirmed", verifyJWT, verifyAdmin, c.listConfirmed);
router.get("/bookings/member-approved", verifyJWT, verifyMember, c.listMemberApproved);
router.get("/bookings/member-confirmed", verifyJWT, verifyMember, c.listMemberConfirmed);
router.get("/bookings/payments", verifyJWT, verifyMember, c.listMemberPayments);
router.get("/bookings/approved/:id", verifyJWT, verifyMember, c.getApprovedById);
router.patch("/bookings/approve/:id", verifyJWT, verifyAdmin, c.approveBooking);
router.patch("/bookings/reject/:id", verifyJWT, verifyAdmin, c.rejectBooking);
router.get("/bookings", verifyJWT, c.listBookings);
router.post("/bookings", verifyJWT, verifyUserOrMember, c.createBooking);
router.delete("/bookings/:id", verifyJWT, verifyUserOrMember, c.deleteBooking);

module.exports = router;
