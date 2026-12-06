
const express = require("express");
const cors = require("cors");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");

require("dotenv").config();

const prisma = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
const taskRoutes = require("./routes/taskRoutes");

const app = express();
const server = http.createServer(app);

// CORS
app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());

// SOCKET.IO
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
});

// Make Socket.io available in controllers
app.set("io", io);

// Socket JWT authentication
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

    socket.user = {
      id: decoded.id
    };

    next();

  } catch (error) {
    next(new Error("Invalid socket token"));
  }
});

// Socket connections
io.on("connection", (socket) => {
  console.log("Authenticated client:", socket.id);

  socket.on("join_workspace", async (workspaceId, callback) => {
    try {
      const membership = await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId: socket.user.id,
            workspaceId
          }
        }
      });

      if (!membership) {
        if (typeof callback === "function") {
          callback({
            success: false,
            message: "Workspace access denied"
          });
        }
        return;
      }

      socket.join(`workspace_${workspaceId}`);

      if (typeof callback === "function") {
        callback({
          success: true,
          message: "Joined workspace"
        });
      }

    } catch (error) {
      console.error(error);
    }
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// REST API ROUTES
app.use("/api/auth", authRoutes);

app.use("/api/workspaces", workspaceRoutes);

app.use("/api/tasks", taskRoutes);

// HEALTH CHECK
app.get("/", (req, res) => {
  res.json({
    message: "Kanban Task Management API is running!"
  });
});

app.get("/api/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      status: "OK",
      database: "Connected"
    });

  } catch (error) {
    res.status(500).json({
      status: "ERROR",
      database: "Disconnected"
    });
  }
});

// START SERVER
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
