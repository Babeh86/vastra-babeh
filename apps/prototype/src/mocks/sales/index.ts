import { priceRequestHandlers, quotationHandlers } from "./quotations.mock";
import { deliveryHandlers, orderHandlers, returnHandlers } from "./orders.mock";

export function salesHandlers(base: string) {
  return [...quotationHandlers(base), ...priceRequestHandlers(base), ...orderHandlers(base), ...deliveryHandlers(base), ...returnHandlers(base)];
}
