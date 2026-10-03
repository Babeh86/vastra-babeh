import type { ModuleId } from "./module";

export interface Entitlement {
  moduleId: ModuleId;
  planTier: string;
  enabled: boolean;
}
