import * as React from "react";
import { cn } from "@ozwals/utils";

export const Table = React.forwardRef<
  HTMLTableElement,
  React.HTMLAttributes<HTMLTableElement> & {
    /** Styles the wrapper around the table. */
    wrapperClassName?: string;
  }
>(({ className, wrapperClassName, ...props }, ref) => (
  // Overflow only below `md`. Any `overflow` makes a scroll container, and the
  // sticky column headers would then measure against it instead of the page —
  // which parks them in the middle of the table. Above `md` the table is
  // designed to fit: every supporting column declares `meta.hideBelow`.
  <div className={cn("w-full max-md:overflow-x-auto @container", wrapperClassName)}>
    <table
      ref={ref}
      className={cn("w-full caption-bottom text-sm numeric", className)}
      {...props}
    />
  </div>
));
Table.displayName = "Table";

export const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead ref={ref} className={cn("border-b border-border bg-table-header", className)} {...props} />
));
TableHeader.displayName = "TableHeader";

export const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn("[&_tr:last-child]:border-0", className)} {...props} />
));
TableBody.displayName = "TableBody";

export const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ className, ...props }, ref) => (
  <tr
    ref={ref}
    className={cn("border-b border-border transition-colors hover:bg-table-row-hover", className)}
    {...props}
  />
));
TableRow.displayName = "TableRow";

export const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    className={cn(
      "h-[var(--table-header-h)] px-3 text-left align-middle text-dense font-medium text-muted-foreground",
      className,
    )}
    {...props}
  />
));
TableHead.displayName = "TableHead";

export const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn("px-3 py-[var(--table-cell-py)] align-middle", className)}
    {...props}
  />
));
TableCell.displayName = "TableCell";
