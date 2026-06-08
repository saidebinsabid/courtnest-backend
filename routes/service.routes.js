const express = require("express");
const { verifyJWT, verifyAdmin } = require("../middlewares/auth");
const c = require("../controllers/serviceController");

const router = express.Router();

router.get("/services/home", c.listHomeServices);
router.get("/services", c.listServices);
router.get("/services/:id", c.getService);
router.post("/services", verifyJWT, verifyAdmin, c.createService);
router.patch("/services/:id", verifyJWT, verifyAdmin, c.updateService);
router.delete("/services/:id", verifyJWT, verifyAdmin, c.deleteService);

module.exports = router;
