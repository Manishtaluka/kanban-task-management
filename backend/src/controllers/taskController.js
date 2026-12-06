
const { Prisma } = require("@prisma/client");
const prisma = require("../config/db");

// Valid values must match your Prisma enums.
const VALID_STATUSES = ["Pending", "Processing", "Done"];
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

const TASK_INCLUDE = {
  assignee: {
    select: {
      id: true,
      email: true,
    },
  },
  subtasks: true,
  comments: {
    include: {
      user: {
        select: {
          id: true,
          email: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  },
};

// Socket.IO helper
function emitToWorkspace(req, event, data, workspaceId) {
  const io = req.app.get("io");

  if (io && workspaceId) {
    io.to(`workspace_${workspaceId}`).emit(event, data);
  }
}

// Validate due date
function parseDueDate(value) {
  if (value === null || value === "") {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return undefined;
  }

  return date;
}

// Check whether a user belongs to a workspace
async function isWorkspaceMember(userId, workspaceId) {
  const membership = await prisma.workspaceMember.findUnique({
    where: {
      userId_workspaceId: {
        userId,
        workspaceId,
      },
    },
  });

  return Boolean(membership);
}

// Get task with all related information
async function getCompleteTask(taskId) {
  return prisma.task.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });
}

// --------------------------------------------------
// 1. CREATE TASK
// POST /api/tasks
// --------------------------------------------------

const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      dueDate,
      workspaceId,
      assigneeId,
    } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Task title is required",
      });
    }

    if (!workspaceId) {
      return res.status(400).json({
        message: "Workspace ID is required",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not a member of this workspace",
      });
    }

    const taskPriority = priority || "MEDIUM";

    if (!VALID_PRIORITIES.includes(taskPriority)) {
      return res.status(400).json({
        message: "Invalid task priority",
      });
    }

    const parsedDate =
      dueDate === undefined ? null : parseDueDate(dueDate);

    if (parsedDate === undefined) {
      return res.status(400).json({
        message: "Invalid due date",
      });
    }

    // Check that the assignee belongs to this workspace.
    if (assigneeId) {
      const assigneeIsMember = await isWorkspaceMember(
        assigneeId,
        workspaceId
      );

      if (!assigneeIsMember) {
        return res.status(400).json({
          message: "Assignee is not a member of this workspace",
        });
      }
    }

    const task = await prisma.$transaction(
      async (tx) => {
        const lastTask = await tx.task.findFirst({
          where: {
            workspaceId,
            status: "Pending",
          },
          orderBy: {
            order: "desc",
          },
        });

        const nextOrder = lastTask ? lastTask.order + 1 : 0;

        return tx.task.create({
          data: {
            title: title.trim(),
            description: description || null,
            priority: taskPriority,
            dueDate: parsedDate,
            status: "Pending",
            order: nextOrder,
            workspaceId,
            assigneeId: assigneeId || null,
          },
          include: TASK_INCLUDE,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    emitToWorkspace(
      req,
      "task_created",
      task,
      workspaceId
    );

    return res.status(201).json({
      message: "Task created successfully",
      task,
    });
  } catch (error) {
    console.error("Create task error:", error);

    if (error.code === "P2034" || error.code === "P2002") {
      return res.status(409).json({
        message: "Task position conflict. Please try again.",
      });
    }

    return res.status(500).json({
      message: "Failed to create task",
    });
  }
};

// --------------------------------------------------
// 2. GET ALL TASKS IN A WORKSPACE
// GET /api/workspaces/:id/tasks
// --------------------------------------------------

const getWorkspaceTasks = async (req, res) => {
  try {
    const workspaceId = req.params.id;

    const isMember = await isWorkspaceMember(
      req.user.id,
      workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not a member of this workspace",
      });
    }

    const tasks = await prisma.task.findMany({
      where: {
        workspaceId,
      },
      include: TASK_INCLUDE,
      orderBy: [
        { status: "asc" },
        { order: "asc" },
      ],
    });

    return res.status(200).json({
      count: tasks.length,
      tasks,
    });
  } catch (error) {
    console.error("Get workspace tasks error:", error);

    return res.status(500).json({
      message: "Failed to fetch tasks",
    });
  }
};

