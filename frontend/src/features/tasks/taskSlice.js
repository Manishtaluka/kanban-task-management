
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../services/api";

// Fetch all workspaces
export const fetchWorkspaces = createAsyncThunk(
  "tasks/fetchWorkspaces",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/workspaces");
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch workspaces"
      );
    }
  }
);

// Fetch tasks for selected workspace
export const fetchTasks = createAsyncThunk(
  "tasks/fetchTasks",
  async (workspaceId, { rejectWithValue }) => {
    try {
      const response = await api.get(
        `/workspaces/${workspaceId}/tasks`
      );
      return response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to fetch tasks"
      );
    }
  }
);

// Create task
export const createTask = createAsyncThunk(
  "tasks/createTask",
  async (taskData, { rejectWithValue }) => {
    try {
      const response = await api.post("/tasks", taskData);
      return response.data.task;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to create task"
      );
    }
  }
);

// Update task
export const updateTask = createAsyncThunk(
  "tasks/updateTask",
  async ({ id, updates }, { rejectWithValue }) => {
    try {
      const response = await api.put(`/tasks/${id}`, updates);
      return response.data.task;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to update task"
      );
    }
  }
);

// Delete task
export const deleteTask = createAsyncThunk(
  "tasks/deleteTask",
  async (id, { rejectWithValue }) => {
    try {
      await api.delete(`/tasks/${id}`);
      return id;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message || "Failed to delete task"
      );
    }
  }
);

const taskSlice = createSlice({
  name: "tasks",

  initialState: {
    tasks: [],
    workspaces: [],
    selectedWorkspaceId: null,
    loading: false,
    error: null
  },

  reducers: {
    // Select workspace
    setSelectedWorkspace: (state, action) => {
      state.selectedWorkspaceId = action.payload;
    },

    // Replace tasks
    setTasks: (state, action) => {
      state.tasks = action.payload;
    },

    // Add task received through Socket.io
    addTaskFromSocket: (state, action) => {
      const exists = state.tasks.some(
        (task) => task.id === action.payload.id
      );

      if (!exists) {
        state.tasks.push(action.payload);
      }
    },

    // Update task received through Socket.io
    updateTaskFromSocket: (state, action) => {
      const index = state.tasks.findIndex(
        (task) => task.id === action.payload.id
      );

      if (index !== -1) {
        state.tasks[index] = action.payload;
      } else {
        state.tasks.push(action.payload);
      }
    },

    // Delete task received through Socket.io
    removeTaskFromSocket: (state, action) => {
      state.tasks = state.tasks.filter(
        (task) => task.id !== action.payload
      );
    }
  },

  extraReducers: (builder) => {
    builder
      // Fetch workspaces
      .addCase(fetchWorkspaces.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.loading = false;

        // Supports either an array or { workspaces: [] }
        const workspaces = Array.isArray(action.payload)
          ? action.payload
          : action.payload.workspaces || [];

        state.workspaces = workspaces;

        if (
          !state.selectedWorkspaceId &&
          workspaces.length > 0
        ) {
          state.selectedWorkspaceId = workspaces[0].id;
        }
      })
      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Fetch tasks
      .addCase(fetchTasks.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.loading = false;

        state.tasks = Array.isArray(action.payload)
          ? action.payload
          : action.payload.tasks || [];
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Create task
      .addCase(createTask.fulfilled, (state, action) => {
        const exists = state.tasks.some(
          (task) => task.id === action.payload.id
        );

        if (!exists) {
          state.tasks.push(action.payload);
        }
      })

      // Update task
      .addCase(updateTask.fulfilled, (state, action) => {
        const index = state.tasks.findIndex(
          (task) => task.id === action.payload.id
        );

        if (index !== -1) {
          state.tasks[index] = action.payload;
        }
      })

      // Delete task
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.tasks = state.tasks.filter(
          (task) => task.id !== action.payload
        );
      });
  }
});

export const {
  setSelectedWorkspace,
  setTasks,
  addTaskFromSocket,
  updateTaskFromSocket,
  removeTaskFromSocket
} = taskSlice.actions;

export default taskSlice.reducer;
