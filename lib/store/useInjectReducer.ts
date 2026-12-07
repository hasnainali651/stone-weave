"use client";

import { useEffect } from "react";
import { Reducer } from "@reduxjs/toolkit";
import { useAppStore } from "./hooks";

/**
 * Dynamically injects a reducer slice when a route or feature component mounts.
 * Ensures the initial bundle only contains core static reducers.
 *
 * @example
 * // In a lazily-loaded feature route:
 * import { myFeatureReducer } from "@/lib/store/slices/myFeatureSlice";
 *
 * export default function MyFeaturePage() {
 *   useInjectReducer("myFeature", myFeatureReducer);
 *   // Now useSelector((s: any) => s.myFeature) works inside this route tree.
 *   ...
 * }
 *
 * @note Currently available for future lazy-loaded slices. All current slices
 * are statically registered in configureStore (lib/store/index.ts) because
 * the app's bundle budget makes it unnecessary to split them further.
 */
export function useInjectReducer(key: string, asyncReducer: Reducer) {
  const store = useAppStore();

  if (!store.reducerManager.has(key)) {
    store.reducerManager.add(key, asyncReducer);
    store.dispatch({ type: `@@reducer/INJECT/${key}` });
  }

  useEffect(() => {
    // Optionally clean up when leaving the feature route if desired
  }, [key, store, asyncReducer]);
}
