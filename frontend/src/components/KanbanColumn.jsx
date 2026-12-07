
import { Droppable } from "@hello-pangea/dnd";
import TaskCard from "./TaskCard";

export default function KanbanColumn({ title, tasks, color }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-100 p-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className={`h-3 w-3 rounded-full ${color}`} />
          <h2 className="font-bold text-slate-700">
            {title}
          </h2>
        </div>

        <span className="rounded-full bg-pink-200 px-3 py-1 text-sm text-slate-500">
          {tasks.length}
        </span>
      </div>

      <Droppable droppableId={title}>
        {(provided, snapshot) => (
          <div
            ref={provided.innerRef}
            {...provided.droppableProps}
            className={`min-h-96 rounded-lg transition-colors ${
              snapshot.isDraggingOver
                ? "bg-indigo-100"
                : ""
            }`}
          >
            {tasks.map((task, index) => (
              <TaskCard
                key={task.id}
                task={task}
                index={index}
              />
            ))}

            {provided.placeholder}

            {tasks.length === 0 && (
              <p className="py-8 text-center text-sm text-slate-400">
                Drop tasks here
              </p>
            )}
          </div>
        )}
      </Droppable>
    </div>
  );
}
