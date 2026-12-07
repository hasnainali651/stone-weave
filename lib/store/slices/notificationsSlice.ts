import { createSlice, createSelector, PayloadAction } from "@reduxjs/toolkit";

/**
 * ============================================================================
 * NOTIFICATIONS SLICE (ARCHITECTURE SKELETON / TODO)
 * ============================================================================
 * NOTE: The backend notification and alerts service is currently under development.
 * This slice provides the complete, production-grade state contract, reducers,
 * and memoized selectors.
 *
 * TODO: When the Cloudflare Worker notification route or WebSocket channel
 * (e.g. /api/notifications or wss://worker/notifications) is deployed:
 * 1. Implement fetchNotificationsThunk using createApiClient.
 * 2. Connect incoming WebSocket broadcast payloads to notificationsSlice.actions.receiveNotification.
 * 3. Wire markAsReadOptimistic to POST /api/notifications/:id/read with rollback.
 * ============================================================================
 */

export type NotificationPriority = "low" | "medium" | "high" | "urgent";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  timestamp: number;
  read: boolean;
  priority: NotificationPriority;
  optimistic?: boolean;
}

export interface NotificationsState {
  byId: Record<string, NotificationItem>;
  allIds: string[];
  filter: "all" | "unread";
  syncStatus: "idle" | "syncing" | "failed";
  error: string | null;
  optimisticSnapshots: Record<string, NotificationItem | undefined>;
}

const initialState: NotificationsState = {
  byId: {},
  allIds: [],
  filter: "all",
  syncStatus: "idle",
  error: null,
  optimisticSnapshots: {},
};

export const notificationsSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    // Set initial notifications batch from server or initial sync
    setNotifications(state, action: PayloadAction<NotificationItem[]>) {
      const byId: Record<string, NotificationItem> = {};
      const allIds: string[] = [];
      for (let i = 0; i < action.payload.length; i++) {
        const item = action.payload[i];
        byId[item.id] = item;
        allIds.push(item.id);
      }
      state.byId = byId;
      state.allIds = allIds;
      state.syncStatus = "idle";
      state.error = null;
    },
    // Ingest a live notification from WebSocket or SSE
    receiveNotification(state, action: PayloadAction<NotificationItem>) {
      state.byId[action.payload.id] = action.payload;
      if (!state.allIds.includes(action.payload.id)) {
        state.allIds.unshift(action.payload.id);
      }
    },
    // Mark the slice as syncing (call before a network round-trip)
    setSyncStatus(
      state,
      action: PayloadAction<{ status: "idle" | "syncing" | "failed"; error?: string }>,
    ) {
      state.syncStatus = action.payload.status;
      state.error = action.payload.error ?? null;
    },
    // Optimistic toggle for reading a notification
    markAsReadOptimistic(
      state,
      action: PayloadAction<{ id: string; transactionId: string }>,
    ) {
      const { id, transactionId } = action.payload;
      const target = state.byId[id];
      if (target && !target.read) {
        state.optimisticSnapshots[transactionId] = { ...target };
        target.read = true;
        target.optimistic = true;
        state.syncStatus = "syncing";
      }
    },
    // Rollback optimistic read update if API call fails
    rollbackNotificationOptimistic(
      state,
      action: PayloadAction<{ transactionId: string }>,
    ) {
      const snapshot = state.optimisticSnapshots[action.payload.transactionId];
      if (snapshot) {
        state.byId[snapshot.id] = snapshot;
        delete state.optimisticSnapshots[action.payload.transactionId];
        state.syncStatus = "failed";
      }
    },
    // Confirm optimistic update once acknowledged by server
    commitNotificationOptimistic(
      state,
      action: PayloadAction<{ id: string; transactionId: string }>,
    ) {
      const target = state.byId[action.payload.id];
      if (target) {
        delete target.optimistic;
      }
      delete state.optimisticSnapshots[action.payload.transactionId];
      state.syncStatus = "idle";
    },
    setFilter(state, action: PayloadAction<"all" | "unread">) {
      state.filter = action.payload;
    },
  },
});

export const {
  setNotifications,
  receiveNotification,
  setSyncStatus,
  markAsReadOptimistic,
  rollbackNotificationOptimistic,
  commitNotificationOptimistic,
  setFilter,
} = notificationsSlice.actions;

export const notificationsReducer = notificationsSlice.reducer;

// --- Selectors ---

const selectNotificationsDomain = (state: { notifications: NotificationsState }) =>
  state.notifications;

export const selectNotificationsById = createSelector(
  [selectNotificationsDomain],
  (domain) => domain.byId,
);

export const selectNotificationIds = createSelector(
  [selectNotificationsDomain],
  (domain) => domain.allIds,
);

export const selectNotificationFilter = createSelector(
  [selectNotificationsDomain],
  (domain) => domain.filter,
);

export const selectSingleNotification = createSelector(
  [selectNotificationsById, (_state: any, id: string) => id],
  (byId, id) => byId[id],
);

export const selectUnreadCount = createSelector(
  [selectNotificationsById, selectNotificationIds],
  (byId, allIds) => {
    let unreadCount = 0;
    for (let i = 0; i < allIds.length; i++) {
      if (!byId[allIds[i]]?.read) {
        unreadCount++;
      }
    }
    return unreadCount;
  },
);

export const selectFilteredNotificationIds = createSelector(
  [selectNotificationsById, selectNotificationIds, selectNotificationFilter],
  (byId, allIds, filter) => {
    if (filter === "all") return allIds;
    return allIds.filter((id) => !byId[id]?.read);
  },
);
