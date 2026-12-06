
const prisma = require("../config/db");

// Valid task statuses
const VALID_STATUSES = ["Pending", "Processing", "Done"];

// Valid task priorities
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

// Reusable task relations
const taskInclude = {
  assignee: true,
  subtasks: true,
  comments: {
    include: {
      user: true
    }
  }
};

// Socket.io helper
const emitWorkspaceEvent = (req, event, data) => {
  const io = req.app.get("io");

  if (io && req.workspaceId) {
    io.to(`workspace_${req.workspaceId}`).emit(event, data);
  }
};

// =====================================================
// CREATE TASK
// POST /api/tasks
// =====================================================

const createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      dueDate,
      assigneeId
    } = req.body;

    const workspaceId = req.workspaceId;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Task title is required"
      });
    }

    const taskPriority = priority || "MEDIUM";

    if (!VALID_PRIORITIES.includes(taskPriority)) {
      return res.status(400).json({
        message: "Invalid task priority"
      });
    }

    // Check whether assignee belongs to workspace
    if (assigneeId) {
      const member = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: assigneeId,
            workspaceId
          }
        }
      });

      if (!member) {
        return res.status(400).json({
          message: "Assignee is not a workspace member"
        });
      }
    }

    // Find the next position in Pending column
    const lastTask = await prisma.task.findFirst({
      where: {
        workspaceId,
        status: "Pending"
      },
      orderBy: {
        order: "desc"
      }
    });

    const nextOrder = lastTask ? lastTask.order + 1 : 0;

    const task = await prisma.task.create({
      data: {
        title: title.trim(),
        description,
        workspaceId,
        status: "Pending",
        priority: taskPriority,
        dueDate: dueDate ? new Date(dueDate) : null,
        order: nextOrder,
        assigneeId: assigneeId || null
      },
      include: taskInclude
    });

    // REAL-TIME EVENT
    emitWorkspaceEvent(req, "task_created", task);

    return res.status(201).json({
      message: "Task created successfully",
      task
    });

  } catch (error) {
    console.error("Create task error:", error);

    return res.status(500).json({
      message: "Failed to create task"
    });
  }
};


// =====================================================
// GET ALL TASKS OF A WORKSPACE
// GET /api/workspaces/:id/tasks
// =====================================================

const getWorkspaceTasks = async (req, res) => {
  try {
    const workspaceId = req.workspaceId;

    const tasks = await prisma.task.findMany({
      where: {
        workspaceId
      },
      include: taskInclude,
      orderBy: [
        {
          status: "asc"
        },
        {
          order: "asc"
        }
      ]
    });

    return res.status(200).json({
      tasks
    });

  } catch (error) {
    console.error("Get workspace tasks error:", error);

    return res.status(500).json({
      message: "Failed to fetch tasks"
    });
  }
};


// =====================================================
// GET SINGLE TASK
// GET /api/tasks/:id
// =====================================================

