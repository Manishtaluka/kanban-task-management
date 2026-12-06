
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { createTask } from "../features/tasks/taskSlice";

function TaskModal({ onClose }) {
  const dispatch = useDispatch();

  const selectedWorkspaceId = useSelector(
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

    if (!title.trim()) {
      setError("Please enter a task title");
      return;
    }

    if (!selectedWorkspaceId) {
      setError("Please select a workspace first");
      return;
    }

    const taskData = {
      title: title.trim(),
      description,
      priority,
      workspaceId: selectedWorkspaceId,
      dueDate: dueDate
        ? new Date(dueDate).toISOString()
        : null
    };

    try {
      await dispatch(createTask(taskData)).unwrap();
      onClose();
    } catch (err) {
      setError(typeof err === "string" ? err : "Unable to create task");
      console.error("Task creation failed:", err);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <h2>Create Task</h2>

      <input
        type="text"
        placeholder="Task title"
        value={title}
        onChange={e => setTitle(e.target.value)}
        required
      />

      <textarea
        placeholder="Description"
        value={description}
        onChange={e => setDescription(e.target.value)}
      />

      <select
        value={priority}
        onChange={e => setPriority(e.target.value)}
      >
        <option value="LOW">Low</option>
        <option value="MEDIUM">Medium</option>
        <option value="HIGH">High</option>
      </select>

      <input
        type="date"
        value={dueDate}
        onChange={e => setDueDate(e.target.value)}
      />

      {error && <p className="text-red-500">{error}</p>}

      <button type="submit">
        Create Task
      </button>

      <button type="button" onClick={onClose}>
        Cancel
      </button>
    </form>
  );
}

export default TaskModal;
