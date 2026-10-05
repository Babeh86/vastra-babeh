import { priceRequestHandlers, quotationHandlers } from "./quotations.mock";

export function salesHandlers(base: string) {
  return [...quotationHandlers(base), ...priceRequestHandlers(base)];
}
