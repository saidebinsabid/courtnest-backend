const express = require("express");
const { verifyJWT, verifyAdmin } = require("../middlewares/auth");
const c = require("../controllers/userController");

const router = express.Router();

router.get("/users", verifyJWT, verifyAdmin, c.listUsers);
router.post("/users", c.upsertUser);
router.get("/users/role/:email", verifyJWT, c.getUserRole);
router.patch("/users/profile", verifyJWT, c.updateProfile);
router.get("/users/:idOrEmail", verifyJWT, c.getUser);
router.delete("/users/:id", verifyJWT, verifyAdmin, c.deleteUser);

module.exports = router;
