const express = require("express");
const { issueToken, logout } = require("../controllers/authController");

const router = express.Router();

router.post("/jwt", issueToken);
router.get("/logout", logout);

module.exports = router;
