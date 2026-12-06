
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { DragDropContext } from "@hello-pangea/dnd";

import {
  fetchWorkspaces,
  fetchTasks,
  updateTask,
  setSelectedWorkspace,
  setTasks,
} from "../features/tasks/taskSlice";

import KanbanColumn from "../components/KanbanColumn";
import TaskModal from "../components/TaskModal";
import WorkspaceModal from "../components/WorkspaceModal";

const STATUSES = ["Pending", "Processing", "Done"];

export default function Board() {
  const dispatch = useDispatch();

  const {
    tasks,
    workspaces,
    selectedWorkspaceId,
    workspacesLoading,
    tasksLoading,
    error,
  } = useSelector((state) => state.tasks);

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [moveError, setMoveError] = useState("");

  // Fetch workspaces when the board opens
  useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  // Fetch tasks whenever the selected workspace changes
  useEffect(() => {
    if (selectedWorkspaceId) {
      dispatch(fetchTasks(selectedWorkspaceId));
    } else {
      dispatch(setTasks([]));
    }
  }, [dispatch, selectedWorkspaceId]);

  // Workspace selection
  const handleWorkspaceChange = (event) => {
    dispatch(setSelectedWorkspace(event.target.value));
    setMoveError("");
  };

  // Group tasks by status
  const groupedTasks = (status) => {
    return tasks
      .filter((task) => task.status === status)
      .sort((a, b) => a.order - b.order);
  };

  // Drag and drop
  const handleDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const previousTasks = tasks.map((task) => ({ ...task }));
    const newTasks = tasks.map((task) => ({ ...task }));

    const sourceTasks = newTasks
      .filter((task) => task.status === source.droppableId)
      .sort((a, b) => a.order - b.order);

    const [movedTask] = sourceTasks.splice(source.index, 1);

    if (!movedTask) return;

    const destinationTasks =
      source.droppableId === destination.droppableId
        ? sourceTasks
        : newTasks
            .filter(
              (task) => task.status === destination.droppableId
            )
            .sort((a, b) => a.order - b.order);

    movedTask.status = destination.droppableId;

    destinationTasks.splice(destination.index, 0, movedTask);

    const affectedStatuses = [
      ...new Set([
        source.droppableId,
        destination.droppableId,
      ]),
    ];

    affectedStatuses.forEach((status) => {
      const columnTasks =
        status === destination.droppableId
          ? destinationTasks
          : sourceTasks;

      columnTasks.forEach((task, index) => {
        const existingTask = newTasks.find(
          (item) => item.id === task.id
        );

        if (existingTask) {
          existingTask.status = status;
          existingTask.order = index;
        }
      });
    });

    // Optimistic update
    dispatch(setTasks(newTasks));
    setMoveError("");

    try {
      await dispatch(
        updateTask({
          id: draggableId,
          updates: {
            status: destination.droppableId,
            order: destination.index,
          },
        })
      ).unwrap();

      // Reload canonical positions from backend
      await dispatch(
        fetchTasks(selectedWorkspaceId)
      ).unwrap();
    } catch (err) {
      dispatch(setTasks(previousTasks));

      setMoveError(
        typeof err === "string"
          ? err
          : err?.message || "Unable to move task. Board restored."
      );
    }
  };

  // Render board
  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">

      {/* BOARD HEADER */}
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">
            Kanban Board
          </h1>

          <p className="mt-1 text-slate-500">
            Manage your team's workflow
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">

          {/* WORKSPACE SELECTOR */}
          <select
            value={selectedWorkspaceId || ""}
            onChange={handleWorkspaceChange}
            disabled={workspacesLoading || workspaces.length === 0}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-100"
          >
            <option value="">
              {workspacesLoading
                ? "Loading workspaces..."
                : workspaces.length === 0
                ? "No workspace available"
                : "Select workspace"}
            </option>

            {workspaces.map((workspace) => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>

          {/* CREATE WORKSPACE */}
          <button
            onClick={() => setShowWorkspaceModal(true)}
            className="rounded-lg bg-green-600 px-4 py-2 font-semibold text-white transition hover:bg-green-700"
          >
            + Create Workspace
          </button>

          {/* ADD TASK */}
          <button
            onClick={() => setShowTaskModal(true)}
            disabled={!selectedWorkspaceId}
            className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Add Task
          </button>
        </div>
      </div>

      {/* WORKSPACE LOADING */}
      {workspacesLoading && (
        <div className="mb-5 rounded-lg bg-white p-5 text-center text-slate-500 shadow">
          Loading workspaces...
        </div>
      )}

      {/* WORKSPACE ERROR */}
      {!workspacesLoading && error && workspaces.length === 0 && (
        <div className="mb-5 rounded-lg bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {/* NO WORKSPACE */}
      {!workspacesLoading && workspaces.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">
          <div className="mb-3 text-5xl">📁</div>

          <h2 className="text-xl font-bold text-slate-800">
            No workspace found
          </h2>

          <p className="mx-auto mt-2 max-w-md text-slate-500">
            Create your first workspace to start managing tasks
            with your team.
          </p>

          <button
            onClick={() => setShowWorkspaceModal(true)}
            className="mt-5 rounded-lg bg-green-600 px-5 py-2 font-semibold text-white hover:bg-green-700"
          >
            + Create Your First Workspace
          </button>
        </div>
      )}

      {/* SELECTED WORKSPACE */}
      {selectedWorkspaceId && (
        <>
          {moveError && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {moveError}
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {tasksLoading ? (
            <div className="rounded-lg bg-white p-6 text-center text-slate-500 shadow">
              Loading tasks...
            </div>
          ) : (
            <DragDropContext onDragEnd={handleDragEnd}>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {STATUSES.map((status) => (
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
        </>
      )}

      {/* TASK CREATION MODAL */}
      {showTaskModal && selectedWorkspaceId && (
        <TaskModal
          onClose={() => setShowTaskModal(false)}
        />
      )}

      {/* WORKSPACE CREATION MODAL */}
      {showWorkspaceModal && (
        <WorkspaceModal
          onClose={() => setShowWorkspaceModal(false)}
        />
      )}
    </div>
  );
}
