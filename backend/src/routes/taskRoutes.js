
const express = require("express");

const router = express.Router();

const authenticateToken =
  require("../middleware/authMiddleware");

const checkWorkspaceAccess =
  require("../middleware/workspaceMiddleware");

const checkTaskAccess =
  require("../middleware/taskAccessMiddleware");

const {
  createTask,
  getTaskById,
  updateTask,
  deleteTask,
  createSubtask,
  updateSubtask,
  deleteSubtask,
  createComment,
  getComments
} = require("../controllers/taskController");

// Require JWT for all task APIs
router.use(authenticateToken);

// CREATE TASK
router.post(
  "/",
  checkWorkspaceAccess,
  createTask
);

// GET INDIVIDUAL TASK
router.get(
  "/:id",
  checkTaskAccess,
  getTaskById
);

// UPDATE TASK
router.put(
  "/:id",
  checkTaskAccess,
  updateTask
);

// DELETE TASK
router.delete(
  "/:id",
  checkTaskAccess,
  deleteTask
);

// CREATE SUBTASK
router.post(
  "/:id/subtasks",
  checkTaskAccess,
  createSubtask
);

// UPDATE SUBTASK
router.put(
  "/:taskId/subtasks/:subtaskId",
  checkTaskAccess,
  updateSubtask
);

// DELETE SUBTASK
router.delete(
  "/:taskId/subtasks/:subtaskId",
  checkTaskAccess,
  deleteSubtask
);

// CREATE COMMENT
router.post(
  "/:id/comments",
  checkTaskAccess,
  createComment
);

// GET COMMENTS
router.get(
  "/:id/comments",
  checkTaskAccess,
  getComments
);

module.exports = router;
