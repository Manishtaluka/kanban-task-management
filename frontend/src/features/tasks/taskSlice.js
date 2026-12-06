
import { createSlice, createAsyncThunk } from "@reduxjs/toolkit";
import api from "../../services/api";

// ========================================
// FETCH WORKSPACES
// ========================================

export const fetchWorkspaces = createAsyncThunk(
  "tasks/fetchWorkspaces",
  async (_, { rejectWithValue }) => {
    try {
      const response = await api.get("/workspaces");

      const workspaces =
        response.data.workspaces ?? response.data;

      return Array.isArray(workspaces) ? workspaces : [];
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to fetch workspaces"
      );
    }
  }
);

// ========================================
// CREATE WORKSPACE
// ========================================

export const createWorkspace = createAsyncThunk(
  "tasks/createWorkspace",
  async (workspaceData, { rejectWithValue }) => {
    try {
      const response = await api.post(
        "/workspaces",
        workspaceData
      );

      const workspace =
        response.data.workspace ?? response.data;

      if (!workspace?.id) {
        return rejectWithValue(
          "Workspace was created, but its ID was not returned by the server"
        );
      }

      return workspace;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Failed to create workspace"
      );
    }
  }
);

// ========================================
// FETCH TASKS
// ========================================

export const fetchTasks = createAsyncThunk(
  "tasks/fetchTasks",
  async (workspaceId, { rejectWithValue }) => {
    try {
      const response = await api.get(
        `/workspaces/${workspaceId}/tasks`
      );

      const tasks = response.data.tasks ?? response.data;

      return Array.isArray(tasks) ? tasks : [];
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to fetch tasks"
      );
    }
  }
);

// ========================================
// CREATE TASK
// ========================================

export const createTask = createAsyncThunk(
  "tasks/createTask",
  async (taskData, { rejectWithValue }) => {
    try {
      const response = await api.post("/tasks", taskData);

      return response.data.task ?? response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to create task"
      );
    }
  }
);

// ========================================
// UPDATE TASK
// ========================================

export const updateTask = createAsyncThunk(
  "tasks/updateTask",
  async ({ id, updates }, { rejectWithValue }) => {
    try {
      const response = await api.put(
        `/tasks/${id}`,
        updates
      );

      return response.data.task ?? response.data;
    } catch (error) {
      return rejectWithValue(
        error.response?.data?.message ||
        "Unable to update task"
      );
    }
  }
);

// ========================================
// DELETE TASK
// ========================================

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

// ========================================
// INITIAL STATE
// ========================================

const initialState = {
  tasks: [],
  workspaces: [],
  selectedWorkspaceId: null,

  // Separate loading states
  loading: false,
  workspacesLoading: false,
  tasksLoading: false,
  workspaceCreating: false,

  error: null,
};

// ========================================
// TASK SLICE
// ========================================

