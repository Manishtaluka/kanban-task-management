
const express = require("express");

const router = express.Router();

const authenticateToken =
  require("../middleware/authMiddleware");

const checkWorkspaceAccess =
  require("../middleware/workspaceMiddleware");

const {
  createWorkspace,
  getWorkspaces,
  inviteMember
} = require("../controllers/workspaceController");

const {
  getWorkspaceTasks
} = require("../controllers/taskController");

router.use(authenticateToken);

// Create workspace
router.post("/", createWorkspace);

// Get user's workspaces
router.get("/", getWorkspaces);

// Invite existing registered member
router.post("/:id/members", inviteMember);

// Get tasks for a workspace
router.get(
  "/:id/tasks",
  checkWorkspaceAccess,
  getWorkspaceTasks
);

module.exports = router;
