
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

const STATUSES = ["Pending", "Processing", "Done"];

export default function Board() {
  const dispatch = useDispatch();

  const {
    tasks,
    workspaces,
    selectedWorkspaceId,
    loading,
    error,
  } = useSelector((state) => state.tasks);

  const [showModal, setShowModal] = useState(false);
  const [moveError, setMoveError] = useState("");

  // ========================================
  // FETCH WORKSPACES WHEN BOARD LOADS
  // ========================================

  useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  // ========================================
  // FETCH TASKS WHEN WORKSPACE CHANGES
  // ========================================

  useEffect(() => {
    if (selectedWorkspaceId) {
      dispatch(fetchTasks(selectedWorkspaceId));
    } else {
      dispatch(setTasks([]));
    }
  }, [dispatch, selectedWorkspaceId]);

  // ========================================
  // HANDLE WORKSPACE SELECTION
  // ========================================

  const handleWorkspaceChange = (event) => {
    const workspaceId = event.target.value;

    dispatch(setSelectedWorkspace(workspaceId));
    setMoveError("");
  };

  // ========================================
  // GROUP TASKS BY STATUS
  // ========================================

  const groupedTasks = (status) => {
    return tasks
      .filter((task) => task.status === status)
      .sort((a, b) => a.order - b.order);
  };

  // ========================================
  // HANDLE DRAG AND DROP
  // ========================================

  const handleDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    // Dropped outside a column
    if (!destination) return;

    // No movement
    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    // Save previous state for rollback
    const previousTasks = tasks.map((task) => ({
      ...task,
    }));

    const newTasks = tasks.map((task) => ({
      ...task,
    }));

    // Get source column tasks
    const sourceTasks = newTasks
      .filter((task) => task.status === source.droppableId)
      .sort((a, b) => a.order - b.order);

    // Remove moved task from source column
    const [movedTask] = sourceTasks.splice(source.index, 1);

    if (!movedTask) return;

    // Get destination column tasks
    const destinationTasks =
      source.droppableId === destination.droppableId
        ? sourceTasks
        : newTasks
            .filter(
              (task) => task.status === destination.droppableId
            )
            .sort((a, b) => a.order - b.order);

    // Change task status
    movedTask.status = destination.droppableId;

    // Insert at destination position
    destinationTasks.splice(destination.index, 0, movedTask);

    // Update affected columns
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

    // Update UI immediately
    dispatch(setTasks(newTasks));
    setMoveError("");

    try {
      // Save moved task on backend
      await dispatch(
        updateTask({
          id: draggableId,
          updates: {
            status: destination.droppableId,
            order: destination.index,
          },
        })
      ).unwrap();

      // Fetch canonical task positions from backend
      await dispatch(
        fetchTasks(selectedWorkspaceId)
      ).unwrap();

    } catch (error) {
      // Restore previous board if backend request fails
      dispatch(setTasks(previousTasks));

      setMoveError(
        typeof error === "string"
          ? error
          : error?.message ||
              "Unable to move task. Board restored."
      );
    }
  };

  // ========================================
  // RENDER BOARD
  // ========================================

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
            disabled={workspaces.length === 0}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 outline-none focus:border-indigo-500 disabled:cursor-not-allowed disabled:bg-slate-100"
          >
            {workspaces.length === 0 ? (
              <option value="">
                No workspace available
              </option>
            ) : (
              <>
                <option value="">
                  Select workspace
                </option>

                {workspaces.map((workspace) => (
                  <option
                    key={workspace.id}
                    value={workspace.id}
                  >
                    {workspace.name}
                  </option>
                ))}
              </>
            )}
          </select>

          {/* ADD TASK BUTTON */}
          <button
            onClick={() => setShowModal(true)}
            disabled={!selectedWorkspaceId}
            className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            + Add Task
          </button>

        </div>
      </div>

      {/* WORKSPACE LOADING */}
      {loading && workspaces.length === 0 && (
        <div className="rounded-lg bg-white p-6 text-center text-slate-500 shadow">
          Loading workspaces...
        </div>
      )}

      {/* NO WORKSPACE FOUND */}
      {!loading && workspaces.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center shadow-sm">

          <div className="mb-3 text-5xl">
            📁
          </div>

          <h2 className="text-xl font-bold text-slate-800">
            No workspace found
          </h2>

          <p className="mx-auto mt-2 max-w-md text-slate-500">
            You need to create a workspace before adding tasks.
            Create your first workspace using the workspace API
            in Postman.
          </p>

          <p className="mt-4 rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
            POST http://localhost:5000/api/workspaces
          </p>

        </div>
      )}

      {/* WORKSPACE SELECTED */}
      {selectedWorkspaceId && (
        <>
          {/* TASK MOVEMENT ERROR */}
          {moveError && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {moveError}
            </div>
          )}

          {/* TASK FETCH ERROR */}
          {error && (
            <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* TASK LOADING */}
          {loading ? (
            <div className="rounded-lg bg-white p-6 text-center text-slate-500 shadow">
              Loading tasks...
            </div>
          ) : (
            /* KANBAN BOARD */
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
      {showModal && selectedWorkspaceId && (
        <TaskModal
          onClose={() => setShowModal(false)}
        />
      )}

    </div>
  );
}
