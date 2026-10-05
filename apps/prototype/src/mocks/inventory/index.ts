import { inventoryHandlers } from "./inventory.mock";
import { transferHandlers } from "./transfers.mock";
import { opnameHandlers } from "./opnames.mock";

export function warehouseHandlers(base: string) {
  return [...inventoryHandlers(base), ...transferHandlers(base), ...opnameHandlers(base)];
}
