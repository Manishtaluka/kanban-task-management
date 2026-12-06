
const prisma = require("../config/db");

const checkTaskAccess = async (req, res, next) => {
  try {
    const taskId = req.params.taskId || req.params.id;

    if (!taskId) {
      return res.status(400).json({
        message: "Task ID is required"
      });
    }

    if (!req.user || !req.user.id) {
      return res.status(401).json({
        message: "Authentication required"
      });
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId }
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.user.id,
          workspaceId: task.workspaceId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({
        message: "You do not have access to this task"
      });
    }

    req.task = task;
    req.workspaceId = task.workspaceId;
    req.workspaceRole = membership.role;

    next();
  } catch (error) {
    console.error("Task access middleware error:", error);

    return res.status(500).json({
      message: "Task access check failed"
    });
  }
};

module.exports = checkTaskAccess;
