import {
  createSlice,
  createAsyncThunk,
  createSelector,
  PayloadAction,
} from "@reduxjs/toolkit";
import { Project } from "@/types/project";
import { createApiClient } from "@/lib/api-client";
import { showFriendlyError } from "./uiErrorSlice";

export type ProjectsSyncStatus = "idle" | "loading" | "succeeded" | "failed";

export interface ProjectsState {
  byId: Record<string, Project>;
  allIds: string[];
  filesByProjectId: Record<string, Record<string, string> | undefined>;
  status: ProjectsSyncStatus;
  error: string | null;
  optimisticSnapshots: Record<string, Project | undefined>;
  deletedSnapshots: Record<
    string,
    { project: Project; index: number } | undefined
  >;
}

const initialState: ProjectsState = {
  byId: {},
  allIds: [],
  filesByProjectId: {},
  status: "idle",
  error: null,
  optimisticSnapshots: {},
  deletedSnapshots: {},
};

export const fetchProjectsThunk = createAsyncThunk(
  "projects/fetchProjects",
  async (
    getToken: () => Promise<string | null>,
    { dispatch, rejectWithValue },
  ) => {
    try {
      const client = createApiClient(getToken);
      const res = await client.projects.list();
      return res.projects;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      dispatch(
        showFriendlyError({
          title: "Unable to load your projects",
          friendlyMessage:
            "We were unable to retrieve your project list from the cloud. Please check your network connection.",
          technicalDetails: message,
          severity: "warning",
        }),
      );
      return rejectWithValue(message);
    }
  },
);

