import express from "express";
import { cartRoutes } from "./routes/cartRoutes.js";
import { InMemoryCartStore } from "./store/inMemoryCartStore.js";
import { InMemorySalesforceCartClient } from "./clients/salesforceCartClient.js";
import { SystemClock } from "./utils/clock.js";
import { CartService } from "./services/cartService.js";

export const buildApp = () => {
  const app = express();
  app.use(express.json());

  const clock = new SystemClock();
  const store = new InMemoryCartStore();
  const sfClient = new InMemorySalesforceCartClient(clock);
  const cartService = new CartService(store, sfClient, clock);

  app.use("/v1", cartRoutes(cartService));

  app.get("/health", (_, res) => res.json({ ok: true }));

  return app;
};
