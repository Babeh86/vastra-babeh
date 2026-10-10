import { priceRequestHandlers, quotationHandlers } from "./quotations.mock";
import { deliveryHandlers, orderHandlers, returnHandlers } from "./orders.mock";
import { estimateHandlers } from "./estimates.mock";
import { registerSalesInUse } from "./in-use";

export function salesHandlers(base: string) {
  registerSalesInUse(base);
  return [...quotationHandlers(base), ...priceRequestHandlers(base), ...orderHandlers(base), ...deliveryHandlers(base), ...returnHandlers(base), ...estimateHandlers(base)];
}
