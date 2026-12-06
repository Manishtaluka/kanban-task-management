
const prisma = require("../config/db");

const checkWorkspaceAccess = async (req, res, next) => {
  try {
    const workspaceId =
      req.params.workspaceId ||
      req.params.id ||
      req.body.workspaceId;

    if (!workspaceId) {
      return res.status(400).json({
        message: "Workspace ID is required"
      });
    }

    if (!req.user || !req.user.id) {
      return res.status(401).json({
        message: "Authentication required"
      });
    }

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.user.id,
          workspaceId: workspaceId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({
        message: "You are not a member of this workspace"
      });
    }

    req.workspaceId = workspaceId;
    req.workspaceRole = membership.role;

    next();
  } catch (error) {
    console.error("Workspace middleware error:", error);

    return res.status(500).json({
      message: "Workspace access check failed"
    });
  }
};

module.exports = checkWorkspaceAccess;
