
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

  useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  useEffect(() => {
    if (selectedWorkspaceId) {
      dispatch(fetchTasks(selectedWorkspaceId));
    }
  }, [dispatch, selectedWorkspaceId]);

  const groupedTasks = (status) =>
    tasks
      .filter(task => task.status === status)
      .sort((a, b) => a.order - b.order);

  const handleDragEnd = async (result) => {
    const { destination, source, draggableId } = result;

    if (!destination) return;

    if (
      destination.droppableId === source.droppableId &&
      destination.index === source.index
    ) {
      return;
    }

    const previousTasks = tasks.map(task => ({ ...task }));

    const newTasks = [...tasks];

    const sourceTasks = newTasks
      .filter(t => t.status === source.droppableId)
      .sort((a, b) => a.order - b.order);

    const [movedTask] = sourceTasks.splice(source.index, 1);

    const destinationTasks =
      source.droppableId === destination.droppableId
        ? sourceTasks
        : newTasks
            .filter(t => t.status === destination.droppableId)
            .sort((a, b) => a.order - b.order);

    movedTask.status = destination.droppableId;

    destinationTasks.splice(destination.index, 0, movedTask);

    const affectedStatuses = [
      ...new Set([
        source.droppableId,
        destination.droppableId
      ])
    ];

    affectedStatuses.forEach(status => {
      const columnTasks = status === destination.droppableId
        ? destinationTasks
        : sourceTasks;

      columnTasks.forEach((task, index) => {
        const existing = newTasks.find(t => t.id === task.id);

        if (existing) {
          existing.status = status;
          existing.order = index;
        }
      });
    });

    dispatch(setTasks(newTasks));
    setMoveError("");

    try {
      await dispatch(updateTask({
        id: draggableId,
        updates: {
          status: destination.droppableId,
          order: destination.index
        }
      })).unwrap();

      // Reload canonical positions after server reordering.
      await dispatch(fetchTasks(selectedWorkspaceId)).unwrap();

    } catch (error) {
      dispatch(setTasks(previousTasks));
      setMoveError(error || "Unable to move task. Board restored.");
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 md:p-8">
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
          <select
            value={selectedWorkspaceId || ""}
            onChange={e =>
              dispatch(setSelectedWorkspace(e.target.value))
            }
            className="rounded-lg border bg-white px-3 py-2"
          >
            {workspaces.map(workspace => (
              <option key={workspace.id} value={workspace.id}>
                {workspace.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowModal(true)}
            disabled={!selectedWorkspaceId}
            className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            + Add Task
          </button>
        </div>
      </div>

      {moveError && (
        <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          {moveError}
        </p>
      )}

      {loading ? (
        <p className="text-slate-500">Loading tasks...</p>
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

      {showModal && (
        <TaskModal onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
