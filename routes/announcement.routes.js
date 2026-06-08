const express = require("express");
const {
  verifyJWT,
  verifyAdmin,
  verifyAdminOrMember,
} = require("../middlewares/auth");
const c = require("../controllers/announcementController");

// Mounted at /api/announcements
const router = express.Router();

router.get("/home", c.listHomeAnnouncements);
router.get("/", verifyJWT, verifyAdminOrMember, c.listAnnouncements);
router.post("/", verifyJWT, verifyAdmin, c.createAnnouncement);
router.patch("/:id", verifyJWT, verifyAdmin, c.updateAnnouncement);
router.delete("/:id", verifyJWT, verifyAdmin, c.deleteAnnouncement);

module.exports = router;
