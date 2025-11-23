import { Clock } from "../utils/clock.js";
import { ExpiredCartError, NotFoundError } from "../utils/errors.js";
import { getCatalogItem } from "../domain/telecomCatalog.js";

export interface SalesforceCartItem {
  id: string;
  sku: string;
  qty: number;
}

export interface SalesforceCart {
  id: string;
  customerId: string;
  items: SalesforceCartItem[];
  expiresAt: Date;
}

export interface SalesforceCartClient {
  createCartContext(customerId: string): SalesforceCart;
  getCart(cartId: string): SalesforceCart;
  upsertItem(cartId: string, sku: string, qty: number): SalesforceCart;
  removeItem(cartId: string, itemId: string): SalesforceCart;
  clearCart(cartId: string): SalesforceCart;
}

export class InMemorySalesforceCartClient implements SalesforceCartClient {
  private carts = new Map<string, SalesforceCart>();

  constructor(
    private clock: Clock,
    private ttlMs = 15 * 60 * 1000 // 15 minutes
  ) {}

  createCartContext(customerId: string): SalesforceCart {
    const id = `sf_${crypto.randomUUID()}`;
    const cart: SalesforceCart = {
      id,
      customerId,
      items: [],
      expiresAt: new Date(this.clock.now().getTime() + this.ttlMs)
    };
    this.carts.set(id, cart);
    return cart;
  }

  getCart(cartId: string): SalesforceCart {
    const cart = this.carts.get(cartId);
    if (!cart) throw new NotFoundError("Salesforce cart not found");
    if (this.isExpired(cart)) throw new ExpiredCartError();
    return cart;
  }

  upsertItem(cartId: string, sku: string, qty: number): SalesforceCart {
    const cart = this.getCart(cartId);
    if (!getCatalogItem(sku)) {
      throw new NotFoundError(`Unknown SKU: ${sku}`);
    }

    const existing = cart.items.find(i => i.sku === sku);
    if (existing) {
      existing.qty = qty;
    } else {
      cart.items.push({ id: `sfi_${crypto.randomUUID()}`, sku, qty });
    }
    this.refresh(cart);
    return cart;
  }

  removeItem(cartId: string, itemId: string): SalesforceCart {
    const cart = this.getCart(cartId);
    const before = cart.items.length;
    cart.items = cart.items.filter(i => i.id !== itemId);
    if (cart.items.length === before) {
      throw new NotFoundError("Item not found in Salesforce cart");
    }
    this.refresh(cart);
    return cart;
  }

  clearCart(cartId: string): SalesforceCart {
    const cart = this.getCart(cartId);
    cart.items = [];
    this.refresh(cart);
    return cart;
  }

  private isExpired(cart: SalesforceCart) {
    return this.clock.now().getTime() > cart.expiresAt.getTime();
  }

  private refresh(cart: SalesforceCart) {
    cart.expiresAt = new Date(this.clock.now().getTime() + this.ttlMs);
    this.carts.set(cart.id, cart);
  }
}
