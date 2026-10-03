import type { ReactNode } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { Input } from "../input";
import { Select } from "../select";

export type ListFilterOption = {
  value: string;
  label: string;
};

export type ListFilterSelect = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  options: ListFilterOption[];
  className?: string;
  disabled?: boolean;
};

export type ListFilterBarProps = {
  search: {
    value: string;
    onChange: (value: string) => void;
    placeholder: string;
    className?: string;
  };
  filters?: ListFilterSelect[];
  /** Feature-owned controls rendered before the generic selects (e.g. an
      org-unit or branch picker that needs its own query). */
  leading?: ReactNode;
  extra?: ReactNode;
};

// Compact filter row shared by global list pages. Consumers still own state
// and query wiring; the primitive owns the layout, the search-icon input, and
// the Select shape so every listing page renders the same visual row.
export function ListFilterBar({ search, filters, leading, extra }: ListFilterBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <MagnifyingGlass
          size={14}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          placeholder={search.placeholder}
          className={`${search.className ?? "w-56"} pl-8`}
          value={search.value}
          onChange={(e) => search.onChange(e.target.value)}
        />
      </div>

      {leading}

      {filters?.map((filter) => (
        <Select
          key={filter.id}
          className={filter.className ?? "w-44"}
          value={filter.value}
          onChange={(e) => filter.onChange(e.target.value)}
          disabled={filter.disabled}
        >
          {filter.options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </Select>
      ))}

      {extra}
    </div>
  );
}
