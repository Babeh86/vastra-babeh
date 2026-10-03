import { useMemo, useState, type ReactNode } from "react";
import { CaretRight, MagnifyingGlass } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Input } from "../input";

/**
 * A configuration activity — a folder, or a leaf that renders a screen.
 *
 * The shape mirrors SAP's IMG: nested activities, each with the business
 * documentation attached to it rather than kept in a wiki someone forgets to
 * update. A flat list of sections stops being navigable somewhere around
 * twenty entries, and an ERP's customizing reaches hundreds.
 */
export type ConfigNode = {
  id: string;
  label: string;
  icon?: Icon;
  /** What this activity is for, in business terms. Shown above the screen. */
  help?: string;
  children?: ConfigNode[];
  /** Leaf only. A node with children is a folder and is never selectable. */
  content?: ReactNode;
};

function leaves(nodes: ConfigNode[]): ConfigNode[] {
  return nodes.flatMap((node) => (node.children?.length ? leaves(node.children) : [node]));
}

function matches(node: ConfigNode, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  if (node.label.toLowerCase().includes(needle)) return true;
  if (node.help?.toLowerCase().includes(needle)) return true;
  return (node.children ?? []).some((child) => matches(child, needle));
}

function filterTree(nodes: ConfigNode[], query: string): ConfigNode[] {
  if (!query) return nodes;
  return nodes
    .filter((node) => matches(node, query))
    .map((node) =>
      node.children?.length ? { ...node, children: filterTree(node.children, query) } : node,
    );
}

/**
 * The configuration tree: activities on the left, the selected one on the
 * right.
 *
 * The search matches an activity's label *and* its documentation, because
 * people look for configuration by what it does ("tax", "numbering") far more
 * often than by the name someone gave the node.
 */
export function ConfigTree({
  nodes,
  activeId,
  onActiveChange,
  labels,
}: {
  nodes: ConfigNode[];
  activeId?: string;
  onActiveChange?: (id: string) => void;
  labels?: Partial<Record<ConfigTreeLabel, string>>;
}) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [query, setQuery] = useState("");
  const [internalId, setInternalId] = useState(leaves(nodes)[0]?.id ?? "");

  const currentId = activeId ?? internalId;
  const filtered = useMemo(() => filterTree(nodes, query), [nodes, query]);
  const active = useMemo(
    () => leaves(nodes).find((node) => node.id === currentId) ?? leaves(nodes)[0],
    [nodes, currentId],
  );

  const select = (id: string) => {
    setInternalId(id);
    onActiveChange?.(id);
  };

  if (!active) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <nav
        aria-label={text.label}
        className="min-w-0 rounded-[var(--radius-card)] border border-border bg-surface p-2"
      >
        <div className="relative mb-1">
          <MagnifyingGlass className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={text.search}
            className="h-8 pl-8 text-xs"
          />
        </div>

        {filtered.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs text-muted-foreground">{text.noMatch}</p>
        ) : (
          <ul className="space-y-0.5">
            {filtered.map((node) => (
              <TreeNode
                key={node.id}
                node={node}
                depth={0}
                activeId={active.id}
                onSelect={select}
                forceOpen={query.length > 0}
              />
            ))}
          </ul>
        )}
      </nav>

      <div className="min-w-0 space-y-4">
        {active.help ? (
          // The activity's documentation, where SAP keeps it: attached to the
          // node, not in a wiki that drifts.
          <p className="rounded-[var(--radius-card)] border border-border bg-surface-muted px-4 py-3 text-xs leading-5 text-muted-foreground">
            {active.help}
          </p>
        ) : null}
        {active.content}
      </div>
    </div>
  );
}

function TreeNode({
  node,
  depth,
  activeId,
  onSelect,
  forceOpen,
}: {
  node: ConfigNode;
  depth: number;
  activeId: string;
  onSelect: (id: string) => void;
  forceOpen: boolean;
}) {
  const hasChildren = Boolean(node.children?.length);
  const containsActive = hasChildren
    ? leaves(node.children!).some((leaf) => leaf.id === activeId)
    : false;
  const [open, setOpen] = useState(containsActive || depth === 0);
  const expanded = forceOpen || open || containsActive;

  const IconComp = node.icon;
  const selected = !hasChildren && node.id === activeId;

  return (
    <li>
      <button
        type="button"
        aria-expanded={hasChildren ? expanded : undefined}
        aria-current={selected ? "page" : undefined}
        onClick={() => (hasChildren ? setOpen((v) => !v) : onSelect(node.id))}
        style={{ paddingLeft: `${0.5 + depth * 0.85}rem` }}
        className={cn(
          "flex w-full items-center gap-2 rounded-[var(--radius-button)] py-2 pr-2 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring/50",
          selected
            ? "bg-primary/10 font-medium text-primary"
            : hasChildren
              ? "font-medium text-foreground hover:bg-interactive-hover"
              : "text-muted-foreground hover:bg-interactive-hover hover:text-foreground",
        )}
      >
        {hasChildren ? (
          <CaretRight
            aria-hidden
            className={cn("size-3.5 shrink-0 transition-transform", expanded && "rotate-90")}
          />
        ) : IconComp ? (
          <IconComp className="size-4 shrink-0" />
        ) : (
          <span className="size-3.5 shrink-0" />
        )}
        <span className="truncate-safe">{node.label}</span>
      </button>

      {hasChildren && expanded ? (
        <ul className="space-y-0.5">
          {node.children!.map((child) => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              activeId={activeId}
              onSelect={onSelect}
              forceOpen={forceOpen}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

type ConfigTreeLabel = "label" | "noMatch" | "search";

const DEFAULT_LABELS: Record<ConfigTreeLabel, string> = {
  label: "Configuration",
  noMatch: "Nothing matches that search.",
  search: "Search activities",
};