// --------------------------------------------------
// 3. GET SINGLE TASK
// GET /api/tasks/:id
// --------------------------------------------------

const getTaskById = async (req, res) => {
  try {
    const taskId = req.params.id;

    const task = await prisma.task.findUnique({
      where: {
        id: taskId,
      },
      include: TASK_INCLUDE,
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      task.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to access this task",
      });
    }

    return res.status(200).json({ task });
  } catch (error) {
    console.error("Get task error:", error);

    return res.status(500).json({
      message: "Failed to fetch task",
    });
  }
};

// --------------------------------------------------
// 4. UPDATE TASK / MOVE TASK
// PUT /api/tasks/:id
// --------------------------------------------------

const updateTask = async (req, res) => {
  try {
    const taskId = req.params.id;

    const existingTask = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!existingTask) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      existingTask.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to update this task",
      });
    }

    const {
      title,
      description,
      status,
      priority,
      dueDate,
      order,
      assigneeId,
    } = req.body;

    if (title !== undefined && !title.trim()) {
      return res.status(400).json({
        message: "Task title cannot be empty",
      });
    }

    if (
      status !== undefined &&
      !VALID_STATUSES.includes(status)
    ) {
      return res.status(400).json({
        message: "Invalid task status",
      });
    }

    if (
      priority !== undefined &&
      !VALID_PRIORITIES.includes(priority)
    ) {
      return res.status(400).json({
        message: "Invalid task priority",
      });
    }

    if (dueDate !== undefined) {
      const parsedDate = parseDueDate(dueDate);

      if (parsedDate === undefined) {
        return res.status(400).json({
          message: "Invalid due date",
        });
      }
    }

    if (assigneeId) {
      const assigneeIsMember = await isWorkspaceMember(
        assigneeId,
        existingTask.workspaceId
      );

      if (!assigneeIsMember) {
        return res.status(400).json({
          message: "Assignee is not a member of this workspace",
        });
      }
    }

    const newStatus = status ?? existingTask.status;

    // Determine whether the task is being moved or reordered.
    const positionChanged =
      status !== undefined ||
      order !== undefined;

    const updatedTask = await prisma.$transaction(
      async (tx) => {
        const updateData = {};

        if (title !== undefined) {
          updateData.title = title.trim();
        }

        if (description !== undefined) {
          updateData.description = description;
        }

        if (priority !== undefined) {
          updateData.priority = priority;
        }

        if (dueDate !== undefined) {
          updateData.dueDate = parseDueDate(dueDate);
        }

        if (assigneeId !== undefined) {
          updateData.assigneeId = assigneeId || null;
        }

        if (!positionChanged) {
          return tx.task.update({
            where: { id: taskId },
            data: updateData,
            include: TASK_INCLUDE,
          });
        }

        const sourceStatus = existingTask.status;

        // Tasks in the source column, excluding the moving task.
        const sourceTasks = await tx.task.findMany({
          where: {
            workspaceId: existingTask.workspaceId,
            status: sourceStatus,
            id: { not: taskId },
          },
          orderBy: { order: "asc" },
        });

        // Tasks already in the target column.
        const targetTasks =
          newStatus === sourceStatus
            ? sourceTasks
            : await tx.task.findMany({
                where: {
                  workspaceId: existingTask.workspaceId,
                  status: newStatus,
                },
                orderBy: { order: "asc" },
              });

        // Build the final order.
        const targetList = [...targetTasks];

        const requestedOrder =
          Number.isInteger(order) && order >= 0
            ? order
            : newStatus === sourceStatus
              ? existingTask.order
              : targetList.length;

        const safeOrder = Math.min(
          requestedOrder,
          targetList.length
        );

        targetList.splice(safeOrder, 0, {
          ...existingTask,
          ...updateData,
          status: newStatus,
        });

        // Move the task to a temporary negative position.
        // This prevents unique position conflicts.
        await tx.task.update({
          where: { id: taskId },
          data: {
            ...updateData,
            status: newStatus,
            order: -1,
          },
        });

        // Temporarily move all target tasks to negative positions.
        // This is necessary when @@unique([workspaceId, status, order])
        // exists in the Prisma schema.
        for (let i = 0; i < targetTasks.length; i++) {
          await tx.task.update({
            where: { id: targetTasks[i].id },
            data: {
              order: -(i + 2),
            },
          });
        }

        // Reindex the source column after removing the moving task.
        if (sourceStatus !== newStatus) {
          for (let i = 0; i < sourceTasks.length; i++) {
            await tx.task.update({
              where: { id: sourceTasks[i].id },
              data: {
                order: i,
              },
            });
          }
        }

        // Apply the final target-column positions.
        for (let i = 0; i < targetList.length; i++) {
          await tx.task.update({
            where: { id: targetList[i].id },
            data: {
              order: i,
            },
          });
        }

        return tx.task.findUnique({
          where: { id: taskId },
          include: TASK_INCLUDE,
        });
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    emitToWorkspace(
      req,
      "task_updated",
      updatedTask,
      existingTask.workspaceId
    );

    return res.status(200).json({
      message: "Task updated successfully",
      task: updatedTask,
    });
  } catch (error) {
    console.error("Update task error:", error);

    if (error.code === "P2034" || error.code === "P2002") {
      return res.status(409).json({
        message: "Task position conflict. Please try again.",
      });
    }

    return res.status(500).json({
      message: "Failed to update task",
    });
  }
};

