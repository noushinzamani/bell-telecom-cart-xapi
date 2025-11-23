import { describe, it, expect } from "vitest";
import { FakeClock } from "../src/utils/clock.js";
import { InMemoryCartStore } from "../src/store/inMemoryCartStore.js";
import { InMemorySalesforceCartClient } from "../src/clients/salesforceCartClient.js";
import { CartService } from "../src/services/cartService.js";

describe("CartService critical paths", () => {
  it("creates empty cart on first get", () => {
    const clock = new FakeClock();
    const store = new InMemoryCartStore();
    const sf = new InMemorySalesforceCartClient(clock, 10_000);
    const svc = new CartService(store, sf, clock);

    const cart = svc.getCart("cust1");
    expect(cart.items).toHaveLength(0);
    expect(cart.customerId).toBe("cust1");
  });

  it("addItem merges by SKU idempotently", () => {
    const clock = new FakeClock();
    const store = new InMemoryCartStore();
    const sf = new InMemorySalesforceCartClient(clock, 10_000);
    const svc = new CartService(store, sf, clock);

    svc.addItem("cust1", "PLAN-5G-50GB", 1);
    const cart2 = svc.addItem("cust1", "PLAN-5G-50GB", 2);

    expect(cart2.items).toHaveLength(1);
    expect(cart2.items[0].qty).toBe(3);
  });

  it("rehydrates SF cart after expiry", () => {
    const clock = new FakeClock();
    const store = new InMemoryCartStore();
    const sf = new InMemorySalesforceCartClient(clock, 1000);
    const svc = new CartService(store, sf, clock);

    svc.addItem("cust1", "PLAN-5G-50GB", 1);
    const before = svc.getCart("cust1");

    clock.advanceMs(1001); // expire SF context

    const after = svc.getCart("cust1");
    expect(after.sfContext.cartId).not.toBe(before.sfContext.cartId);
    expect(after.items).toHaveLength(1);
    expect(after.items[0].sku).toBe("PLAN-5G-50GB");
  });

  it("totals look correct-ish", () => {
    const clock = new FakeClock();
    const store = new InMemoryCartStore();
    const sf = new InMemorySalesforceCartClient(clock, 10_000);
    const svc = new CartService(store, sf, clock);

    const c = svc.addItem("cust1", "ADDON-ROAMING-DAYPASS", 2);
    expect(c.totals.subtotal.amount).toBe(2400);
    expect(c.totals.total.amount).toBeGreaterThan(2400);
  });
});
