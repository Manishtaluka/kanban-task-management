
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
  getWorkspaceAnalytics,
} = require("../controllers/analyticsController");

router.get(
  "/workspaces/:id/analytics",
  authenticateToken,
  getWorkspaceAnalytics
);

module.exports = router;