// --------------------------------------------------
// 5. DELETE TASK
// DELETE /api/tasks/:id
// --------------------------------------------------

const deleteTask = async (req, res) => {
  try {
    const taskId = req.params.id;

    const existingTask = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!existingTask) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      existingTask.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to delete this task",
      });
    }

    await prisma.$transaction(
      async (tx) => {
        await tx.task.delete({
          where: { id: taskId },
        });

        const remainingTasks = await tx.task.findMany({
          where: {
            workspaceId: existingTask.workspaceId,
            status: existingTask.status,
          },
          orderBy: {
            order: "asc",
          },
        });

        // First move positions to temporary negative values.
        for (let i = 0; i < remainingTasks.length; i++) {
          await tx.task.update({
            where: { id: remainingTasks[i].id },
            data: {
              order: -(i + 1),
            },
          });
        }

        // Then assign continuous positions.
        for (let i = 0; i < remainingTasks.length; i++) {
          await tx.task.update({
            where: { id: remainingTasks[i].id },
            data: {
              order: i,
            },
          });
        }
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      }
    );

    emitToWorkspace(
      req,
      "task_deleted",
      { id: taskId },
      existingTask.workspaceId
    );

    return res.status(200).json({
      message: "Task deleted successfully",
      id: taskId,
    });
  } catch (error) {
    console.error("Delete task error:", error);

    if (error.code === "P2034" || error.code === "P2002") {
      return res.status(409).json({
        message: "Task position conflict. Please try again.",
      });
    }

    return res.status(500).json({
      message: "Failed to delete task",
    });
  }
};

// --------------------------------------------------
// 6. CREATE SUBTASK
// POST /api/tasks/:id/subtasks
// --------------------------------------------------

const createSubtask = async (req, res) => {
  try {
    const taskId = req.params.id;
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Subtask title is required",
      });
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      task.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to access this task",
      });
    }

    const subtask = await prisma.subtask.create({
      data: {
        title: title.trim(),
        taskId,
      },
    });

    // Send the refreshed task to all workspace members.
    const refreshedTask = await getCompleteTask(taskId);

    emitToWorkspace(
      req,
      "task_updated",
      refreshedTask,
      task.workspaceId
    );

    return res.status(201).json({
      message: "Subtask created successfully",
      subtask,
    });
  } catch (error) {
    console.error("Create subtask error:", error);

    return res.status(500).json({
      message: "Failed to create subtask",
    });
  }
};

// --------------------------------------------------
// 7. UPDATE SUBTASK
// PUT /api/tasks/:taskId/subtasks/:subtaskId
// --------------------------------------------------

