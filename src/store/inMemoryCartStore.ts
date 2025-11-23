import { CartItem } from "../domain/cart.js";

export interface ExperienceCartRecord {
  experienceCartId: string;
  customerId: string;
  sfCartId: string;
  sfExpiresAt: Date;
  items: CartItem[]; // stable copy to rehydrate after sf expiry
}

export class InMemoryCartStore {
  private byCustomer = new Map<string, ExperienceCartRecord>();

  get(customerId: string) {
    return this.byCustomer.get(customerId) ?? null;
  }

  set(rec: ExperienceCartRecord) {
    this.byCustomer.set(rec.customerId, rec);
  }

  clear(customerId: string) {
    this.byCustomer.delete(customerId);
  }
}
