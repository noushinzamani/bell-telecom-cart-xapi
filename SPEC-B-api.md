# SPEC-B-api.md

Base path: `/v1`

## Auth
Out of scope. Customer is passed by header for simplicity.

Header:
- `x-customer-id: string` (required)

## Models
### Cart
{
  "id": "string",
  "customerId": "string",
  "items": [
    {
      "id": "string",
      "sku": "string",
      "name": "string",
      "qty": number,
      "unitPrice": { "amount": number, "currency": "CAD" },
      "lineTotal": { "amount": number, "currency": "CAD" },
      "meta": { "type": "DEVICE|PLAN|ADDON" }
    }
  ],
  "totals": {
    "subtotal": { "amount": number, "currency": "CAD" },
    "tax": { "amount": number, "currency": "CAD" },
    "total": { "amount": number, "currency": "CAD" }
  },
  "sfContext": {
    "cartId": "string",
    "expiresAt": "ISO-8601"
  }
}

## Endpoints

### GET /v1/cart
Returns the current cart (creates empty if none).

Responses:
- 200 Cart

### POST /v1/cart/items
Adds or merges an item by SKU.

Body:
{
  "sku": "string",
  "qty": number
}

Responses:
- 200 Cart
- 400 invalid body

### PATCH /v1/cart/items/:itemId
Updates quantity. qty=0 removes.

Body:
{ "qty": number }

Responses:
- 200 Cart
- 404 item not found
- 400 invalid qty

### DELETE /v1/cart/items/:itemId
Removes item.

Responses:
- 200 Cart
- 404 item not found

### DELETE /v1/cart
Clears cart.

Responses:
- 200 Cart (empty)