const taskSlice = createSlice({
  name: "tasks",
  initialState,

  reducers: {
    // Select workspace
    setSelectedWorkspace(state, action) {
      state.selectedWorkspaceId = action.payload || null;
      state.tasks = [];
      state.error = null;
    },

    // Replace task list
    setTasks(state, action) {
      state.tasks = action.payload;
    },

    // Add task received from Socket.IO
    addTaskFromSocket(state, action) {
      const exists = state.tasks.some(
        (task) => task.id === action.payload.id
      );

      if (!exists) {
        state.tasks.push(action.payload);
      }
    },

    // Update task received from Socket.IO
    updateTaskFromSocket(state, action) {
      const index = state.tasks.findIndex(
        (task) => task.id === action.payload.id
      );

      if (index !== -1) {
        state.tasks[index] = action.payload;
      } else {
        state.tasks.push(action.payload);
      }
    },

    // Delete task received from Socket.IO
    removeTaskFromSocket(state, action) {
      state.tasks = state.tasks.filter(
        (task) => task.id !== action.payload
      );
    },

    // Clear data after logout
    clearTaskData(state) {
      state.tasks = [];
      state.workspaces = [];
      state.selectedWorkspaceId = null;
      state.loading = false;
      state.workspacesLoading = false;
      state.tasksLoading = false;
      state.workspaceCreating = false;
      state.error = null;
    },
  },

  // ========================================
  // ASYNC THUNKS
  // ========================================

  extraReducers: (builder) => {
    builder

      // ------------------------------------
      // FETCH WORKSPACES
      // ------------------------------------

      .addCase(fetchWorkspaces.pending, (state) => {
        state.loading = true;
        state.workspacesLoading = true;
        state.error = null;
      })

      .addCase(fetchWorkspaces.fulfilled, (state, action) => {
        state.loading = false;
        state.workspacesLoading = false;

        state.workspaces = action.payload;

        // Keep current selection if it still exists.
        const selectedExists = action.payload.some(
          (workspace) =>
            workspace.id === state.selectedWorkspaceId
        );

        // Otherwise select the first available workspace.
        if (!selectedExists) {
          state.selectedWorkspaceId =
            action.payload.length > 0
              ? action.payload[0].id
              : null;

          state.tasks = [];
        }
      })

      .addCase(fetchWorkspaces.rejected, (state, action) => {
        state.loading = false;
        state.workspacesLoading = false;
        state.error = action.payload;
      })

      // ------------------------------------
      // CREATE WORKSPACE
      // ------------------------------------

      .addCase(createWorkspace.pending, (state) => {
        state.workspaceCreating = true;
        state.error = null;
      })

      .addCase(createWorkspace.fulfilled, (state, action) => {
        state.workspaceCreating = false;

        const workspace = action.payload;

        const exists = state.workspaces.some(
          (item) => item.id === workspace.id
        );

        if (!exists) {
          state.workspaces.push(workspace);
        }

        // Automatically select newly created workspace.
        state.selectedWorkspaceId = workspace.id;

        // Clear old workspace tasks.
        state.tasks = [];
        state.error = null;
      })

      .addCase(createWorkspace.rejected, (state, action) => {
        state.workspaceCreating = false;
        state.error = action.payload;
      })

      // ------------------------------------
      // FETCH TASKS
      // ------------------------------------

      .addCase(fetchTasks.pending, (state) => {
        state.loading = true;
        state.tasksLoading = true;
        state.error = null;
      })

      .addCase(fetchTasks.fulfilled, (state, action) => {
        state.loading = false;
        state.tasksLoading = false;

        state.tasks = action.payload;
      })

      .addCase(fetchTasks.rejected, (state, action) => {
        state.loading = false;
        state.tasksLoading = false;
        state.error = action.payload;
      })

      // ------------------------------------
      // CREATE TASK
      // ------------------------------------

      .addCase(createTask.fulfilled, (state, action) => {
        const task = action.payload;

        if (!task?.id) return;

        const exists = state.tasks.some(
          (item) => item.id === task.id
        );

        if (!exists) {
          state.tasks.push(task);
        }

        state.error = null;
      })

      .addCase(createTask.rejected, (state, action) => {
        state.error = action.payload;
      })

      // ------------------------------------
      // UPDATE TASK
      // ------------------------------------

      .addCase(updateTask.fulfilled, (state, action) => {
        const updatedTask = action.payload;

        if (!updatedTask?.id) return;

        const index = state.tasks.findIndex(
          (task) => task.id === updatedTask.id
        );

        if (index !== -1) {
          state.tasks[index] = updatedTask;
        }
      })

      .addCase(updateTask.rejected, (state, action) => {
        state.error = action.payload;
      })

      // ------------------------------------
      // DELETE TASK
      // ------------------------------------

      .addCase(deleteTask.fulfilled, (state, action) => {
        state.tasks = state.tasks.filter(
          (task) => task.id !== action.payload
        );
      })

      .addCase(deleteTask.rejected, (state, action) => {
        state.error = action.payload;
      });
  },
});

// ========================================
// EXPORT ACTIONS
// ========================================

export const {
  setSelectedWorkspace,
  setTasks,
  addTaskFromSocket,
  updateTaskFromSocket,
  removeTaskFromSocket,
  clearTaskData,
} = taskSlice.actions;

// ========================================
// EXPORT REDUCER
// ========================================

export default taskSlice.reducer;
