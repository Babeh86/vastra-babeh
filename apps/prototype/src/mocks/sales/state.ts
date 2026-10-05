/** Koleksi penjualan. Seed semua dokumen penjualan dibangun sekali per reset (lihat seed.ts). */
import { createCollection } from "@ozwals/mock-server";
import type { PriceRequestRow, QuotationRow } from "./core";
import type { DeliveryRow, SalesOrderRow, SalesReturnRow } from "./orders";
import { buildSalesSeed, type SalesSeed } from "./seed";

let seeded: SalesSeed | null = null;
const fresh = () => (seeded = buildSalesSeed());
const take = () => seeded ?? fresh();

export const quotations = createCollection<QuotationRow>("sales-quotations", () => fresh().quotations, { searchFields: ["number"], idPrefix: "qt" });
export const priceRequests = createCollection<PriceRequestRow>("sales-price-requests", () => take().priceRequests, { searchFields: ["number", "title"], idPrefix: "prq" });
export const orders = createCollection<SalesOrderRow>("sales-orders", () => take().orders, { searchFields: ["number"], idPrefix: "so" });
export const deliveries = createCollection<DeliveryRow>("sales-deliveries", () => take().deliveries, { searchFields: ["number"], idPrefix: "sj" });
export const salesReturns = createCollection<SalesReturnRow>("sales-returns", () => take().returns, { searchFields: ["number"], idPrefix: "rtn" });
