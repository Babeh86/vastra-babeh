export enum ModuleId {
  Sales = "sales",
  Purchase = "purchase",
  Procurement = "procurement",
  Inventory = "inventory",
  SupplyChain = "supplyChain",
  Finance = "finance",
  Quality = "quality",
  Hr = "hr",
  Performance = "performance",
  Documents = "documents",
  Manufacturing = "manufacturing",
}

export interface ModuleManifest {
  id: ModuleId;
  name: string;
  version: string;
}
