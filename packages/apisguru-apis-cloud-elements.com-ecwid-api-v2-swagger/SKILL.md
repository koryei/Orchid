---
name: apisguru-apis-cloud-elements-com-ecwid-api-v2-swagger
description: Call the ecwid API (version api-v2, 42 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger. Use when a task mentions ecwid or operations such as createBulkDownload, getBulkJobs, createBulkQuery.
---

# ecwid

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ecwid API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.cloud-elements.com/elements/api-v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 42 shown)

- `createBulkDownload` — `POST /bulk/download`: Create a new bulk download job (asynchronous)
- `getBulkJobs` — `GET /bulk/jobs`: Fetch all the bulk jobs for an instance
- `createBulkQuery` — `POST /bulk/query`: Create an asynchronous bulk query job.
- `replaceBulkCancel` — `PUT /bulk/{id}/cancel`: Cancel an asynchronous bulk query job.
- `getBulkErrors` — `GET /bulk/{id}/errors`: Retrieve the errors of a bulk job.
- `getBulkStatus` — `GET /bulk/{id}/status`: Retrieve the status of a bulk job.
- `getBulkByObjectName` — `GET /bulk/{id}/{objectName}`: Retrieve the results of an asynchronous bulk query.
- `createBulkByObjectName` — `POST /bulk/{objectName}`: Upload a file of objects to be bulk uploaded to the provider.
- `getCustomers` — `GET /customers`: Find customers in the eCommerce system, using the provided CEQL search expression. If no search…
- `createCustomer` — `POST /customers`: Create a new customer in eCommerce system.With the exception of the 'id' field, the required…
- `getCustomerById` — `GET /customers/{id}`: Retrieve a customer associated with a given ID from the eCommerce system. Specifying a customer…
- `deleteCustomerById` — `DELETE /customers/{id}`: Delete a customer associated with a given ID from your eCommerce system. Specifying a customer…
- `updateCustomerById` — `PATCH /customers/{id}`: Update an customer associated with a given ID in the eCommerce system.The update API uses the…
- `getCustomersOrders` — `GET /customers/{id}/orders`: Find orders in the customer associated with a given ID. If the customer does not exist, an error…
- `getObjects` — `GET /objects`: Get a list of all the available objects.
- `getObjectsObjectNameDocs` — `GET /objects/{objectName}/docs`: Get swagger docs for an object.
- `getObjectsObjectNameMetadata` — `GET /objects/{objectName}/metadata`: Get a list of all the field for an object.
- `getOrders` — `GET /orders`: Find orders in the eCommerce system, using the provided CEQL search expression. If no search…
- `createOrder` — `POST /orders`: Create an order in the eCommerce system.With the exception of the 'id' field, the required fields…
- `getOrderById` — `GET /orders/{id}`: Retrieve an order associated with a given ID from the eCommerce system. Specifying an order with…
- `deleteOrderById` — `DELETE /orders/{id}`: Delete an order associated with a given ID from your eCommerce system. Specifying an order…
- `updateOrderById` — `PATCH /orders/{id}`: Update an order associated with a given ID in the eCommerce system. The update API uses the PATCH…
- `getOrdersPayments` — `GET /orders/{orderId}/payments`: Retrieve the payments in the eCommerce system for the specified order
- `getOrdersRefunds` — `GET /orders/{orderId}/refunds`: Retrieve the refunds in the eCommerce system for the specified order
- `getPing` — `GET /ping`: Ping the Element to confirm that the Hub Element has a heartbeat. If the Element does not have a…

## Verify

Run `bun test` inside `packages/apisguru-apis-cloud-elements.com-ecwid-api-v2-swagger/`.
