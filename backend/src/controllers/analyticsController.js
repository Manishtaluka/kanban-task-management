
const prisma = require("../config/db");

// GET /api/workspaces/:id/analytics

const getWorkspaceAnalytics = async (req, res) => {
  try {
    const workspaceId = req.params.id;

    // Verify workspace membership.
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.user.id,
          workspaceId,
        },
      },
    });

    if (!membership) {
      return res.status(403).json({
        message: "You are not a member of this workspace",
      });
    }

    const tasks = await prisma.task.findMany({
      where: { workspaceId },
      select: {
        id: true,
        title: true,
        status: true,
        priority: true,
        dueDate: true,
        assigneeId: true,
        createdAt: true,
      },
    });

    const totalTasks = tasks.length;

    const completed = tasks.filter(
      (task) => task.status === "Done"
    ).length;

    const pending = tasks.filter(
      (task) => task.status === "Pending"
    ).length;

    const processing = tasks.filter(
      (task) => task.status === "Processing"
    ).length;

    const now = new Date();

    const overdue = tasks.filter(
      (task) =>
        task.dueDate &&
        new Date(task.dueDate) < now &&
        task.status !== "Done"
    ).length;

    const completionPercentage =
      totalTasks === 0
        ? 0
        : Math.round((completed / totalTasks) * 100);

    const statusDistribution = [
      { name: "Pending", value: pending },
      { name: "Processing", value: processing },
      { name: "Done", value: completed },
    ];

    const priorityDistribution = [
      {
        name: "High",
        value: tasks.filter((t) => t.priority === "HIGH").length,
      },
      {
        name: "Medium",
        value: tasks.filter((t) => t.priority === "MEDIUM").length,
      },
      {
        name: "Low",
        value: tasks.filter((t) => t.priority === "LOW").length,
      },
    ];

    const tasksByAssignee = Object.values(
      tasks.reduce((result, task) => {
        const key = task.assigneeId || "Unassigned";

        if (!result[key]) {
          result[key] = {
            assigneeId: key,
            total: 0,
            completed: 0,
          };
        }

        result[key].total++;

        if (task.status === "Done") {
          result[key].completed++;
        }

        return result;
      }, {})
    );

    return res.status(200).json({
      totalTasks,
      completed,
      pending,
      processing,
      overdue,
      completionPercentage,
      statusDistribution,
      priorityDistribution,
      tasksByAssignee,
    });
  } catch (error) {
    console.error("Analytics error:", error);

    return res.status(500).json({
      message: "Failed to fetch analytics",
    });
  }
};

module.exports = {
  getWorkspaceAnalytics,
};
