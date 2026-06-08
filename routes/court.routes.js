const express = require("express");
const { verifyJWT, verifyAdmin } = require("../middlewares/auth");
const c = require("../controllers/courtController");

const router = express.Router();

router.get("/courts/details", c.getAvailableCourts);
router.get("/courts", verifyJWT, verifyAdmin, c.listCourts);
router.post("/courts", verifyJWT, verifyAdmin, c.createCourt);
router.patch("/courts/:id", verifyJWT, verifyAdmin, c.updateCourt);
router.delete("/courts/:id", verifyJWT, verifyAdmin, c.deleteCourt);

module.exports = router;
