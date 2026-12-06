
import { useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";

import socket from "../services/socket";

import {
  addTaskFromSocket,
  updateTaskFromSocket,
  removeTaskFromSocket
} from "../features/tasks/taskSlice";

function SocketManager() {
  const dispatch = useDispatch();

  const token = useSelector((state) => state.auth.token);

  const workspaceId = useSelector(
    (state) => state.tasks.selectedWorkspaceId
  );

  useEffect(() => {
    if (!token || !workspaceId) {
      socket.disconnect();
      return;
    }

    // Connect to backend
    socket.auth = {
      token
    };

    socket.connect();

    // Join selected workspace after connection
    const joinWorkspace = () => {
      socket.emit("join_workspace", workspaceId, (response) => {
        if (!response?.success) {
          console.error(
            "Unable to join workspace:",
            response?.message
          );
        }
      });
    };

    // Listen for task creation
    const handleTaskCreated = (task) => {
      dispatch(addTaskFromSocket(task));
    };

    // Listen for task updates
    const handleTaskUpdated = (task) => {
      dispatch(updateTaskFromSocket(task));
    };

    // Listen for task deletion
    const handleTaskDeleted = (taskId) => {
      dispatch(removeTaskFromSocket(taskId));
    };

    socket.on("connect", joinWorkspace);

    socket.on("task_created", handleTaskCreated);

    socket.on("task_updated", handleTaskUpdated);

    socket.on("task_deleted", handleTaskDeleted);

    // Handle already-connected socket
    if (socket.connected) {
      joinWorkspace();
    }

    // Cleanup listeners and connection
    return () => {
      socket.emit("leave_workspace", workspaceId);

      socket.off("connect", joinWorkspace);
      socket.off("task_created", handleTaskCreated);
      socket.off("task_updated", handleTaskUpdated);
      socket.off("task_deleted", handleTaskDeleted);

      socket.disconnect();
    };

  }, [token, workspaceId, dispatch]);

  return null;
}

export default SocketManager;
