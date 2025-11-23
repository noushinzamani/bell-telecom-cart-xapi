import { Money, addMoney, cad, mulMoney } from "./money.js";
import { CatalogItem } from "./telecomCatalog.js";

export interface CartItem {
  id: string;
  sku: string;
  name: string;
  qty: number;
  unitPrice: Money;
  lineTotal: Money;
  meta: { type: CatalogItem["type"] };
  taxable: boolean;
}

export interface CartTotals {
  subtotal: Money;
  tax: Money;
  total: Money;
}

export interface Cart {
  id: string; // experience cart id
  customerId: string;
  items: CartItem[];
  totals: CartTotals;
  sfContext: {
    cartId: string;
    expiresAt: string; // ISO
  };
}

export const computeTotals = (items: CartItem[]): CartTotals => {
  const subtotal = items.reduce(
    (acc, it) => addMoney(acc, it.lineTotal),
    cad(0)
  );
  const taxRate = 0.14975; // QC-ish, personal touch: realistic for Montreal Bell role
  const tax = items
    .filter(i => i.taxable)
    .reduce((acc, it) => {
      const t = Math.round(it.lineTotal.amount * taxRate);
      return cad(acc.amount + t);
    }, cad(0));
  return { subtotal, tax, total: addMoney(subtotal, tax) };
};

export const normalizeItem = (raw: {
  id: string;
  catalog: CatalogItem;
  qty: number;
}): CartItem => {
  const { id, catalog, qty } = raw;
  const lineTotal = mulMoney(catalog.unitPrice, qty);
  return {
    id,
    sku: catalog.sku,
    name: catalog.name,
    qty,
    unitPrice: catalog.unitPrice,
    lineTotal,
    meta: { type: catalog.type },
    taxable: catalog.taxable
  };
};
