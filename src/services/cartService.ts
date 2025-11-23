import { InMemoryCartStore } from "../store/inMemoryCartStore.js";
import { SalesforceCartClient } from "../clients/salesforceCartClient.js";
import { Clock } from "../utils/clock.js";
import { ValidationError, NotFoundError, ExpiredCartError } from "../utils/errors.js";
import { Cart, computeTotals, normalizeItem } from "../domain/cart.js";
import { getCatalogItem } from "../domain/telecomCatalog.js";

export class CartService {
  constructor(
    private store: InMemoryCartStore,
    private sf: SalesforceCartClient,
    private clock: Clock
  ) {}

  getCart(customerId: string): Cart {
    let rec = this.store.get(customerId);

    if (!rec) {
      const sfCart = this.sf.createCartContext(customerId);
      rec = {
        experienceCartId: `exp_${crypto.randomUUID()}`,
        customerId,
        sfCartId: sfCart.id,
        sfExpiresAt: sfCart.expiresAt,
        items: []
      };
      this.store.set(rec);
    }

    // Pull SF cart; if expired, recover
    let sfCart;
    try {
      sfCart = this.sf.getCart(rec.sfCartId);
    } catch (e) {
      if (e instanceof ExpiredCartError) {
        sfCart = this.rehydrateSalesforceCart(rec);
      } else {
        throw e;
      }
    }

    // If SF has items but store doesn't (shouldn't happen in our flow),
    // prefer SF and backfill store
    if (sfCart.items.length && rec.items.length === 0) {
      rec.items = this.normalizeFromSf(sfCart);
      rec.sfExpiresAt = sfCart.expiresAt;
      this.store.set(rec);
    }

    return this.toExperienceCart(rec, sfCart.expiresAt);
  }

  addItem(customerId: string, sku: string, qty: number): Cart {
    this.assertQty(qty);
    const catalog = getCatalogItem(sku);
    if (!catalog) throw new NotFoundError(`Unknown SKU: ${sku}`);

    const rec = this.ensureRecord(customerId);
    const current = rec.items.find(i => i.sku === sku);

    const newQty = (current?.qty ?? 0) + qty; // personal touch: additive add-to-cart
    if (current) current.qty = newQty;
    else {
      rec.items.push(normalizeItem({
        id: `exp_i_${crypto.randomUUID()}`,
        catalog,
        qty
      }));
    }

    const sfCart = this.safeSfUpsert(rec, sku, newQty);
    rec.sfCartId = sfCart.id;
    rec.sfExpiresAt = sfCart.expiresAt;
    rec.items = this.normalizeFromSf(sfCart); // keep aligned
    this.store.set(rec);

    return this.toExperienceCart(rec, sfCart.expiresAt);
  }

  updateItem(customerId: string, itemId: string, qty: number): Cart {
    this.assertQty(qty, true);
    const rec = this.ensureRecord(customerId);
    const item = rec.items.find(i => i.id === itemId);
    if (!item) throw new NotFoundError("Item not found");

    if (qty === 0) return this.removeItem(customerId, itemId);

    item.qty = qty;
    const sfCart = this.safeSfUpsert(rec, item.sku, qty);

    rec.sfExpiresAt = sfCart.expiresAt;
    rec.items = this.normalizeFromSf(sfCart);
    this.store.set(rec);

    return this.toExperienceCart(rec, sfCart.expiresAt);
  }

  removeItem(customerId: string, itemId: string): Cart {
    const rec = this.ensureRecord(customerId);
    const item = rec.items.find(i => i.id === itemId);
    if (!item) throw new NotFoundError("Item not found");

    let sfCart;
    try {
      sfCart = this.sf.removeItem(rec.sfCartId, this.findSfItemIdBySku(sfCartIdSafe(rec), item.sku));
    } catch (e) {
      if (e instanceof ExpiredCartError) {
        sfCart = this.rehydrateSalesforceCart(rec);
      } else throw e;
    }

    rec.items = rec.items.filter(i => i.id !== itemId);
    rec.sfExpiresAt = sfCart.expiresAt;
    this.store.set(rec);

    return this.toExperienceCart(rec, sfCart.expiresAt);
  }

  clearCart(customerId: string): Cart {
    const rec = this.ensureRecord(customerId);
    let sfCart;
    try {
      sfCart = this.sf.clearCart(rec.sfCartId);
    } catch (e) {
      if (e instanceof ExpiredCartError) {
        sfCart = this.rehydrateSalesforceCart(rec);
      } else throw e;
    }
    rec.items = [];
    rec.sfExpiresAt = sfCart.expiresAt;
    this.store.set(rec);
    return this.toExperienceCart(rec, sfCart.expiresAt);
  }

   // -------- helpers --------
  private ensureRecord(customerId: string) {
    const existing = this.store.get(customerId);
    if (existing) return existing;

    // create a brand new SF context + empty experience cart record
    const sfCart = this.sf.createCartContext(customerId);

    const rec = {
      experienceCartId: `exp_${crypto.randomUUID()}`,
      customerId,
      sfCartId: sfCart.id,
      sfExpiresAt: sfCart.expiresAt,
      items: []
    };

    this.store.set(rec);
    return rec;
  }

  private assertQty(qty: number, allowZero = false) {
    const ok = Number.isInteger(qty) && qty >= (allowZero ? 0 : 1) && qty <= 99;
    if (!ok) throw new ValidationError("qty must be integer between 1 and 99 (0 allowed for update)");
  }

  private normalizeFromSf(sfCart: { items: { id: string; sku: string; qty: number }[]; }) {
    return sfCart.items.map(sfItem => {
      const catalog = getCatalogItem(sfItem.sku)!;
      return normalizeItem({
        id: this.expIdFromSku(sfItem.sku),
        catalog,
        qty: sfItem.qty
      });
    });
  }

  private expIdFromSku(sku: string) {
    return `exp_${sku}`; // deterministic stable IDs by SKU (personal touch)
  }

  private toExperienceCart(rec: any, sfExpiresAt: Date): Cart {
    const totals = computeTotals(rec.items);
    return {
      id: rec.experienceCartId,
      customerId: rec.customerId,
      items: rec.items,
      totals,
      sfContext: {
        cartId: rec.sfCartId,
        expiresAt: sfExpiresAt.toISOString()
      }
    };
  }

  private safeSfUpsert(rec: any, sku: string, qty: number) {
    try {
      return this.sf.upsertItem(rec.sfCartId, sku, qty);
    } catch (e) {
      if (e instanceof ExpiredCartError) {
        const freshSf = this.rehydrateSalesforceCart(rec);
        return this.sf.upsertItem(freshSf.id, sku, qty);
      }
      throw e;
    }
  }

  private rehydrateSalesforceCart(rec: any) {
    const fresh = this.sf.createCartContext(rec.customerId);
    // reapply stable items
    for (const it of rec.items) {
      this.sf.upsertItem(fresh.id, it.sku, it.qty);
    }
    rec.sfCartId = fresh.id;
    rec.sfExpiresAt = fresh.expiresAt;
    this.store.set(rec);
    return fresh;
  }

  private findSfItemIdBySku(cartId: string, sku: string) {
    const c = this.sf.getCart(cartId);
    const it = c.items.find(i => i.sku === sku);
    if (!it) throw new NotFoundError("Backing SF item not found");
    return it.id;
  }
}

const sfCartIdSafe = (rec: any) => rec.sfCartId as string;