const getTaskById = async (req, res) => {
  try {
    const task = await prisma.task.findUnique({
      where: {
        id: req.task.id
      },
      include: taskInclude
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    return res.status(200).json({
      task
    });

  } catch (error) {
    console.error("Get task error:", error);

    return res.status(500).json({
      message: "Failed to fetch task"
    });
  }
};


// =====================================================
// UPDATE TASK / MOVE TASK
// PUT /api/tasks/:id
// =====================================================

const updateTask = async (req, res) => {
  try {
    const taskId = req.task.id;
    const workspaceId = req.workspaceId;

    const {
      title,
      description,
      status,
      priority,
      dueDate,
      assigneeId,
      order
    } = req.body;

    const existingTask = await prisma.task.findUnique({
      where: {
        id: taskId
      }
    });

    if (!existingTask) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    const newStatus = status || existingTask.status;

    if (!VALID_STATUSES.includes(newStatus)) {
      return res.status(400).json({
        message: "Invalid task status"
      });
    }

    if (
      priority !== undefined &&
      !VALID_PRIORITIES.includes(priority)
    ) {
      return res.status(400).json({
        message: "Invalid task priority"
      });
    }

    if (assigneeId) {
      const member = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: assigneeId,
            workspaceId
          }
        }
      });

      if (!member) {
        return res.status(400).json({
          message: "Assignee is not a workspace member"
        });
      }
    }

    const updatedTask = await prisma.$transaction(async (tx) => {

      // Get all tasks in the source column
      const sourceTasks = await tx.task.findMany({
        where: {
          workspaceId,
          status: existingTask.status
        },
        orderBy: {
          order: "asc"
        }
      });

      // Get destination column tasks
      const destinationTasks =
        newStatus === existingTask.status
          ? sourceTasks
          : await tx.task.findMany({
              where: {
                workspaceId,
                status: newStatus
              },
              orderBy: {
                order: "asc"
              }
            });

      // Remove moving task from source list
      const sourceRemaining = sourceTasks.filter(
        (task) => task.id !== taskId
      );

      // Determine requested destination position
      const requestedOrder =
        order !== undefined
          ? Number(order)
          : newStatus === existingTask.status
            ? existingTask.order
            : destinationTasks.length;

      const safeOrder = Math.max(
        0,
        Math.min(
          Number.isFinite(requestedOrder)
            ? requestedOrder
            : destinationTasks.length,
          newStatus === existingTask.status
            ? sourceRemaining.length
            : destinationTasks.length
        )
      );

      // Build the destination list
      const destinationRemaining =
        newStatus === existingTask.status
          ? sourceRemaining
          : destinationTasks;

      const finalDestination = [...destinationRemaining];

      finalDestination.splice(safeOrder, 0, {
        ...existingTask
      });

      // Temporarily assign unique negative positions.
      // This avoids conflicts with @@unique([workspaceId, status, order]).
      const affectedTasks = [
        ...new Map(
          [...sourceTasks, ...destinationTasks].map(
            (task) => [task.id, task]
          )
        ).values()
      ];

      for (let i = 0; i < affectedTasks.length; i++) {
        await tx.task.update({
          where: {
            id: affectedTasks[i].id
          },
          data: {
            order: -(i + 1)
          }
        });
      }

      // Reindex source column if task moved to another status
      if (newStatus !== existingTask.status) {
        for (let i = 0; i < sourceRemaining.length; i++) {
          await tx.task.update({
            where: {
              id: sourceRemaining[i].id
            },
            data: {
              order: i
            }
          });
        }
      }

      // Update destination column and moving task
      for (let i = 0; i < finalDestination.length; i++) {
        const item = finalDestination[i];

        const data = {
          status: newStatus,
          order: i
        };

        if (item.id === taskId) {
          if (title !== undefined) {
            data.title = title.trim();
          }

          if (description !== undefined) {
            data.description = description;
          }

          if (priority !== undefined) {
            data.priority = priority;
          }

          if (dueDate !== undefined) {
            data.dueDate = dueDate ? new Date(dueDate) : null;
          }

          if (assigneeId !== undefined) {
            data.assigneeId = assigneeId || null;
          }
        }

        await tx.task.update({
          where: {
            id: item.id
          },
          data
        });
      }

      return tx.task.findUnique({
        where: {
          id: taskId
        },
        include: taskInclude
      });
    });

    // REAL-TIME EVENT
    emitWorkspaceEvent(req, "task_updated", updatedTask);

    return res.status(200).json({
      message: "Task updated successfully",
      task: updatedTask
    });

  } catch (error) {
    console.error("Update task error:", error);

    if (error.code === "P2002" || error.code === "P2034") {
      return res.status(409).json({
        message: "Task position conflict. Please try again."
      });
    }

    return res.status(500).json({
      message: "Failed to update task"
    });
  }
};


// =====================================================
// DELETE TASK
// DELETE /api/tasks/:id
// =====================================================

const deleteTask = async (req, res) => {
  try {
    const task = req.task;

    await prisma.$transaction(async (tx) => {

      await tx.task.delete({
        where: {
          id: task.id
        }
      });

      const remainingTasks = await tx.task.findMany({
        where: {
          workspaceId: req.workspaceId,
          status: task.status
        },
        orderBy: {
          order: "asc"
        }
      });

      // Temporarily assign negative positions
      for (let i = 0; i < remainingTasks.length; i++) {
        await tx.task.update({
          where: {
            id: remainingTasks[i].id
          },
          data: {
            order: -(i + 1)
          }
        });
      }

      // Reassign final positions
      for (let i = 0; i < remainingTasks.length; i++) {
        await tx.task.update({
          where: {
            id: remainingTasks[i].id
          },
          data: {
            order: i
          }
        });
      }
    });

    // REAL-TIME EVENT
    emitWorkspaceEvent(req, "task_deleted", task.id);

    return res.status(200).json({
      message: "Task deleted successfully"
    });

  } catch (error) {
    console.error("Delete task error:", error);

    return res.status(500).json({
      message: "Failed to delete task"
    });
  }
};


