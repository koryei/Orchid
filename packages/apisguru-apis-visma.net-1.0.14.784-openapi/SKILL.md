---
name: apisguru-apis-visma-net-1-0-14-784-openapi
description: Call the Visma.net.ERP.SalesOrders.Api API (version 1.0.14.784, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-visma.net-1.0.14.784-openapi. Use when a task mentions Visma.net.ERP.SalesOrders.Api or operations such as CustomersGetList, CustomersGetCustomerLocationListcustomerIdlocations, InventoryGetList.
---

# Visma.net.ERP.SalesOrders.Api

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Visma.net.ERP.SalesOrders.Api API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-visma.net-1.0.14.784-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-visma.net-1.0.14.784-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (19)

- `CustomersGetList` — `GET /api/v3/Customers`: Gets a list of customers
- `CustomersGetCustomerLocationListcustomerIdlocations` — `GET /api/v3/Customers/{customerId}/locations`: Gets a list of locations for the specified customer
- `InventoryGetList` — `GET /api/v3/Inventory`: Gets an inventory summary for inventory items.
- `SalesOrdersGetList` — `GET /api/v3/SalesOrders`: Gets a paged list with sales orders of any type
- `SalesOrdersCreateNewItem` — `POST /api/v3/SalesOrders`: Adds a new sales order to the system
- `SalesOrdersGetListtype` — `GET /api/v3/SalesOrders/{type}`: Gets a paged list with sales orders of a specific type
- `SalesOrdersGetItemAsynctypeorderId` — `GET /api/v3/SalesOrders/{type}/{orderId}`: Gets information about a single sales order
- `SalesOrdersDeletetypeorderId` — `DELETE /api/v3/SalesOrders/{type}/{orderId}`: Delete an existing sales order
- `SalesOrdersPatchtypeorderId` — `PATCH /api/v3/SalesOrders/{type}/{orderId}`: Make modifications to an existing sales order
- `SalesOrdersGetItemCommissionstypeorderIdcommissions` — `GET /api/v3/SalesOrders/{type}/{orderId}/commissions`: Gets commission information for a single sales order
- `SalesOrdersGetItemDiscountstypeorderIddiscounts` — `GET /api/v3/SalesOrders/{type}/{orderId}/discounts`: Gets discount details information for a single sales order
- `SalesOrdersGetItemLinestypeorderIdlines` — `GET /api/v3/SalesOrders/{type}/{orderId}/lines`: Gets sales order lines for a single sales order
- `SalesOrdersAddLinestypeorderIdlines` — `POST /api/v3/SalesOrders/{type}/{orderId}/lines`: Adds new lines to a existing sales order in the system
- `SalesOrdersDeleteLinestypeorderIdlines` — `DELETE /api/v3/SalesOrders/{type}/{orderId}/lines`: Delete lines from an existing sales order
- `SalesOrdersPatchLinestypeorderIdlines` — `PATCH /api/v3/SalesOrders/{type}/{orderId}/lines`: Make modifications to an existing sales order lines
- `SalesOrdersGetItemLinetypeorderIdlineslineId` — `GET /api/v3/SalesOrders/{type}/{orderId}/lines/{lineId}`: Gets a specific sales order line for a single sales order
- `SalesOrdersGetItemRotRuttypeorderIdrotrut` — `GET /api/v3/SalesOrders/{type}/{orderId}/rotrut`: Gets ROT/RUT information for a single sales order
- `SalesOrdersGetSalesOrderShipmenttypeorderIdshipment` — `GET /api/v3/SalesOrders/{type}/{orderId}/shipment`: Gets shipment information for a single sales order
- `SalesOrdersGetItemTaxtypeorderIdtax` — `GET /api/v3/SalesOrders/{type}/{orderId}/tax`: Gets tax information for a single sales order

## Verify

Run `bun test` inside `packages/apisguru-apis-visma.net-1.0.14.784-openapi/`.
