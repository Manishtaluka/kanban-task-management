const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const authRoutes = require("./routes/authRoutes");
const workspaceRoutes = require("./routes/workspaceRoutes");
require("dotenv").config();

const prisma = require("./config/db");

const app = express();
const server = http.createServer(app);

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json());

const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"]
  }
});
app.use("/api/auth", authRoutes);

app.use("/api/workspaces", workspaceRoutes);
app.get("/", (req, res) => {
  res.json({
    message: "Kanban Task Management API is running!"
  });
});

app.get("/api/health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.json({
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

// Basic Socket.io connection
io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  socket.on("join_workspace", (workspaceId) => {
    socket.join(`workspace_${workspaceId}`);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// Make io available to future route handlers
app.set("io", io);

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});