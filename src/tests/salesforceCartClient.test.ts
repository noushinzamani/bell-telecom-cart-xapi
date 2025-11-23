import { describe, it, expect } from "vitest";
import { FakeClock } from "../src/utils/clock.js";
import { InMemorySalesforceCartClient } from "../src/clients/salesforceCartClient.js";
import { ExpiredCartError } from "../src/utils/errors.js";

describe("InMemorySalesforceCartClient expiry", () => {
  it("expires a cart after TTL", () => {
    const clock = new FakeClock();
    const sf = new InMemorySalesforceCartClient(clock, 1000);

    const cart = sf.createCartContext("cust1");
    expect(sf.getCart(cart.id).id).toBe(cart.id);

    clock.advanceMs(1001);
    expect(() => sf.getCart(cart.id)).toThrow(ExpiredCartError);
  });

  it("refreshes expiry on write", () => {
    const clock = new FakeClock();
    const sf = new InMemorySalesforceCartClient(clock, 1000);

    const cart = sf.createCartContext("cust1");

    clock.advanceMs(800);
    sf.upsertItem(cart.id, "PLAN-5G-50GB", 1); // refresh
    clock.advanceMs(800);

    // still valid because refreshed
    expect(sf.getCart(cart.id).items.length).toBe(1);
  });
});
