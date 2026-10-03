import { create } from "zustand";
import { persist } from "zustand/middleware";

export type ViewFilters = Record<string, string>;
export type ColumnVisibility = Record<string, boolean>;

export type SavedView = {
  id: string;
  name: string;
  filters: ViewFilters;
  columns: ColumnVisibility;
  /**
   * Published to everyone who can open this list.
   *
   * Not "shared with role X": the session contract carries permissions, not a
   * role, and a list is already gated by its own `view` code — so everyone who
   * can see a shared view of the quotations list is, by construction, someone
   * allowed to see quotations. Narrowing further would mean adding a role to
   * `/auth/me`, which is a backend contract change.
   */
  shared?: boolean;
};

type ViewState = {
  /** Saved views per table id, e.g. `views["sales.quotations"]`. */
  views: Record<string, SavedView[]>;
  /** The view a table opens with, per table id. */
  defaultViewId: Record<string, string>;

  saveView: (tableId: string, view: Omit<SavedView, "id">) => string;
  /** Publish a view to everyone, or take it back to personal. */
  shareView: (tableId: string, viewId: string, shared: boolean) => void;
  updateView: (tableId: string, viewId: string, patch: Partial<Omit<SavedView, "id">>) => void;
  removeView: (tableId: string, viewId: string) => void;
  setDefaultView: (tableId: string, viewId: string | null) => void;
};

/**
 * Named filter + column combinations per table, the equivalent of a SAP layout
 * variant. Persisted per browser while there is no backend; when views become a
 * server concern this store is replaced by a query and the hook keeps its shape.
 */
let nextViewSeq = 0;

export const useViewStore = create<ViewState>()(
  persist(
    (set) => ({
      views: {},
      defaultViewId: {},

      saveView: (tableId, view) => {
        // A timestamp alone collides: forking a shared view saves a second one
        // in the same millisecond, and both ended up with the same id — which
        // made the fork indistinguishable from its original. The counter is
        // what makes the id unique; the timestamp only keeps it sortable.
        const id = `v-${Date.now().toString(36)}-${(nextViewSeq += 1).toString(36)}`;
        set((state) => ({
          views: {
            ...state.views,
            [tableId]: [...(state.views[tableId] ?? []), { ...view, id }],
          },
        }));
        return id;
      },

      shareView: (tableId, viewId, shared) =>
        set((state) => ({
          views: {
            ...state.views,
            [tableId]: (state.views[tableId] ?? []).map((view) =>
              view.id === viewId ? { ...view, shared } : view,
            ),
          },
        })),

      updateView: (tableId, viewId, patch) =>
        set((state) => ({
          views: {
            ...state.views,
            [tableId]: (state.views[tableId] ?? []).map((view) =>
              view.id === viewId ? { ...view, ...patch } : view,
            ),
          },
        })),

      removeView: (tableId, viewId) =>
        set((state) => {
          const defaults = { ...state.defaultViewId };
          // A deleted view must not stay the default, or the table opens empty.
          if (defaults[tableId] === viewId) delete defaults[tableId];
          return {
            views: {
              ...state.views,
              [tableId]: (state.views[tableId] ?? []).filter((view) => view.id !== viewId),
            },
            defaultViewId: defaults,
          };
        }),

      setDefaultView: (tableId, viewId) =>
        set((state) => {
          const defaults = { ...state.defaultViewId };
          if (viewId) defaults[tableId] = viewId;
          else delete defaults[tableId];
          return { defaultViewId: defaults };
        }),
    }),
    {
      name: "erp-saved-views",
      // v2 added `shared`. Absent means personal, so a v1 cache reads correctly
      // without a migration — the field is additive by design.
      version: 2,
    },
  ),
);
