---
name: apisguru-apis-cloud-elements-com-ecwid-api-v2-swagger
description: Call the ecwid API (version api-v2, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger. Use when a task mentions ecwid, Cloud Elements eCommerce, or operations such as getCustomers, getOrders, getProducts, createBulkDownload or getPing.
---

# ecwid

<!-- orchid-docs: baseline -->

## When to use this

Use this package when you need to talk to the ecwid eCommerce API exposed through Cloud Elements, and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

Trigger phrases that should bring you here:

- "List the customers in my Ecwid store" or "find a customer by email" → `getCustomers` (`GET /customers`, CEQL `where`).
- "Create / update / delete a customer" → `createCustomer`, `updateCustomerById`, `deleteCustomerById`.
- "Show the orders of customer 15693430" → `getCustomersOrders` (`GET /customers/{id}/orders`).
- "List orders", "find orders from last week", "mark order 12 as shipped" → `getOrders`, `getOrderById`, `updateOrderById` (the `action` query can `cancel`, `reopen` or `close`).
- "What did order 12 pay, and what was refunded?" → `getOrdersPayments`, `getOrdersRefunds`.
- "List products", "create a product", "change a product price or stock" → `getProducts`, `createProduct`, `updateProductById`, `deleteProductById`.
- "Which objects does this element expose, and what fields do they have?" → `getObjects`, `getObjectsObjectNameMetadata`, `getObjectsObjectNameDocs`.
- "Export everything to a file" or "import a file in bulk" → `createBulkDownload`, `createBulkQuery`, `createBulkByObjectName`, then `getBulkStatus`, `getBulkErrors` and `getBulkByObjectName`.
- "Is the Ecwid element alive?" → `getPing` (`GET /ping`).
- "Work with an object that has no dedicated method" → the generic family `getByObjectName`, `getObjectNameByObjectId`, `getObjectNameByChildObjectName` and their create/update/delete siblings.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id). `new OrchidClient(options)` or `createClient(options)` gives you one typed method per operation.
2. MCP: the tools live in `packages/apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema; `createMcpServer(client)` returns a server with `listTools()` and `callTool(name, input)`.
3. Base URL: `https://api.cloud-elements.com/elements/api-v2` (override with `baseUrl`).
4. Authentication: every operation declares an `Authorization` header of the form `Element <token>, User <user secret>`. Pass `elementToken` and `userSecret` (or a ready-made `authorization` string). An OAuth token endpoint can be configured with `oauthTokenUrl` and its companions instead.

MCP tool names are short handles for the same operations, for example `customers_list`, `orders_get`, `products_update`, `bulk_download`, `objects_metadata` and `ping`.

## Operations

All 42 operations are in `SDK_ENDPOINTS` and in `MCP_TOOLS`. They cover:

- `bulk` (8): download, jobs, query, cancel, errors, status, results, upload.
- `customers` (6): list, create, get, update, delete, and the orders of a customer.
- `orders` (7): list, create, get, update, delete, payments, refunds.
- `products` (5): list, create, get, update, delete.
- `objects` (3): list objects, object docs, object metadata.
- `ping` (1): a heartbeat check.
- generic `{objectName}` (12): search, create, get, update, replace and delete for an object, a child object, and a grandchild object.

## Verify

Run `bun test` inside `packages/apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger/`.
