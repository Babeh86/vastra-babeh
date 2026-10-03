// Layout primitives (PageShell, SplitPane, etc.) are deferred.
// Placeholder export kept so consumers can import from this package today.
export const PLATFORM_UI_VERSION = "0.1.0";

export * from "./shell/shell-context";
export * from "./shell/sidebar-utils";
export * from "./shell/default-menu-tree";
export * from "./shell/default-sidebar";
export * from "./shell/rail-sidebar";
export * from "./shell/app-sidebar";
export * from "./shell/mobile-sidebar-drawer";
export * from "./shell/breadcrumbs";
export * from "./shell/command-menu";
export * from "./shell/route-transition";
export * from "./shell/account-menu";
export * from "./shell/notification-bell";
export * from "./shell/scope-switcher";
export * from "./shell/quick-create-menu";
export * from "./shell/setting-primitives";
export * from "./shell/settings-control";
export * from "./shell/settings-workspace";
export * from "./shell/customization-panel";
export * from "./shell/wizard";
export * from "./shell/agent-panel";
export * from "./shell/app-header";
export * from "./shell/app-shell";

export * from "./overlays/detail-modal";
export * from "./overlays/form-modal";
export * from "./overlays/confirm-dialog";
export * from "./overlays/side-peek";
export * from "./overlays/value-help";
export * from "./overlays/value-help-field";
export * from "./overlays/customization-modal";

export * from "./overlays/message-strip";
export * from "./overlays/message-summary";
export * from "./overlays/empty-state";
export * from "./overlays/error-state";
export * from "./overlays/forbidden-state";
export * from "./overlays/loading-state";
export * from "./overlays/api-error-note";

export * from "./overlays/route-error-boundary";
export * from "./overlays/use-leave-guard";
export * from "./overlays/leave-guard";
export * from "./overlays/use-connection-status";
export * from "./overlays/connection-status";
export * from "./overlays/job-feedback";

export * from "./shell/look-controls";
export * from "./shell/launchpad";