export const fetchProjectFilesThunk = createAsyncThunk(
  "projects/fetchProjectFiles",
  async (
    {
      projectId,
      getToken,
    }: {
      projectId: string;
      getToken: () => Promise<string | null>;
    },
    { rejectWithValue },
  ) => {
    try {
      const client = createApiClient(getToken);
      const res = await client.projects.getFiles(projectId);
      const fileRecord: Record<string, string> = {};
      for (const f of res.files) {
        fileRecord[f.path] = f.content;
      }
      return { projectId, files: fileRecord };
    } catch (err: unknown) {
      return rejectWithValue({
        projectId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },
);

export const createProjectThunk = createAsyncThunk(
  "projects/createProject",
  async (
    {
      data,
      getToken,
    }: {
      data: { name: string; model: string; description: string };
      getToken: () => Promise<string | null>;
    },
    { dispatch, rejectWithValue },
  ) => {
    try {
      const client = createApiClient(getToken);
      const res = await client.projects.create(data);
      return res.project;
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      dispatch(
        showFriendlyError({
          title: "Project creation failed",
          friendlyMessage:
            "We could not initialize your new project. If you have reached your plan limit, consider upgrading your account.",
          technicalDetails: message,
          severity: "error",
        }),
      );
      return rejectWithValue(message);
    }
  },
);

export const renameProjectOptimisticThunk = createAsyncThunk(
  "projects/renameProjectOptimistic",
  async (
    {
      projectId,
      newName,
      getToken,
    }: {
      projectId: string;
      newName: string;
      getToken: () => Promise<string | null>;
    },
    { dispatch, rejectWithValue },
  ) => {
    const transactionId = crypto.randomUUID();
    dispatch(
      projectsSlice.actions.prepareRenameOptimistic({
        projectId,
        newName,
        transactionId,
      }),
    );

    try {
      const client = createApiClient(getToken);
      const res = await client.projects.update(projectId, { name: newName });
      dispatch(
        projectsSlice.actions.commitRenameOptimistic({
          projectId,
          transactionId,
          project: res.project,
        }),
      );
      return res.project;
    } catch (err: unknown) {
      dispatch(
        projectsSlice.actions.rollbackRenameOptimistic({
          projectId,
          transactionId,
        }),
      );
      const message = err instanceof Error ? err.message : String(err);
      dispatch(
        showFriendlyError({
          title: "Couldn't rename project",
          friendlyMessage:
            "Your project rename could not be saved to the server. The previous name has been restored safely.",
          technicalDetails: message,
          severity: "error",
        }),
      );
      return rejectWithValue(message);
    }
  },
);

export const deleteProjectOptimisticThunk = createAsyncThunk(
  "projects/deleteProjectOptimistic",
  async (
    {
      projectId,
      getToken,
    }: {
      projectId: string;
      getToken: () => Promise<string | null>;
    },
    { dispatch, rejectWithValue },
  ) => {
    const transactionId = crypto.randomUUID();
    dispatch(
      projectsSlice.actions.prepareDeleteOptimistic({
        projectId,
        transactionId,
      }),
    );

    try {
      const client = createApiClient(getToken);
      await client.projects.delete(projectId);
      dispatch(
        projectsSlice.actions.commitDeleteOptimistic({
          transactionId,
        }),
      );
      return projectId;
    } catch (err: unknown) {
      dispatch(
        projectsSlice.actions.rollbackDeleteOptimistic({
          transactionId,
        }),
      );
      const message = err instanceof Error ? err.message : String(err);
      dispatch(
        showFriendlyError({
          title: "Couldn't delete project",
          friendlyMessage:
            "The server did not complete the deletion request. Your project remains intact.",
          technicalDetails: message,
          severity: "error",
        }),
      );
      return rejectWithValue(message);
    }
  },
);

export const projectsSlice = createSlice({
  name: "projects",
  initialState,
  reducers: {
    setProjects(state, action: PayloadAction<Project[]>) {
      const byId: Record<string, Project> = {};
      const allIds: string[] = [];
      for (const p of action.payload) {
        byId[p.id] = p;
        allIds.push(p.id);
      }
      state.byId = byId;
      state.allIds = allIds;
      state.status = "succeeded";
      state.error = null;
    },
    updateProjectInMemory(
      state,
      action: PayloadAction<{ id: string; changes: Partial<Project> }>,
    ) {
      const project = state.byId[action.payload.id];
      if (project) {
        Object.assign(project, action.payload.changes);
      }
    },
    setProjectFiles(
      state,
      action: PayloadAction<{
        projectId: string;
        files: Record<string, string>;
      }>,
    ) {
      state.filesByProjectId[action.payload.projectId] = action.payload.files;
    },
    prepareRenameOptimistic(
      state,
      action: PayloadAction<{
        projectId: string;
        newName: string;
        transactionId: string;
      }>,
    ) {
      const { projectId, newName, transactionId } = action.payload;
      const target = state.byId[projectId];
      if (target) {
        state.optimisticSnapshots[transactionId] = { ...target };
        target.name = newName;
      }
    },
    commitRenameOptimistic(
      state,
      action: PayloadAction<{
        projectId: string;
        transactionId: string;
        project: Project;
      }>,
    ) {
      state.byId[action.payload.projectId] = action.payload.project;
      delete state.optimisticSnapshots[action.payload.transactionId];
    },
    rollbackRenameOptimistic(
      state,
      action: PayloadAction<{
        projectId: string;
        transactionId: string;
      }>,
    ) {
      const snapshot = state.optimisticSnapshots[action.payload.transactionId];
      if (snapshot) {
        state.byId[snapshot.id] = snapshot;
        delete state.optimisticSnapshots[action.payload.transactionId];
      }
    },
    prepareDeleteOptimistic(
      state,
      action: PayloadAction<{
        projectId: string;
        transactionId: string;
      }>,
    ) {
      const { projectId, transactionId } = action.payload;
      const target = state.byId[projectId];
      const index = state.allIds.indexOf(projectId);
      if (target && index !== -1) {
        state.deletedSnapshots[transactionId] = { project: target, index };
        delete state.byId[projectId];
        state.allIds = state.allIds.filter((id) => id !== projectId);
      }
    },
    commitDeleteOptimistic(
      state,
      action: PayloadAction<{
        transactionId: string;
      }>,
    ) {
      delete state.deletedSnapshots[action.payload.transactionId];
    },
    rollbackDeleteOptimistic(
      state,
      action: PayloadAction<{
        transactionId: string;
      }>,
    ) {
      const record = state.deletedSnapshots[action.payload.transactionId];
      if (record) {
        state.byId[record.project.id] = record.project;
        state.allIds.splice(record.index, 0, record.project.id);
        delete state.deletedSnapshots[action.payload.transactionId];
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProjectsThunk.pending, (state) => {
        state.status = "loading";
        state.error = null;
      })
      .addCase(fetchProjectsThunk.fulfilled, (state, action) => {
        state.status = "succeeded";
        const byId: Record<string, Project> = {};
        const allIds: string[] = [];
        for (const p of action.payload) {
          byId[p.id] = p;
          allIds.push(p.id);
        }
        state.byId = byId;
        state.allIds = allIds;
      })
      .addCase(fetchProjectsThunk.rejected, (state, action) => {
        state.status = "failed";
        state.error = (action.payload as string) || "Failed to load projects";
      })
      .addCase(fetchProjectFilesThunk.fulfilled, (state, action) => {
        state.filesByProjectId[action.payload.projectId] =
          action.payload.files;
      })
      .addCase(fetchProjectFilesThunk.rejected, (state, action) => {
        const payload = action.payload as { projectId?: string } | undefined;
        const projectId = payload?.projectId;
        if (projectId && state.filesByProjectId[projectId] === undefined) {
          state.filesByProjectId[projectId] = {};
        }
      })
      .addCase(createProjectThunk.pending, (state) => {
        state.error = null;
      })
      .addCase(createProjectThunk.fulfilled, (state, action) => {
        state.byId[action.payload.id] = action.payload;
        if (!state.allIds.includes(action.payload.id)) {
          state.allIds.unshift(action.payload.id);
        }
      })
      .addCase(createProjectThunk.rejected, (state, action) => {
        state.error = (action.payload as string) || "Failed to create project";
      });
  },
});

export const {
  setProjects,
  updateProjectInMemory,
  setProjectFiles,
} = projectsSlice.actions;

export const projectsReducer = projectsSlice.reducer;

// --- Selectors ---

const selectProjectsDomain = (state: { projects: ProjectsState }) =>
  state.projects;

export const selectProjectsById = createSelector(
  [selectProjectsDomain],
  (domain) => domain.byId,
);

export const selectProjectIds = createSelector(
  [selectProjectsDomain],
  (domain) => domain.allIds,
);

export const selectAllProjects = createSelector(
  [selectProjectsById, selectProjectIds],
  (byId, allIds) => allIds.map((id) => byId[id]).filter(Boolean),
);

export const selectProjectById = createSelector(
  [selectProjectsById, (_state: { projects: ProjectsState }, id: string) => id],
  (byId, id) => byId[id],
);

export const selectProjectFiles = createSelector(
  [selectProjectsDomain, (_state: { projects: ProjectsState }, id: string) => id],
  (domain, id) => domain.filesByProjectId[id],
);

/** Derived from `status` — no separate boolean needed. */
export const selectProjectsLoading = createSelector(
  [selectProjectsDomain],
  (domain) => domain.status === "loading",
);

export const selectProjectsError = createSelector(
  [selectProjectsDomain],
  (domain) => domain.error,
);
