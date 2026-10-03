import type { ModuleId } from "./module";

export interface ModuleRoute {
  path: string;
  moduleId: ModuleId;
  label: string;
}
