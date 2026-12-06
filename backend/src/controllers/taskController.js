
const prisma = require("../config/db");

const VALID_STATUSES = ["Pending", "Processing", "Done"];
const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

// Helper: broadcast workspace event
const broadcast = (req, event, data) => {
  req.app.get("io")
    .to(`workspace_${req.workspaceId}`)
    .emit(event, data);
};

// CREATE TASK
exports.createTask = async (req, res) => {
  try {
    const {
      title,
      description,
      priority,
      dueDate,
      assigneeId
    } = req.body;

    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({
        message: "Task title is required"
      });
    }

    if (
      priority !== undefined &&
      !VALID_PRIORITIES.includes(priority)
    ) {
      return res.status(400).json({
        message: "Invalid priority"
      });
    }

    let parsedDueDate = null;

    if (dueDate !== undefined && dueDate !== null) {
      parsedDueDate = new Date(dueDate);

      if (Number.isNaN(parsedDueDate.getTime())) {
        return res.status(400).json({
          message: "Invalid due date"
        });
      }
    }

    if (assigneeId) {
      const member = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: assigneeId,
            workspaceId: req.workspaceId
          }
        }
      });

      if (!member) {
        return res.status(400).json({
          message: "Assignee must belong to this workspace"
        });
      }
    }

    const task = await prisma.$transaction(async (tx) => {
      const lastTask = await tx.task.findFirst({
        where: {
          workspaceId: req.workspaceId,
          status: "Pending"
        },
        orderBy: {
          order: "desc"
        }
      });

      return tx.task.create({
        data: {
          title: title.trim(),
          description: description ?? null,
          priority: priority || "MEDIUM",
          dueDate: parsedDueDate,
          assigneeId: assigneeId || null,
          workspaceId: req.workspaceId,
          status: "Pending",
          order: lastTask ? lastTask.order + 1 : 0
        },
        include: {
          assignee: {
            select: {
              id: true,
              email: true
            }
          },
          subtasks: true,
          comments: true
        }
      });
    }, {
      isolationLevel: "Serializable"
    });

    broadcast(req, "task_created", task);

    return res.status(201).json({
      message: "Task created successfully",
      task
    });

  } catch (error) {
    console.error(error);

    if (error.code === "P2034" || error.code === "P2002") {
      return res.status(409).json({
        message: "Concurrent task creation detected. Retry."
      });
    }

    return res.status(500).json({
      message: "Task creation failed"
    });
  }
};


// GET ALL WORKSPACE TASKS
exports.getWorkspaceTasks = async (req, res) => {
  try {
    const tasks = await prisma.task.findMany({
      where: {
        workspaceId: req.workspaceId
      },
      include: {
        assignee: {
          select: {
            id: true,
            email: true
          }
        },
        subtasks: true,
        comments: {
          include: {
            user: {
              select: {
                id: true,
                email: true
              }
            }
          },
          orderBy: {
            createdAt: "asc"
          }
        }
      },
      orderBy: [
        { status: "asc" },
        { order: "asc" }
      ]
    });

    return res.status(200).json(tasks);

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Unable to fetch tasks"
    });
  }
};


// GET INDIVIDUAL TASK
exports.getTaskById = async (req, res) => {
  try {
    const task = await prisma.task.findFirst({
      where: {
        id: req.params.id,
        workspaceId: req.workspaceId
      },
      include: {
        assignee: {
          select: {
            id: true,
            email: true
          }
        },
        subtasks: true,
        comments: {
          include: {
            user: {
              select: {
                id: true,
                email: true
              }
            }
          },
          orderBy: {
            createdAt: "asc"
          }
        }
      }
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    return res.status(200).json(task);

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Unable to fetch task"
    });
  }
};