const updateSubtask = async (req, res) => {
  try {
    const { taskId, subtaskId } = req.params;
    const { title, isCompleted } = req.body;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      task.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to access this task",
      });
    }

    const existingSubtask = await prisma.subtask.findFirst({
      where: {
        id: subtaskId,
        taskId,
      },
    });

    if (!existingSubtask) {
      return res.status(404).json({
        message: "Subtask not found",
      });
    }

    if (title !== undefined && !title.trim()) {
      return res.status(400).json({
        message: "Subtask title cannot be empty",
      });
    }

    if (
      isCompleted !== undefined &&
      typeof isCompleted !== "boolean"
    ) {
      return res.status(400).json({
        message: "isCompleted must be a boolean",
      });
    }

    const updateData = {};

    if (title !== undefined) {
      updateData.title = title.trim();
    }

    if (isCompleted !== undefined) {
      updateData.isCompleted = isCompleted;
    }

    const subtask = await prisma.subtask.update({
      where: { id: subtaskId },
      data: updateData,
    });

    const refreshedTask = await getCompleteTask(taskId);

    emitToWorkspace(
      req,
      "task_updated",
      refreshedTask,
      task.workspaceId
    );

    return res.status(200).json({
      message: "Subtask updated successfully",
      subtask,
    });
  } catch (error) {
    console.error("Update subtask error:", error);

    return res.status(500).json({
      message: "Failed to update subtask",
    });
  }
};

// --------------------------------------------------
// 8. DELETE SUBTASK
// DELETE /api/tasks/:taskId/subtasks/:subtaskId
// --------------------------------------------------

const deleteSubtask = async (req, res) => {
  try {
    const { taskId, subtaskId } = req.params;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      task.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to access this task",
      });
    }

    const existingSubtask = await prisma.subtask.findFirst({
      where: {
        id: subtaskId,
        taskId,
      },
    });

    if (!existingSubtask) {
      return res.status(404).json({
        message: "Subtask not found",
      });
    }

    await prisma.subtask.delete({
      where: {
        id: subtaskId,
      },
    });

    const refreshedTask = await getCompleteTask(taskId);

    emitToWorkspace(
      req,
      "task_updated",
      refreshedTask,
      task.workspaceId
    );

    return res.status(200).json({
      message: "Subtask deleted successfully",
    });
  } catch (error) {
    console.error("Delete subtask error:", error);

    return res.status(500).json({
      message: "Failed to delete subtask",
    });
  }
};

// --------------------------------------------------
// 9. CREATE COMMENT
// POST /api/tasks/:id/comments
// --------------------------------------------------

const createComment = async (req, res) => {
  try {
    const taskId = req.params.id;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        message: "Comment content is required",
      });
    }

    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      task.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to comment on this task",
      });
    }

    const comment = await prisma.comment.create({
      data: {
        content: content.trim(),
        userId: req.user.id,
        taskId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
    });

    emitToWorkspace(
      req,
      "comment_created",
      {
        taskId,
        comment,
      },
      task.workspaceId
    );

    return res.status(201).json({
      message: "Comment added successfully",
      comment,
    });
  } catch (error) {
    console.error("Create comment error:", error);

    return res.status(500).json({
      message: "Failed to add comment",
    });
  }
};

// --------------------------------------------------
// 10. GET TASK COMMENTS
// GET /api/tasks/:id/comments
// --------------------------------------------------

const getTaskComments = async (req, res) => {
  try {
    const taskId = req.params.id;

    const task = await prisma.task.findUnique({
      where: { id: taskId },
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    const isMember = await isWorkspaceMember(
      req.user.id,
      task.workspaceId
    );

    if (!isMember) {
      return res.status(403).json({
        message: "You are not allowed to view these comments",
      });
    }

    const comments = await prisma.comment.findMany({
      where: {
        taskId,
      },
      include: {
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      orderBy: {
        createdAt: "asc",
      },
    });

    return res.status(200).json({
      count: comments.length,
      comments,
    });
  } catch (error) {
    console.error("Get comments error:", error);

    return res.status(500).json({
      message: "Failed to fetch comments",
    });
  }
};

// --------------------------------------------------
// EXPORT ALL CONTROLLERS
// --------------------------------------------------

module.exports = {
  createTask,
  getWorkspaceTasks,
  getTaskById,
  updateTask,
  deleteTask,
  createSubtask,
  updateSubtask,
  deleteSubtask,
  createComment,
  getTaskComments,
};
