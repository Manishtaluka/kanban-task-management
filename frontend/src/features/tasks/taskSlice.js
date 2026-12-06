import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../services/api";

// Fetch workspaces
export const fetchWorkspaces = createAsyncThunk(
  "tasks/fetchWorkspaces",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/workspaces");

      return response.data.workspaces ?? response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to fetch workspaces"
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

      return response.data.tasks ?? response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to fetch tasks"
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
        error.response?.data?.message ||
        "Unable to create task"
      );
    }
  }
);

// Update task
export const updateTask = createAsyncThunk(
  "tasks/updateTask",
  async ({ id, updates }, { rejectWithValue }) => {
    try {
      const response = await api.put(
        `/tasks/${id}`,
        updates
      );

      return response.data.task;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to update task"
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
        error.response?.data?.message ||
        "Unable to delete task"
      );
    }
  }
);

// Initial Redux state
const initialState = {
  tasks: [],
  workspaces: [],
  selectedWorkspaceId: null,
  loading: false,
  error: null
};

// Task slice
const taskSlice = createSlice({
  name: "tasks",
  initialState,

  reducers: {

    // Select workspace
    setSelectedWorkspace(state, action) {
      state.selectedWorkspaceId = action.payload;
      state.tasks = [];
      state.error = null;
    },

    // Set complete task list
    setTasks(state, action) {
      state.tasks = action.payload;
    },

    // Add task received from Socket.IO
    addTaskFromSocket(state, action) {
      const exists = state.tasks.some(
        task => task.id === action.payload.id
      );

      if (!exists) {
        state.tasks.push(action.payload);
      }
    },

    // Update task received from Socket.IO
    updateTaskFromSocket(state, action) {
      const index = state.tasks.findIndex(
        task => task.id === action.payload.id
      );

      if (index !== -1) {
        state.tasks[index] = action.payload;
      } else {
        state.tasks.push(action.payload);
      }
    },

    // Remove task received from Socket.IO
    removeTaskFromSocket(state, action) {
      state.tasks = state.tasks.filter(
        task => task.id !== action.payload
      );
    },

    // Clear task data
    clearTaskData(state) {
      state.tasks = [];
      state.workspaces = [];
      state.selectedWorkspaceId = null;
      state.error = null;
      state.loading = false;
    }

  },

  extraReducers: builder => {

    builder

      // Fetch workspaces
      .addCase(fetchWorkspaces.pending, state => {
        state.loading = true;
        state.error = null;
      })

      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.loading = false;
        state.workspaces = action.payload;

        if (
          !state.selectedWorkspaceId &&
          action.payload.length > 0
        ) {
          state.selectedWorkspaceId = action.payload[0].id;
        }
      })

      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Fetch tasks
      .addCase(fetchTasks.pending, state => {
        state.loading = true;
        state.error = null;
      })

      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.loading = false;
        state.tasks = action.payload;
      })

      .addCase(fetchTasks.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })

      // Create task
      .addCase(createTask.fulfilled, (state, action) => {
        const exists = state.tasks.some(
          task => task.id === action.payload.id
        );

        if (!exists) {
          state.tasks.push(action.payload);
        }

        state.error = null;
      })

      .addCase(createTask.rejected, (state, action) => {
        state.error = action.payload;
      })

      // Update task
      .addCase(updateTask.fulfilled, (state, action) => {
        if (!action.payload) return;

        const index = state.tasks.findIndex(
          task => task.id === action.payload.id
        );

        if (index !== -1) {
          state.tasks[index] = action.payload;
        }
      })

      .addCase(updateTask.rejected, (state, action) => {
        state.error = action.payload;
      })

      // Delete task
      .addCase(deleteTask.fulfilled, (state, action) => {
        state.tasks = state.tasks.filter(
          task => task.id !== action.payload
        );
      })

      .addCase(deleteTask.rejected, (state, action) => {
        state.error = action.payload;
      });

  }
});

// Export actions
export const {
  setSelectedWorkspace,
  setTasks,
  addTaskFromSocket,
  updateTaskFromSocket,
  removeTaskFromSocket,
  clearTaskData
} = taskSlice.actions;

// Export reducer
export default taskSlice.reducer;