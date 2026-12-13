---
name: apisguru-apis-apideck-com-pos-10-0-0-openapi
description: Call the POS API API (version 10.0.0, 46 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apideck.com-pos-10.0.0-openapi. Use when a task mentions POS API or operations such as itemsAll, itemsAdd, itemsOne.
---

# POS API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the POS API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apideck.com-pos-10.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apideck.com-pos-10.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://unify.apideck.com`.
4. Authentication: API key (`apiKey`).

## Operations (25 of 46 shown)

- `itemsAll` — `GET /pos/items`: List Items
- `itemsAdd` — `POST /pos/items`: Create Item
- `itemsOne` — `GET /pos/items/{id}`: Get Item
- `itemsDelete` — `DELETE /pos/items/{id}`: Delete Item
- `itemsUpdate` — `PATCH /pos/items/{id}`: Update Item
- `locationsAll` — `GET /pos/locations`: List Locations
- `locationsAdd` — `POST /pos/locations`: Create Location
- `locationsOne` — `GET /pos/locations/{id}`: Get Location
- `locationsDelete` — `DELETE /pos/locations/{id}`: Delete Location
- `locationsUpdate` — `PATCH /pos/locations/{id}`: Update Location
- `merchantsAll` — `GET /pos/merchants`: List Merchants
- `merchantsAdd` — `POST /pos/merchants`: Create Merchant
- `merchantsOne` — `GET /pos/merchants/{id}`: Get Merchant
- `merchantsDelete` — `DELETE /pos/merchants/{id}`: Delete Merchant
- `merchantsUpdate` — `PATCH /pos/merchants/{id}`: Update Merchant
- `modifierGroupsAll` — `GET /pos/modifier-groups`: List Modifier Groups
- `modifierGroupsAdd` — `POST /pos/modifier-groups`: Create Modifier Group
- `modifierGroupsOne` — `GET /pos/modifier-groups/{id}`: Get Modifier Group
- `modifierGroupsDelete` — `DELETE /pos/modifier-groups/{id}`: Delete Modifier Group
- `modifierGroupsUpdate` — `PATCH /pos/modifier-groups/{id}`: Update Modifier Group
- `modifiersAll` — `GET /pos/modifiers`: List Modifiers
- `modifiersAdd` — `POST /pos/modifiers`: Create Modifier
- `modifiersOne` — `GET /pos/modifiers/{id}`: Get Modifier
- `modifiersDelete` — `DELETE /pos/modifiers/{id}`: Delete Modifier
- `modifiersUpdate` — `PATCH /pos/modifiers/{id}`: Update Modifier

## Verify

Run `bun test` inside `packages/apisguru-apis-apideck.com-pos-10.0.0-openapi/`.