// UPDATE TASK AND POSITION
exports.updateTask = async (req, res) => {
  try {
    const {
      title,
      description,
      status,
      priority,
      dueDate,
      order,
      assigneeId
    } = req.body;

    const taskId = req.params.id;
    const workspaceId = req.workspaceId;

    if (
      title !== undefined &&
      (typeof title !== "string" || !title.trim())
    ) {
      return res.status(400).json({
        message: "Task title cannot be empty"
      });
    }

    if (
      status !== undefined &&
      !VALID_STATUSES.includes(status)
    ) {
      return res.status(400).json({
        message: "Invalid task status"
      });
    }

    if (
      priority !== undefined &&
      !VALID_PRIORITIES.includes(priority)
    ) {
      return res.status(400).json({
        message: "Invalid priority"
      });
    }

    if (
      order !== undefined &&
      (!Number.isInteger(order) || order < 0)
    ) {
      return res.status(400).json({
        message: "Invalid task order"
      });
    }

    let parsedDueDate;

    if (dueDate !== undefined) {
      if (dueDate === null) {
        parsedDueDate = null;
      } else {
        parsedDueDate = new Date(dueDate);

        if (Number.isNaN(parsedDueDate.getTime())) {
          return res.status(400).json({
            message: "Invalid due date"
          });
        }
      }
    }

    if (assigneeId !== undefined && assigneeId !== null) {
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
          message: "Assignee must belong to this workspace"
        });
      }
    }

    const updatedTask = await prisma.$transaction(async (tx) => {

      const current = await tx.task.findFirst({
        where: {
          id: taskId,
          workspaceId
        }
      });

      if (!current) {
        throw new Error("TASK_NOT_FOUND");
      }

      const targetStatus = status ?? current.status;

      const positionChanged =
        status !== undefined || order !== undefined;

      const updateFields = {
        ...(title !== undefined && { title: title.trim() }),
        ...(description !== undefined && { description }),
        ...(priority !== undefined && { priority }),
        ...(dueDate !== undefined && { dueDate: parsedDueDate }),
        ...(assigneeId !== undefined && { assigneeId })
      };

      // Ordinary task detail update
      if (!positionChanged) {
        return tx.task.update({
          where: { id: taskId },
          data: updateFields,
          include: {
            assignee: {
              select: {
                id: true,
                email: true
              }
            },
            subtasks: true
          }
        });
      }

      // Fetch both affected columns
      const columns = await tx.task.findMany({
        where: {
          workspaceId,
          status: {
            in: [current.status, targetStatus]
          }
        },
        orderBy: [
          { order: "asc" },
          { id: "asc" }
        ]
      });

      const source = columns.filter(
        task =>
          task.status === current.status &&
          task.id !== taskId
      );

      const target =
        current.status === targetStatus
          ? source
          : columns.filter(
              task => task.status === targetStatus
            );

      const newOrder = Math.min(
        order ?? target.length,
        target.length
      );

      const movedTask = {
        ...current,
        ...updateFields,
        status: targetStatus
      };

      target.splice(newOrder, 0, movedTask);

      // Make affected positions unique and temporary
      const affected = [
        ...new Map(
          [...source, ...target].map(
            task => [task.id, task]
          )
        ).values()
      ];

      for (let i = 0; i < affected.length; i++) {
        await tx.task.update({
          where: { id: affected[i].id },
          data: {
            order: -(i + 1)
          }
        });
      }

      // Rebuild source column
      for (let i = 0; i < source.length; i++) {
        await tx.task.update({
          where: { id: source[i].id },
          data: {
            order: i
          }
        });
      }

      // Rebuild target column
      for (let i = 0; i < target.length; i++) {
        const item = target[i];

        await tx.task.update({
          where: { id: item.id },
          data: {
            ...(item.id === taskId ? updateFields : {}),
            status: targetStatus,
            order: i
          }
        });
      }

      return tx.task.findUnique({
        where: { id: taskId },
        include: {
          assignee: {
            select: {
              id: true,
              email: true
            }
          },
          subtasks: true
        }
      });

    }, {
      isolationLevel: "Serializable"
    });

    broadcast(req, "task_updated", updatedTask);

    return res.status(200).json(updatedTask);

  } catch (error) {
    if (error.message === "TASK_NOT_FOUND") {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    if (error.code === "P2034" || error.code === "P2002") {
      return res.status(409).json({
        message: "Concurrent task modification. Reload and retry."
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Task update failed"
    });
  }
};


// DELETE TASK
exports.deleteTask = async (req, res) => {
  try {
    const taskId = req.params.id;
    const workspaceId = req.workspaceId;

    const deletedTask = await prisma.$transaction(async (tx) => {
      const task = await tx.task.findFirst({
        where: {
          id: taskId,
          workspaceId
        }
      });

      if (!task) {
        throw new Error("TASK_NOT_FOUND");
      }

      const remainingTasks = await tx.task.findMany({
        where: {
          workspaceId,
          status: task.status,
          id: { not: taskId }
        },
        orderBy: [
          { order: "asc" },
          { id: "asc" }
        ]
      });

      await tx.task.delete({
        where: { id: taskId }
      });

      // Temporary negative positions
      for (let i = 0; i < remainingTasks.length; i++) {
        await tx.task.update({
          where: { id: remainingTasks[i].id },
          data: { order: -(i + 1) }
        });
      }

      // Restore sequential positions
      for (let i = 0; i < remainingTasks.length; i++) {
        await tx.task.update({
          where: { id: remainingTasks[i].id },
          data: { order: i }
        });
      }

      return task;
    }, {
      isolationLevel: "Serializable"
    });

    broadcast(req, "task_deleted", {
      id: deletedTask.id
    });

    return res.status(200).json({
      message: "Task deleted successfully",
      id: deletedTask.id
    });

  } catch (error) {
    if (error.message === "TASK_NOT_FOUND") {
      return res.status(404).json({
        message: "Task not found"
      });
    }

    if (error.code === "P2034" || error.code === "P2002") {
      return res.status(409).json({
        message: "Concurrent task modification. Retry."
      });
    }

    console.error(error);

    return res.status(500).json({
      message: "Task deletion failed"
    });
  }
};


// CREATE SUBTASK
exports.createSubtask = async (req, res) => {
  try {
    const { title } = req.body;

    if (typeof title !== "string" || !title.trim()) {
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

    broadcast(req, "subtask_created", subtask);

    return res.status(201).json({
      message: "Subtask created successfully",
      subtask
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Subtask creation failed"
    });
  }
};


// UPDATE SUBTASK
exports.updateSubtask = async (req, res) => {
  try {
    const { title, isCompleted } = req.body;

    if (
      title !== undefined &&
      (typeof title !== "string" || !title.trim())
    ) {
      return res.status(400).json({
        message: "Invalid subtask title"
      });
    }

    if (
      isCompleted !== undefined &&
      typeof isCompleted !== "boolean"
    ) {
      return res.status(400).json({
        message: "isCompleted must be boolean"
      });
    }

    const existing = await prisma.subtask.findFirst({
      where: {
        id: req.params.subtaskId,
        taskId: req.task.id
      }
    });

    if (!existing) {
      return res.status(404).json({
        message: "Subtask not found"
      });
    }

    const subtask = await prisma.subtask.update({
      where: { id: existing.id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(isCompleted !== undefined && { isCompleted })
      }
    });

    broadcast(req, "subtask_updated", subtask);

    return res.status(200).json(subtask);

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Subtask update failed"
    });
  }
};


