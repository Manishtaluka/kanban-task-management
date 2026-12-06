
const jwt = require("jsonwebtoken");
const prisma = require("../config/db");

function registerSocketHandlers(io) {

  // Authenticate socket connections using JWT.
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error("Authentication required"));
      }

      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET
      );

      socket.userId = decoded.id;

      next();

    } catch (error) {
      next(new Error("Invalid or expired token"));
    }
  });

  io.on("connection", (socket) => {

    console.log("User connected:", socket.userId);

    // Join workspace after verifying membership.
    socket.on("join_workspace", async (workspaceId, callback) => {
      try {
        if (
          typeof workspaceId !== "string" ||
          !workspaceId.trim()
        ) {
          return callback?.({
            success: false,
            message: "Invalid workspace ID",
          });
        }

        const membership = await prisma.workspaceMember.findUnique({
          where: {
            userId_workspaceId: {
              userId: socket.userId,
              workspaceId: workspaceId,
            },
          },
        });

        if (!membership) {
          return callback?.({
            success: false,
            message: "You are not a member of this workspace",
          });
        }

        // Leave previously joined workspace rooms.
        for (const room of socket.rooms) {
          if (room.startsWith("workspace_")) {
            socket.leave(room);
          }
        }

        // Join the authorized workspace room.
        socket.join(`workspace_${workspaceId}`);

        callback?.({
          success: true,
          message: "Joined workspace successfully",
        });

      } catch (error) {
        console.error("Workspace join error:", error);

        callback?.({
          success: false,
          message: "Unable to join workspace",
        });
      }
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.userId);
    });

  });
}

module.exports = registerSocketHandlers;
