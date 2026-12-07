import { combineReducers, Reducer, UnknownAction } from "@reduxjs/toolkit";

export interface ReducerManager {
  getReducerMap: () => Record<string, Reducer>;
  reduce: (state: any, action: UnknownAction) => any;
  add: (key: string, reducer: Reducer) => void;
  remove: (key: string) => void;
  has: (key: string) => boolean;
}

/**
 * Reducer Manager for dynamic slice code-splitting.
 * Allows pages and features to register their own slices on demand,
 * keeping the initial JS bundle minimal.
 */
export function createReducerManager(
  initialReducers: Record<string, Reducer>,
): ReducerManager {
  const reducers = { ...initialReducers };
  let combinedReducer = combineReducers(reducers);
  let keysToRemove: string[] = [];

  return {
    getReducerMap: () => reducers,
    reduce: (state: any, action: UnknownAction) => {
      if (keysToRemove.length > 0) {
        state = { ...state };
        for (const key of keysToRemove) {
          delete state[key];
        }
        keysToRemove = [];
      }
      return combinedReducer(state, action);
    },
    add: (key: string, reducer: Reducer) => {
      if (!key || reducers[key]) return;
      reducers[key] = reducer;
      combinedReducer = combineReducers(reducers);
    },
    remove: (key: string) => {
      if (!key || !reducers[key]) return;
      delete reducers[key];
      keysToRemove.push(key);
      combinedReducer = combineReducers(reducers);
    },
    has: (key: string) => Boolean(reducers[key]),
  };
}
