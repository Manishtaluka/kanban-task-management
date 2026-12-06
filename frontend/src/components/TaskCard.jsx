
import { useDispatch } from "react-redux";
import { Draggable } from "@hello-pangea/dnd";
import { deleteTask } from "../features/tasks/taskSlice";

const priorityStyles = {
  HIGH: "bg-red-100 text-red-700",
  MEDIUM: "bg-yellow-100 text-yellow-700",
  LOW: "bg-green-100 text-green-700"
};

export default function TaskCard({ task, index }) {
  const dispatch = useDispatch();

  const handleDelete = async () => {
    if (window.confirm("Delete this task?")) {
      try {
        await dispatch(deleteTask(task.id)).unwrap();
      } catch (error) {
        alert(error || "Unable to delete task");
      }
    }
  };

  return (
    <Draggable draggableId={task.id} index={index}>
      {(provided, snapshot) => (
        <div
          ref={provided.innerRef}
          {...provided.draggableProps}
          {...provided.dragHandleProps}
          className={`mb-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${
            snapshot.isDragging ? "shadow-xl" : ""
          }`}
        >
          <div className="mb-3 flex items-start justify-between gap-2">
            <h3 className="font-semibold text-slate-800">
              {task.title}
            </h3>

            <button
              onClick={handleDelete}
              onMouseDown={e => e.stopPropagation()}
              className="text-lg text-slate-400 hover:text-red-600"
              aria-label="Delete task"
            >
              ×
            </button>
          </div>

          {task.description && (
            <p className="mb-3 text-sm text-slate-500">
              {task.description}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                priorityStyles[task.priority]
              }`}
            >
              {task.priority}
            </span>

            {task.dueDate && (
              <span className="text-xs text-slate-500">
                Due: {new Date(task.dueDate).toLocaleDateString()}
              </span>
            )}
          </div>

          {task.assignee && (
            <p className="mt-3 text-xs text-slate-500">
              Assigned to: {task.assignee.email}
            </p>
          )}

          {task.subtasks?.length > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              Checklist: {
                task.subtasks.filter(s => s.isCompleted).length
              } / {task.subtasks.length}
            </p>
          )}
        </div>
      )}
    </Draggable>
  );
}
