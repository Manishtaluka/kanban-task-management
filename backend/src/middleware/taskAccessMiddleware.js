
const prisma = require("../config/db");

const checkTaskAccess = async (req, res, next) => {
  try {
    const taskId = req.params.taskId || req.params.id;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: {
        id: true,
        workspaceId: true
      }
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
    console.error(error);

    res.status(500).json({
      message: "Task authorization failed"
    });
  }
};

module.exports = checkTaskAccess;
