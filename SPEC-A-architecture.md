# SPEC-A-architecture.md

## Goal
Thin Experience API for a telecom cart that sits on top of a non-persistent Salesforce cart context.
No real SF calls. Provide a SalesforceCartClient test double with realistic behavior including expiry.

## Core idea
Salesforce cart context is ephemeral. Our Experience API provides:
- stable REST contracts for web/mobile
- normalization of SF cart into a telecom-friendly shape
- in-memory mapping from `customerId` to a Salesforce cart context

## Layers

### 1) Routes / Controllers (src/routes)
- Parse HTTP request
- Validate basic inputs
- Delegate to CartService
- Convert errors to HTTP responses
- No business logic.

### 2) Service (src/services/cartService.ts)
- Orchestrates use cases:
  - getCart(customerId)
  - addItem(customerId, sku, qty)
  - updateItem(customerId, itemId, qty)
  - removeItem(customerId, itemId)
  - clearCart(customerId)
- Handles SF cart expiry by:
  - detecting expired contexts
  - rehydrating a fresh SF cart
  - reapplying existing items from Experience store
- Ensures idempotency:
  - addItem merges by sku
  - updateItem with same qty is no-op

### 3) Domain (src/domain)
- Pure functions and types:
  - Cart, CartItem, totals
  - Money helpers
  - TelecomCatalog: mock pricing/rules per SKU.

### 4) Clients (src/clients)
#### SalesforceCartClient test double
- createCartContext(customerId)
- getCart(cartId)
- upsertItem(cartId, sku, qty)
- removeItem(cartId, itemId)
- clearCart(cartId)
- Behavior:
  - Context expires after TTL (default 15 min).
  - Any write refreshes TTL.
  - On expiry, reads throw ExpiredCartError.

### 5) Store (src/store)
- InMemoryCartStore:
  - holds stable Experience cart per customerId
  - holds sfCartId + lastSeenExpiry
- Used to rehydrate after SF expiry.

## Data flow (happy path)
Client → CartRoutes → CartService → (1) InMemoryCartStore (stable copy)
→ (2) SalesforceCartClient (ephemeral context)
→ normalize → response.

## Error strategy
- Domain & client throw typed errors.
- Routes map them:
  - NotFound → 404
  - Validation → 400
  - ExpiredCart → 409 with recovery message
  - Unexpected → 500
