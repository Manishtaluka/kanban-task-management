import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { DragDropContext } from "@hello-pangea/dnd";

import {
  fetchWorkspaces,
  fetchTasks,
  updateTask,
  setSelectedWorkspace,
  setTasks
} from "../features/tasks/taskSlice";

import KanbanColumn from "../components/KanbanColumn";
import TaskModal from "../components/TaskModal";

const STATUSES = ["Pending", "Processing", "Done"];

export default function Board() {
  const dispatch = useDispatch();

  const {
    tasks,
    workspaces,
    selectedWorkspaceId,
    loading
  } = useSelector(state => state.tasks);

  const [showModal, setShowModal] = useState(false);
  const [moveError, setMoveError] = useState("");

  // Fetch workspaces when the board loads
  useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  // Fetch tasks whenever selected workspace changes
  useEffect(() => {
    if (selectedWorkspaceId) {
      dispatch(fetchTasks(selectedWorkspaceId));
    }
  }, [dispatch, selectedWorkspaceId]);

  // Group tasks by status and order
  const groupedTasks = status =>
    tasks
      .filter(task => task.status === status)
      .sort((a, b) => a.order - b.order);

  // Handle drag and drop
  const handleDragEnd = async result => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const previousTasks = tasks.map(task => ({ ...task }));

    const newTasks = tasks.map(task => ({ ...task }));

    const sourceTasks = newTasks
      .filter(task => task.status === source.droppableId)
      .sort((a, b) => a.order - b.order);

    const [movedTask] = sourceTasks.splice(source.index, 1);

    if (!movedTask) return;

    const destinationTasks =
      source.droppableId === destination.droppableId
        ? sourceTasks
        : newTasks
            .filter(task => task.status === destination.droppableId)
            .sort((a, b) => a.order - b.order);

    movedTask.status = destination.droppableId;

    destinationTasks.splice(destination.index, 0, movedTask);

    // Update order in affected columns
    const affectedStatuses = [
      ...new Set([
        source.droppableId,
        destination.droppableId
      ])
    ];

    affectedStatuses.forEach(status => {
      const columnTasks =
        status === destination.droppableId
          ? destinationTasks
          : sourceTasks;

      columnTasks.forEach((task, index) => {
        const existingTask = newTasks.find(
          item => item.id === task.id
        );

        if (existingTask) {
          existingTask.status = status;
          existingTask.order = index;
        }
      });
    });

    // Update UI immediately
    dispatch(setTasks(newTasks));
    setMoveError("");

    try {
      // Save the moved task on the backend
      await dispatch(
        updateTask({
          id: draggableId,
          updates: {
            status: destination.droppableId,
            order: destination.index
          }
        })
      ).unwrap();

      // Fetch updated task positions from backend
      await dispatch(fetchTasks(selectedWorkspaceId)).unwrap();

    } catch (error) {
      // Restore previous board if request fails
      dispatch(setTasks(previousTasks));

      setMoveError(
        typeof error === "string"
          ? error
          : "Unable to move task. Board restored."
      );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">

      {/* Header */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">

        <div>
          <h1 className="text-3xl font-bold text-slate-800">
            Kanban Board
          </h1>

          <p className="mt-1 text-slate-500">
            Manage your team's workflow
          </p>
        </div>

        <div className="flex flex-wrap gap-3">

          {/* Workspace selector */}
          <select
            value={selectedWorkspaceId || ""}
            onChange={event =>
              dispatch(setSelectedWorkspace(event.target.value))
            }
            className="rounded-lg border bg-white px-3 py-2"
          >
            {workspaces.map(workspace => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>

          {/* Add Task */}
          <button
            onClick={() => setShowModal(true)}
            disabled={!selectedWorkspaceId}
            className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            + Add Task
          </button>

        </div>
      </div>

      {/* Drag and drop error */}
      {moveError && (
        <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {moveError}
        </p>
      )}

      {/* Board */}
      {loading ? (
        <p className="text-slate-500">
          Loading tasks...
        </p>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">

            {STATUSES.map(status => (
              <KanbanColumn
                key={status}
                title={status}
                tasks={groupedTasks(status)}
                color={
                  status === "Pending"
                    ? "bg-yellow-400"
                    : status === "Processing"
                    ? "bg-blue-500"
                    : "bg-green-500"
                }
              />
            ))}

          </div>

        </DragDropContext>
      )}

      {/* Task Modal */}
      {showModal && (
        <TaskModal
          onClose={() => setShowModal(false)}
        />
      )}

    </div>
  );
}