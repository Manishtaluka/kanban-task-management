
import { useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";

import socket from "../services/socket";

import {
  addTaskFromSocket,
  updateTaskFromSocket,
  removeTaskFromSocket,
} from "../features/tasks/taskSlice";

function SocketManager() {
  const dispatch = useDispatch();

  const token = useSelector((state) => state.auth.token);

  const workspaceId = useSelector(
    (state) => state.tasks.selectedWorkspaceId
  );

  useEffect(() => {
    if (!token || !workspaceId) return;

    // Authenticate the socket connection.
    socket.auth = { token };

    const joinWorkspace = () => {
      socket.emit("join_workspace", workspaceId, (response) => {
        if (!response?.success) {
          console.error("Workspace join failed:", response?.message);
        } else {
          console.log("Joined workspace:", workspaceId);
        }
      });
    };

    const handleTaskCreated = (task) => {
      dispatch(addTaskFromSocket(task));
    };

    const handleTaskUpdated = (task) => {
      dispatch(updateTaskFromSocket(task));
    };

    const handleTaskDeleted = ({ id }) => {
      dispatch(removeTaskFromSocket(id));
    };

    socket.on("connect", joinWorkspace);

    socket.on("task_created", handleTaskCreated);
    socket.on("task_updated", handleTaskUpdated);
    socket.on("task_deleted", handleTaskDeleted);

    socket.connect();

    // Cleanup when workspace changes or user logs out.
    return () => {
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
