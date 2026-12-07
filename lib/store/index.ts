import { configureStore } from "@reduxjs/toolkit";
import { createReducerManager, ReducerManager } from "./reducerManager";
import { projectsReducer } from "./slices/projectsSlice";
import { budgetReducer } from "./slices/budgetSlice";
import { editorReducer } from "./slices/editorSlice";
import { chatReducer } from "./slices/chatSlice";
import { versionsReducer } from "./slices/versionsSlice";
import { notificationsReducer } from "./slices/notificationsSlice";
import { uiErrorReducer } from "./slices/uiErrorSlice";

const staticReducers = {
  projects: projectsReducer,
  budget: budgetReducer,
  editor: editorReducer,
  chat: chatReducer,
  versions: versionsReducer,
  notifications: notificationsReducer,
  uiError: uiErrorReducer,
};

export function makeStore(preloadedState?: Record<string, any>) {
  const reducerManager = createReducerManager(staticReducers);

  const store = configureStore({
    reducer: reducerManager.reduce,
    preloadedState,
    devTools: process.env.NODE_ENV !== "production",
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        immutableCheck: process.env.NODE_ENV !== "production",
        serializableCheck: {
          warnAfter: 32,
          ignoredActions: [
            "persist/PERSIST",
            "persist/REHYDRATE",
            "editor/setDiffState",
          ],
          ignoredActionPaths: ["meta.arg", "meta.baseQueryMeta"],
          ignoredPaths: ["editor.diffState"],
        },
      }),
  });

  return Object.assign(store, { reducerManager });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