// DELETE SUBTASK
exports.deleteSubtask = async (req, res) => {
  try {
    const existing = await prisma.subtask.findFirst({
      where: {
        id: req.params.subtaskId,
        taskId: req.task.id
      }
    });

    if (!existing) {
      return res.status(404).json({
        message: "Subtask not found"
      });
    }

    await prisma.subtask.delete({
      where: { id: existing.id }
    });

    broadcast(req, "subtask_deleted", {
      id: existing.id,
      taskId: req.task.id
    });

    return res.status(200).json({
      message: "Subtask deleted successfully"
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Subtask deletion failed"
    });
  }
};


// CREATE COMMENT
exports.createComment = async (req, res) => {
  try {
    const { content } = req.body;

    if (typeof content !== "string" || !content.trim()) {
      return res.status(400).json({
        message: "Comment content is required"
      });
    }

    const comment = await prisma.comment.create({
      data: {
        content: content.trim(),
        userId: req.user.id,
        taskId: req.task.id
      },
      include: {
        user: {
          select: {
            id: true,
            email: true
          }
        }
      }
    });

    broadcast(req, "comment_created", comment);

    return res.status(201).json({
      message: "Comment added successfully",
      comment
    });

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Comment creation failed"
    });
  }
};


// GET COMMENTS
exports.getComments = async (req, res) => {
  try {
    const comments = await prisma.comment.findMany({
      where: {
        taskId: req.task.id
      },
      include: {
        user: {
          select: {
            id: true,
            email: true
          }
        }
      },
      orderBy: {
        createdAt: "asc"
      }
    });

    return res.status(200).json(comments);

  } catch (error) {
    console.error(error);

    return res.status(500).json({
      message: "Unable to fetch comments"
    });
  }
};
