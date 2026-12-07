
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  fetchWorkspaces,
  fetchTasks,
  setSelectedWorkspace
} from "../features/tasks/taskSlice";

function Dashboard() {
  const dispatch = useDispatch();

  const {
    workspaces,
    tasks,
    selectedWorkspaceId,
    loading,
    error
  } = useSelector((state) => state.tasks);

  // Fetch workspaces when Dashboard loads
  useEffect(() => {
    dispatch(fetchWorkspaces());
  }, [dispatch]);

  // Fetch tasks whenever selected workspace changes
  useEffect(() => {
    if (selectedWorkspaceId) {
      dispatch(fetchTasks(selectedWorkspaceId));
    }
  }, [dispatch, selectedWorkspaceId]);

  // Calculate task statistics
  const totalTasks = tasks.length;

  const completedTasks = tasks.filter(
    (task) => task.status === "Done"
  ).length;

  const pendingTasks = tasks.filter(
    (task) => task.status === "Pending"
  ).length;

  const processingTasks = tasks.filter(
    (task) => task.status === "Processing"
  ).length;

  const completionPercentage =
    totalTasks === 0
      ? 0
      : Math.round((completedTasks / totalTasks) * 100);

  return (
    <div className="min-h-screen bg-gray-100 p-6">

      <h1 className="mb-6 text-3xl font-bold text-gray-800">
        Dashboard
      </h1>

      {/* Workspace Selection */}
      <div className="mb-6">
        <label className="mb-2 block font-semibold text-gray-700">
          Select Workspace
        </label>

        <select
          value={selectedWorkspaceId || ""}
          onChange={(e) => {
            dispatch(setSelectedWorkspace(e.target.value));
          }}
          className="w-full rounded-lg border border-gray-300 bg-white p-3 md:w-80"
        >
          {workspaces.map((workspace) => (
            <option key={workspace.id} value={workspace.id}>
              {workspace.name}
            </option>
          ))}
        </select>
      </div>

      {loading && (
        <p className="mb-4 text-gray-600">Loading...</p>
      )}

      {error && (
        <p className="mb-4 text-red-600">{error}</p>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-4">

        <div className="rounded-lg bg-pink-100 p-5 shadow">
          <h2 className="text-gray-500">Total Tasks</h2>
          <p className="mt-2 text-3xl font-bold">{totalTasks}</p>
        </div>

        <div className="rounded-lg bg-yellow-100 p-5 shadow">
          <h2 className="text-gray-500">Pending</h2>
          <p className="mt-2 text-3xl font-bold text-yellow-600">
            {pendingTasks}
          </p>
        </div>

        <div className="rounded-lg bg-blue-100 p-5 shadow">
          <h2 className="text-gray-500">Processing</h2>
          <p className="mt-2 text-3xl font-bold text-blue-600">
            {processingTasks}
          </p>
        </div>

        <div className="rounded-lg bg-green-100 p-5 shadow">
          <h2 className="text-gray-500">Completed</h2>
          <p className="mt-2 text-3xl font-bold text-green-600">
            {completedTasks}
          </p>
        </div>

      </div>

      {/* Completion Progress */}
      <div className="mt-8 rounded-lg bg-white p-6 shadow">

        <h2 className="mb-4 text-xl font-semibold">
          Overall Progress
        </h2>

        <div className="h-4 w-full rounded-full bg-gray-200">
          <div
            className="h-4 rounded-full bg-green-500 transition-all"
            style={{ width: `${completionPercentage}%` }}
          />
        </div>

        <p className="mt-3 text-gray-600">
          {completionPercentage}% completed
        </p>

      </div>

      {/* Navigate to Board */}
      <div className="mt-8">
        <a
          href="/board"
          className="inline-block rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white hover:bg-blue-700"
        >
          Open Kanban Board
        </a>
      </div>

    </div>
  );
}

export default Dashboard;
