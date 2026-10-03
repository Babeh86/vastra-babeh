import { useState, type ReactNode } from "react";
import { CaretDown, CaretRight } from "@phosphor-icons/react";
import { cn } from "@ozwals/utils";
import { Text } from "../typography";

/**
 * A hierarchy, mainly to pick from (`C-Tree`).
 *
 * `D-02` sends you here when the shape is nested and the job is selection —
 * an org unit, a warehouse and its bins, a category and its children. It is
 * cheaper than a tree table precisely because it carries no columns: the
 * moment a node needs data *beside* it, that is `C-TreeTable`.
 *
 * The rule worth stating: **a two-level tree is not a tree.** Use grouping in a
 * flat list; a disclosure control for one level of nesting is machinery nobody
 * needs, and every click of it is a click somebody did not want to make.
 */

export type TreeNode = {
  id: string;
  label: string;
  /** Shown after the label — a count, a code. */
  trailing?: ReactNode;
  children?: TreeNode[];
};

export function RecordTree({
  nodes,
  selectedId,
  onSelect,
  /** Ids open on first render. Deep trees should open the path to the selection. */
  defaultOpen = [],
  className,
}: {
  nodes: TreeNode[];
  selectedId?: string;
  onSelect?: (id: string) => void;
  defaultOpen?: string[];
  className?: string;
}) {
  const [open, setOpen] = useState<string[]>(defaultOpen);

  return (
    <ul className={cn("text-sm", className)} role="tree" data-component="record-tree">
      {nodes.map((node) => (
        <Branch
          key={node.id}
          node={node}
          depth={0}
          open={open}
          onToggle={(id) =>
            setOpen((current) =>
              current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id],
            )
          }
          selectedId={selectedId}
          onSelect={onSelect}
        />
      ))}
    </ul>
  );
}

function Branch({
  node,
  depth,
  open,
  onToggle,
  selectedId,
  onSelect,
}: {
  node: TreeNode;
  depth: number;
  open: string[];
  onToggle: (id: string) => void;
  selectedId?: string;
  onSelect?: (id: string) => void;
}) {
  const hasChildren = Boolean(node.children?.length);
  const isOpen = open.includes(node.id);

  return (
    <li
      role="treeitem"
      aria-expanded={hasChildren ? isOpen : undefined}
      aria-selected={selectedId === node.id}
    >
      <div
        className={cn(
          "flex items-center gap-1.5 rounded-[var(--radius-button)] py-1.5 pr-2 transition-colors hover:bg-interactive-hover",
          selectedId === node.id && "bg-primary/8 font-medium",
        )}
        style={{ paddingLeft: `${depth * 1.25 + 0.5}rem` }}
      >
        {hasChildren ? (
          <button
            type="button"
            aria-label={node.label}
            onClick={() => onToggle(node.id)}
            className="shrink-0 text-muted-foreground hover:text-foreground"
          >
            {isOpen ? <CaretDown className="size-3.5" /> : <CaretRight className="size-3.5" />}
          </button>
        ) : (
          <span className="w-3.5 shrink-0" />
        )}

        <button
          type="button"
          onClick={() => onSelect?.(node.id)}
          className="min-w-0 flex-1 text-left"
        >
          <Text className="truncate-safe text-sm">{node.label}</Text>
        </button>
        {node.trailing}
      </div>

      {hasChildren && isOpen ? (
        <ul role="group">
          {node.children!.map((child) => (
            <Branch
              key={child.id}
              node={child}
              depth={depth + 1}
              open={open}
              onToggle={onToggle}
              selectedId={selectedId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}