// =====================================================
// CREATE SUBTASK
// POST /api/tasks/:id/subtasks
// =====================================================

const createSubtask = async (req, res) => {
  try {
    const { title } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({
        message: "Subtask title is required"
      });
    }

    const subtask = await prisma.subtask.create({
      data: {
        title: title.trim(),
        taskId: req.task.id
      }
    });

    return res.status(201).json({
      message: "Subtask created successfully",
      subtask
    });

  } catch (error) {
    console.error("Create subtask error:", error);

    return res.status(500).json({
      message: "Failed to create subtask"
    });
  }
};


// =====================================================
// UPDATE SUBTASK
// PUT /api/tasks/:taskId/subtasks/:subtaskId
// =====================================================

const updateSubtask = async (req, res) => {
  try {
    const { subtaskId } = req.params;
    const { title, completed } = req.body;

    const existingSubtask = await prisma.subtask.findFirst({
      where: {
        id: subtaskId,
        taskId: req.task.id
      }
    });

    if (!existingSubtask) {
      return res.status(404).json({
        message: "Subtask not found"
      });
    }

    const data = {};

    if (title !== undefined) {
      if (!title.trim()) {
        return res.status(400).json({
          message: "Subtask title cannot be empty"
        });
      }

      data.title = title.trim();
    }

    if (completed !== undefined) {
      data.completed = completed;
    }

    const subtask = await prisma.subtask.update({
      where: {
        id: subtaskId
      },
      data
    });

    return res.status(200).json({
      message: "Subtask updated successfully",
      subtask
    });

  } catch (error) {
    console.error("Update subtask error:", error);

    return res.status(500).json({
      message: "Failed to update subtask"
    });
  }
};


// =====================================================
// DELETE SUBTASK
// DELETE /api/tasks/:taskId/subtasks/:subtaskId
// =====================================================

const deleteSubtask = async (req, res) => {
  try {
    const { subtaskId } = req.params;

    const existingSubtask = await prisma.subtask.findFirst({
      where: {
        id: subtaskId,
        taskId: req.task.id
      }
    });

    if (!existingSubtask) {
      return res.status(404).json({
        message: "Subtask not found"
      });
    }

    await prisma.subtask.delete({
      where: {
        id: subtaskId
      }
    });

    return res.status(200).json({
      message: "Subtask deleted successfully"
    });

  } catch (error) {
    console.error("Delete subtask error:", error);

    return res.status(500).json({
      message: "Failed to delete subtask"
    });
  }
};


// =====================================================
// CREATE COMMENT
// POST /api/tasks/:id/comments
// =====================================================

const createComment = async (req, res) => {
  try {
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({
        message: "Comment cannot be empty"
      });
    }

    const comment = await prisma.comment.create({
      data: {
        content: content.trim(),
        taskId: req.task.id,
        userId: req.user.id
      },
      include: {
        user: true
      }
    });

    return res.status(201).json({
      message: "Comment added successfully",
      comment
    });

  } catch (error) {
    console.error("Create comment error:", error);

    return res.status(500).json({
      message: "Failed to add comment"
    });
  }
};


// =====================================================
// GET COMMENTS
// GET /api/tasks/:id/comments
// =====================================================

const getComments = async (req, res) => {
  try {
    const comments = await prisma.comment.findMany({
      where: {
        taskId: req.task.id
      },
      include: {
        user: true
      },
      orderBy: {
        createdAt: "asc"
      }
    });

    return res.status(200).json({
      comments
    });

  } catch (error) {
    console.error("Get comments error:", error);

    return res.status(500).json({
      message: "Failed to fetch comments"
    });
  }
};


// =====================================================
// EXPORT ALL CONTROLLERS
// =====================================================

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
  getComments
};
