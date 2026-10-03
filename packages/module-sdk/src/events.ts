import type { ModuleId } from "./module";

export interface ModuleEvent<T = unknown> {
  type: string;
  sourceModule: ModuleId;
  payload: T;
  timestamp: string;
}
