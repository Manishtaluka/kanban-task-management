
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { createTask } from "../features/tasks/taskSlice";

export default function TaskModal({ onClose }) {
  const dispatch = useDispatch();

  const workspaceId = useSelector(
    state => state.tasks.selectedWorkspaceId
  );

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [dueDate, setDueDate] = useState("");
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!workspaceId) {
      setError("Select a workspace first");
      return;
    }

    try {
      await dispatch(createTask({
        title,
        description,
        priority,
        dueDate: dueDate
          ? new Date(dueDate).toISOString()
          : null,
        workspaceId
      })).unwrap();

      onClose();

    } catch (err) {
      setError(err || "Unable to create task");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold">
            Create New Task
          </h2>

          <button
            type="button"
            onClick={onClose}
            className="text-xl text-slate-500"
          >
            ×
          </button>
        </div>

        <label className="mb-2 block font-medium">
          Task Title
        </label>

        <input
          required
          value={title}
          onChange={e => setTitle(e.target.value)}
          placeholder="Enter task title"
          className="mb-4 w-full rounded-lg border p-3"
        />

        <label className="mb-2 block font-medium">
          Description
        </label>

        <textarea
          value={description}
          onChange={e => setDescription(e.target.value)}
          placeholder="Describe the task"
          rows="4"
          className="mb-4 w-full rounded-lg border p-3"
        />

        <label className="mb-2 block font-medium">
          Priority
        </label>

        <select
          value={priority}
          onChange={e => setPriority(e.target.value)}
          className="mb-4 w-full rounded-lg border p-3"
        >
          <option value="LOW">Low</option>
          <option value="MEDIUM">Medium</option>
          <option value="HIGH">High</option>
        </select>

        <label className="mb-2 block font-medium">
          Due Date
        </label>

        <input
          type="date"
          value={dueDate}
          onChange={e => setDueDate(e.target.value)}
          className="mb-4 w-full rounded-lg border p-3"
        />

        {error && (
          <p className="mb-3 text-sm text-red-600">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="w-full rounded-lg bg-indigo-600 p-3 font-semibold text-white hover:bg-indigo-700"
        >
          Create Task
        </button>
      </form>
    </div>
  );
}
