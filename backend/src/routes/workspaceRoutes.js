
const express = require("express");

const router = express.Router();

const authenticateToken = require("../middleware/authMiddleware");

const {
  createWorkspace,
  getWorkspaces,
  inviteMember
} = require("../controllers/workspaceController");

// All routes in this file require JWT authentication
router.use(authenticateToken);

router.post("/", createWorkspace);

router.get("/", getWorkspaces);

router.post("/:id/members", inviteMember);

module.exports = router;
