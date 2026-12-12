---
name: apisguru-apis-voodoomfg-com-2-0-0-swagger
description: Call the Voodoo Manufacturing 3D Print API API (version 2.0.0, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-voodoomfg.com-2.0.0-swagger. Use when a task mentions Voodoo Manufacturing 3D Print API or operations such as GET /materials, GET /model, POST /model.
---

# Voodoo Manufacturing 3D Print API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Voodoo Manufacturing 3D Print API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-voodoomfg.com-2.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-voodoomfg.com-2.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/2`.
4. Authentication: API key (`VoodooManufacturingAPIKey`).

## Operations (11)

- `GET /materials`: Voodoo Manufacturing offers printing in a number of different materials, with different color…
- `GET /model`: Retrieve the models you've created.
- `POST /model`: Models represent 3D design files that you'd like to produce. Creating models is generally the…
- `GET /model/quote`: Get a quote a given model id.
- `GET /model/quote_attrs`: Get a quote for a model with the given attributes.
- `GET /model/{model_id}`: Retrieve a previously created model by its id.
- `GET /order`: Lists all orders.
- `POST /order/confirm`: Confirms an order from a quoteid and submits it to the Voodoo factory.
- `POST /order/create`: Quotes an order and returns a quoteid that is used to confirm the order.
- `POST /order/shipping`: List shipping options and prices for a given shipment.
- `GET /order/{order_id}`: Retrieve a previously created model by its id.

## Verify

Run `bun test` inside `packages/apisguru-apis-voodoomfg.com-2.0.0-swagger/`.
