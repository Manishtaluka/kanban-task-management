
const prisma = require("../config/db");

// CREATE WORKSPACE
exports.createWorkspace = async (req, res) => {
  try {
    const { name } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({
        message: "Workspace name is required"
      });
    }

    const workspace = await prisma.$transaction(async (tx) => {
      return tx.workspace.create({
        data: {
          name: name.trim(),
          ownerId: req.user.id,

          members: {
            create: {
              userId: req.user.id,
              role: "ADMIN"
            }
          }
        },
        include: {
          members: true
        }
      });
    });

    res.status(201).json({
      message: "Workspace created successfully",
      workspace
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Workspace creation failed"
    });
  }
};

// GET ALL USER WORKSPACES
exports.getWorkspaces = async (req, res) => {
  try {
    const workspaces = await prisma.workspace.findMany({
      where: {
        members: {
          some: {
            userId: req.user.id
          }
        }
      },
      include: {
        members: {
          select: {
            id: true,
            role: true,
            user: {
              select: {
                id: true,
                email: true
              }
            }
          }
        },
        _count: {
          select: {
            tasks: true
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      }
    });

    res.status(200).json(workspaces);

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to fetch workspaces"
    });
  }
};

// INVITE EXISTING USER
exports.inviteMember = async (req, res) => {
  try {
    const { email } = req.body;
    const { id: workspaceId } = req.params;

    if (!email || !email.trim()) {
      return res.status(400).json({
        message: "Member email is required"
      });
    }

    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId }
    });

    if (!workspace) {
      return res.status(404).json({
        message: "Workspace not found"
      });
    }

    const currentMember = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: req.user.id,
          workspaceId
        }
      }
    });

    if (!currentMember) {
      return res.status(403).json({
        message: "You are not a workspace member"
      });
    }

    if (currentMember.role !== "ADMIN") {
      return res.status(403).json({
        message: "Only workspace admins can invite members"
      });
    }

    const invitedUser = await prisma.user.findUnique({
      where: {
        email: email.trim().toLowerCase()
      }
    });

    if (!invitedUser) {
      return res.status(404).json({
        message: "User is not registered"
      });
    }

    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId: invitedUser.id,
          workspaceId
        }
      }
    });

    if (existingMember) {
      return res.status(409).json({
        message: "User is already a workspace member"
      });
    }

    const member = await prisma.workspaceMember.create({
      data: {
        userId: invitedUser.id,
        workspaceId,
        role: "MEMBER"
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

    res.status(201).json({
      message: "Member added successfully",
      member
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      message: "Unable to invite member"
    });
  }
};
