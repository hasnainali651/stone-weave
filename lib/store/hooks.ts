import { useDispatch, useSelector, useStore, shallowEqual } from "react-redux";
import type { AppDispatch, AppStore, RootState } from "./index";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();

/**
 * Custom selector hook that compares extracted state using shallow equality.
 * Prevents downstream re-renders when a component derives an object or array projection.
 */
export function useShallowSelector<TSelected>(
  selector: (state: RootState) => TSelected,
): TSelected {
  return useAppSelector(selector, shallowEqual);
}
