import { Router, Request, Response } from "express";
import { z } from "zod";
import { CartService } from "../services/cartService.js";
import { AppError } from "../utils/errors.js";

export const cartRoutes = (service: CartService) => {
  const r = Router();

  const requireCustomer = (req: Request) => {
    const id = req.header("x-customer-id");
    if (!id) throw new AppError("Missing x-customer-id header", 400, "MISSING_CUSTOMER");
    return id;
  };

  r.get("/cart", (req, res) => handle(res, () => {
    const customerId = requireCustomer(req);
    return service.getCart(customerId);
  }));

  r.post("/cart/items", (req, res) => handle(res, () => {
    const customerId = requireCustomer(req);
    const body = z.object({
      sku: z.string().min(1),
      qty: z.number().int()
    }).parse(req.body);
    return service.addItem(customerId, body.sku, body.qty);
  }));

  r.patch("/cart/items/:itemId", (req, res) => handle(res, () => {
    const customerId = requireCustomer(req);
    const body = z.object({ qty: z.number().int() }).parse(req.body);
    return service.updateItem(customerId, req.params.itemId, body.qty);
  }));

  r.delete("/cart/items/:itemId", (req, res) => handle(res, () => {
    const customerId = requireCustomer(req);
    return service.removeItem(customerId, req.params.itemId);
  }));

  r.delete("/cart", (req, res) => handle(res, () => {
    const customerId = requireCustomer(req);
    return service.clearCart(customerId);
  }));

  return r;
};

function handle(res: Response, fn: () => any) {
  try {
    res.json(fn());
  } catch (e: any) {
    if (e instanceof AppError) {
      res.status(e.status).json({ error: e.code, message: e.message });
    } else if (e?.name === "ZodError") {
      res.status(400).json({ error: "VALIDATION_ERROR", details: e.errors });
    } else {
      res.status(500).json({ error: "INTERNAL_ERROR", message: "Unexpected error" });
    }
  }
}
