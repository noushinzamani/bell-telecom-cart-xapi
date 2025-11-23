export type Currency = "CAD";

export interface Money {
  amount: number; // cents
  currency: Currency;
}

export const cad = (cents: number): Money => ({
  amount: cents,
  currency: "CAD"
});

export const addMoney = (a: Money, b: Money): Money => {
  if (a.currency !== b.currency) throw new Error("Currency mismatch");
  return cad(a.amount + b.amount);
};

export const mulMoney = (m: Money, qty: number): Money =>
  cad(m.amount * qty);

export const toDollars = (m: Money): number =>
  Math.round(m.amount) / 100;
