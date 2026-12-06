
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

    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.user.id,
          workspaceId
        }
      }
    });

    if (!membership) {
      return res.status(403).json({
        message: "You do not have access to this workspace"
      });
    }

    req.workspaceId = workspaceId;
    req.workspaceRole = membership.role;

    next();

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Workspace authorization failed"
    });
  }
};

module.exports = checkWorkspaceAccess;
