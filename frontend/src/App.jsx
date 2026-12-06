function App() {
  return (
    <div className="min-h-screen bg-slate-100 p-8">
      <h1 className="text-3xl font-bold text-slate-800">
        Kanban Task Management
      </h1>

      <p className="mt-2 text-slate-500">
        Manage your team's workflow efficiently.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">

        {["Pending", "Processing", "Done"].map((status) => (
          <div
            key={status}
            className="min-h-80 rounded-xl bg-white p-5 shadow-sm"
          >
            <h2 className="text-xl font-semibold text-slate-700">
              {status}
            </h2>

            <p className="mt-3 text-sm text-slate-400">
              No tasks available
            </p>
          </div>
        ))}

      </div>
    </div>
  );
}

export default App;