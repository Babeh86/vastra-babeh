import { Component, type ReactNode } from "react";
import { Link, isRouteErrorResponse, useRouteError } from "react-router-dom";
import { Warning, House, ArrowsClockwise } from "@phosphor-icons/react";
import { Button, Caption, H3, Text } from "@ozwals/ui";

function getErrorMessage(error: unknown) {
  if (isRouteErrorResponse(error)) {
    return error.statusText || "Something went wrong loading this page.";
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected error occurred.";
}

function getErrorTitle(error: unknown) {
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) return "Page not found";
    if (error.status >= 500) return "Server error";
    return `Request failed (${error.status})`;
  }

  if (error instanceof TypeError && error.message.includes("Importing a module script failed")) {
    return "Couldn't load the latest version";
  }

  return "Something went wrong";
}

/** The fallback markup, shared by both the data-router and class-boundary paths below. */
function RouteErrorFallback({ error }: { error: unknown }) {
  const title = getErrorTitle(error);
  const message = getErrorMessage(error);
  const isChunkError =
    error instanceof TypeError && error.message.includes("Importing a module script failed");

  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl rounded-[var(--radius-card)] border border-border bg-surface p-6 shadow-hairline">
        <div className="flex items-start gap-4">
          <div className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-button)] bg-danger/10 text-danger">
            <Warning size={18} />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <H3 as="h1">{title}</H3>
            <Text className="text-muted-foreground">{message}</Text>
            {isChunkError ? (
              <Caption className="block text-muted-foreground">
                Try a hard refresh — a new build was likely deployed while this tab was open.
              </Caption>
            ) : null}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button size="sm" onClick={() => window.location.reload()}>
            <ArrowsClockwise size={14} />
            Refresh page
          </Button>
          <Button size="sm" variant="outline" asChild>
            <Link to="/">
              <House size={14} />
              Back to dashboard
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}

/**
 * The route-level fallback: a page that would otherwise be a blank screen or
 * a stack trace (`C-RouteErrorBoundary`).
 *
 * A stale build after a deploy shows up here as a chunk-load `TypeError`
 * rather than a generic message, because "refresh the page" is the actual
 * fix and the reader should be told that directly instead of guessing.
 *
 * This reads `useRouteError()`, which only resolves when the router was
 * created with `createBrowserRouter`/`createRoutesFromElements` (a "data
 * router") and this component is wired as that route's `errorElement`. Use
 * this form once the app migrates to a data router; until then, use
 * `RouteBoundary` below.
 */
export function RouteErrorBoundary() {
  const error = useRouteError();
  return <RouteErrorFallback error={error} />;
}

/**
 * A plain React error boundary wrapping the same fallback.
 *
 * Why not `errorElement`: that only works with a data router (via
 * `createBrowserRouter`). The app router renders plain
 * `<Routes>`/`<Route>` instead — a router built without `createBrowserRouter`
 * never calls `errorElement` and `useRouteError` always returns `undefined`
 * outside one, so that mechanism cannot catch anything here. `RouteBoundary`
 * is a real `componentDidCatch` boundary (error boundaries must be classes —
 * there's no hook-based equivalent) that renders the identical fallback for
 * render-time errors thrown anywhere in its subtree.
 */
export class RouteBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state: { error: unknown } = { error: undefined };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  render() {
    if (this.state.error !== undefined) {
      return <RouteErrorFallback error={this.state.error} />;
    }
    return this.props.children;
  }
}
