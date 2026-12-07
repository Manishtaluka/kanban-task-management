
import { useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";

import {
  fetchAnalytics,
} from "../features/tasks/analyticsSlice";

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

const COLORS = ["#F59E0B", "#3B82F6", "#16A34A"];

function StatCard({ title, value, icon, color }) {
  return (
    <div className="bg-blue-100 rounded-xl shadow p-5">
      <div className="flex justify-between items-center">
        <p className="text-gray-500">{title}</p>
        <span className={`text-xl ${color}`}>{icon}</span>
      </div>

      <h2 className="text-3xl font-bold mt-3">{value ?? 0}</h2>
    </div>
  );
}

function Analytics() {
  const dispatch = useDispatch();

  const workspaceId = useSelector(
    (state) => state.tasks.selectedWorkspaceId
  );

  const { data, loading, error } = useSelector(
    (state) => state.analytics
  );

  useEffect(() => {
    if (workspaceId) {
      dispatch(fetchAnalytics(workspaceId));
    }
  }, [dispatch, workspaceId]);

  if (!workspaceId) {
    return <p className="p-6">Select a workspace first.</p>;
  }

  if (loading && !data) {
    return <p className="p-6">Loading analytics...</p>;
  }

  if (error && !data) {
    return <p className="p-6 text-red-500">{error}</p>;
  }

  if (!data) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">

        <div className="flex flex-wrap justify-between gap-3 mb-6">
          <div>
            <h1 className="text-3xl font-bold">
              Workspace Analytics
            </h1>
            <p className="text-gray-500 mt-1">
              Monitor our team's productivity
            </p>
          </div>

          <button
            onClick={() => dispatch(fetchAnalytics(workspaceId))}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg"
          >
            Refresh
          </button>
        </div>

        {/* Statistics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <StatCard
            title="Total Tasks"
            value={data.totalTasks}
            icon="📋"
            color="text-blue-500"
          />

          <StatCard
            title="Completed"
            value={data.completed}
            icon="✅"
            color="text-green-500"
          />

          <StatCard
            title="In Progress"
            value={data.processing}
            icon="⏳"
            color="text-blue-500"
          />

          <StatCard
            title="Overdue"
            value={data.overdue}
            icon="⚠️"
            color="text-red-500"
          />
        </div>

        {/* Completion progress */}
        <div className="bg-white p-6 rounded-xl shadow mb-8">
          <div className="flex justify-between mb-3">
            <h2 className="font-semibold">
              Overall Completion
            </h2>

            <span className="font-bold text-blue-600">
              {data.completionPercentage}%
            </span>
          </div>

          <div className="w-full bg-gray-200 h-4 rounded-full overflow-hidden">
            <div
              className="bg-green-500 h-4 rounded-full transition-all"
              style={{
                width: `${data.completionPercentage}%`,
              }}
            />
          </div>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          <div className="bg-pink-100 p-6 rounded-xl shadow">
            <h2 className="font-semibold text-lg mb-4">
              Tasks by Status
            </h2>

            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={100}
                    label
                  >
                    {data.statusDistribution.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={COLORS[index % COLORS.length]}
                      />
                    ))}
                  </Pie>

                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-yellow-100 p-6 rounded-xl shadow">
            <h2 className="font-semibold text-lg mb-4">
              Tasks by Priority
            </h2>

            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.priorityDistribution}>
                  <CartesianGrid strokeDasharray="3 3" />

                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />

                  <Tooltip />

                  <Bar
                    dataKey="value"
                    fill="#3B82F6"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

        </div>

        {error && (
          <p className="text-red-500 mt-4">{error}</p>
        )}
      </div>
    </div>
  );
}

export default Analytics;
