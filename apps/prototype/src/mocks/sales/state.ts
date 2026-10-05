/** Koleksi penjualan. Seed quotation & price request dibangun sekali per reset (lihat seed.ts). */
import { createCollection } from "@ozwals/mock-server";
import type { PriceRequestRow, QuotationRow } from "./core";
import { buildSalesSeed, type SalesSeed } from "./seed";

let seeded: SalesSeed | null = null;
const fresh = () => (seeded = buildSalesSeed());
const take = () => seeded ?? fresh();

export const quotations = createCollection<QuotationRow>("sales-quotations", () => fresh().quotations, { searchFields: ["number"], idPrefix: "qt" });
export const priceRequests = createCollection<PriceRequestRow>("sales-price-requests", () => take().priceRequests, { searchFields: ["number", "title"], idPrefix: "prq" });
