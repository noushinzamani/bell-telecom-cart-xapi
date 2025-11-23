import { Money, cad } from "./money.js";

export type SkuType = "DEVICE" | "PLAN" | "ADDON";

export interface CatalogItem {
  sku: string;
  name: string;
  unitPrice: Money; // cents CAD
  type: SkuType;
  taxable: boolean;
}

const CATALOG: Record<string, CatalogItem> = {
  "IPHONE15-128-BLK": {
    sku: "IPHONE15-128-BLK",
    name: "iPhone 15 128GB Black",
    unitPrice: cad(99900),
    type: "DEVICE",
    taxable: true
  },
  "PLAN-5G-50GB": {
    sku: "PLAN-5G-50GB",
    name: "5G Plan 50GB",
    unitPrice: cad(6000),
    type: "PLAN",
    taxable: false
  },
  "ADDON-ROAMING-DAYPASS": {
    sku: "ADDON-ROAMING-DAYPASS",
    name: "Roaming Day Pass",
    unitPrice: cad(1200),
    type: "ADDON",
    taxable: true
  }
};

export const getCatalogItem = (sku: string): CatalogItem | null =>
  CATALOG[sku] ?? null;
