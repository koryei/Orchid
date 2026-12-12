---
name: apisguru-apis-walmart-com-inventory-1-0-0-openapi
description: Call the Inventory Management API (version 1.0.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-walmart.com-inventory-1.0.0-openapi. Use when a task mentions Inventory Management or operations such as updateBulkInventory, getWFSInventory, getMultiNodeInventoryForAllSkuAndAllShipNodes.
---

# Inventory Management

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Inventory Management API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-walmart.com-inventory-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-walmart.com-inventory-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://marketplace.walmartapis.com`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `updateBulkInventory` — `POST /v3/feeds`: Bulk Item Inventory Update
- `getWFSInventory` — `GET /v3/fulfillment/inventory`: WFS Inventory
- `getMultiNodeInventoryForAllSkuAndAllShipNodes` — `GET /v3/inventories`: Multiple Item Inventory for All Ship Nodes
- `getMultiNodeInventoryForSkuAndAllShipnodes` — `GET /v3/inventories/{sku}`: Single Item Inventory by Ship Node
- `updateMultiNodeInventory` — `PUT /v3/inventories/{sku}`: Update Item Inventory per Ship Node
- `getInventory` — `GET /v3/inventory`: Inventory
- `updateInventoryForAnItem` — `PUT /v3/inventory`: Update inventory

## Verify

Run `bun test` inside `packages/apisguru-apis-walmart.com-inventory-1.0.0-openapi/`.
