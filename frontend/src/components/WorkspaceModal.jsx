
import { useState } from "react";
import { useDispatch } from "react-redux";
import { createWorkspace } from "../features/tasks/taskSlice";

function WorkspaceModal({ onClose }) {
  const dispatch = useDispatch();

  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!name.trim()) {
      setError("Workspace name is required");
      return;
    }

    try {
      setLoading(true);
      setError("");

      await dispatch(
        createWorkspace({
          name: name.trim(),
        })
      ).unwrap();

      onClose();
    } catch (err) {
      setError(err || "Unable to create workspace");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white p-6 rounded-xl shadow-xl w-full max-w-md"
      >
        <h2 className="text-2xl font-bold mb-5">
          Create Workspace
        </h2>

        <label className="block font-medium mb-2">
          Workspace Name
        </label>

        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter workspace name"
          className="w-full border rounded-lg p-3 mb-4"
        />

        {error && (
          <p className="text-red-500 text-sm mb-3">
            {String(error)}
          </p>
        )}

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="border rounded-lg px-4 py-2"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="bg-blue-600 text-white rounded-lg px-4 py-2 disabled:opacity-50"
          >
            {loading ? "Creating..." : "Create"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default WorkspaceModal;
