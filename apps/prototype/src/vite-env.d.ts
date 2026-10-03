/* eslint-disable @typescript-eslint/no-explicit-any */
/// <reference types="vite/client" />

declare module "react-big-calendar" {
  import type { ComponentType, ReactNode } from "react";
  export type View = "month" | "week" | "work_week" | "day" | "agenda";
  export interface CalendarProps<TEvent = any, TResource = any> {
    localizer: any;
    events?: TEvent[];
    startAccessor?: string | ((event: TEvent) => Date);
    endAccessor?: string | ((event: TEvent) => Date);
    titleAccessor?: string | ((event: TEvent) => ReactNode);
    resources?: TResource[];
    resourceIdAccessor?: string | ((resource: TResource) => any);
    resourceTitleAccessor?: string | ((resource: TResource) => ReactNode);
    view?: View;
    onView?: (view: View) => void;
    date?: Date;
    onNavigate?: (date: Date) => void;
    views?: View[] | Record<string, any>;
    messages?: Record<string, any>;
    popup?: boolean;
    onSelectEvent?: (event: TEvent, e: any) => void;
    eventPropGetter?: (
      event: TEvent,
      start: Date,
      end: Date,
      isSelected: boolean,
    ) => { className?: string; style?: React.CSSProperties };
    min?: Date;
    max?: Date;
    scrollToTime?: Date;
    formats?: Record<string, any>;
    style?: React.CSSProperties;
    className?: string;
  }
  export const Calendar: ComponentType<CalendarProps<any, any>>;
  export function dateFnsLocalizer(config: any): any;
}

declare module "write-excel-file" {
  export default function writeXlsxFile(data: any, options: any): Promise<void>;
}
