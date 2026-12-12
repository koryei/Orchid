---
name: apisguru-apis-just-eat-co-uk-1-0-0-openapi
description: Call the Just Eat UK API (version 1.0.0, 98 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-just-eat.co.uk-1.0.0-openapi. Use when a task mentions Just Eat UK or operations such as POST /acceptance-requested, PUT /attempted-delivery-query-resolved, GET /checkout/{tenant}/{checkoutId}.
---

# Just Eat UK

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Just Eat UK API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-just-eat.co.uk-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-just-eat.co.uk-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://uk.api.just-eat.io`.
4. Authentication: HTTP Bearer (`Bearer`), API key (`apikey`), HTTP Basic (`basicauth`), OpenID Connect (`justeatadfs`), HTTP Bearer (`restaurantsignupjwt`).

## Operations (25 of 98 shown)

- `POST /acceptance-requested`: Acceptance requested
- `PUT /attempted-delivery-query-resolved`: Attempted delivery query resolved
- `GET /checkout/{tenant}/{checkoutId}`: Get Checkout
- `PATCH /checkout/{tenant}/{checkoutId}`: Update Checkout
- `GET /checkout/{tenant}/{checkoutId}/fulfilment/availabletimes`: Get Available Fulfilment Times
- `GET /consumers/{tenant}`: Get consumers details
- `POST /consumers/{tenant}`: Create consumer
- `GET /consumers/{tenant}/me/communication-preferences`: Get communication preferences
- `GET /consumers/{tenant}/me/communication-preferences/{type}`: Get channel subscriptions for a given consumer's communication preference type
- `PUT /consumers/{tenant}/me/communication-preferences/{type}`: Set only the channel subscriptions for a given consumer's communication preference type
- `POST /consumers/{tenant}/me/communication-preferences/{type}/subscribedChannels/{channel}`: Subscribe to a specific communication preference channel
- `DELETE /consumers/{tenant}/me/communication-preferences/{type}/subscribedChannels/{channel}`: Remove subscription of a specific communication preference channel
- `PUT /delivery-failed`: Delivery Attempt Failed
- `GET /delivery-fees/{tenant}`: Get restaurant delivery fees
- `GET /delivery/estimate`: Get delivery estimate
- `GET /delivery/pools`: Get your delivery pools
- `POST /delivery/pools`: Create a new delivery pool
- `GET /delivery/pools/{deliveryPoolId}`: Get an individual delivery pool
- `PUT /delivery/pools/{deliveryPoolId}`: Replace an existing delivery pool
- `DELETE /delivery/pools/{deliveryPoolId}`: Delete a delivery pool
- `PATCH /delivery/pools/{deliveryPoolId}`: Modify a delivery pool
- `GET /delivery/pools/{deliveryPoolId}/availability/relative`: Get availability for pickup
- `PUT /delivery/pools/{deliveryPoolId}/availability/relative`: Set availability for pickup
- `PUT /delivery/pools/{deliveryPoolId}/hours`: Set the delivery pools daily start and end times
- `PUT /delivery/pools/{deliveryPoolId}/restaurants`: Add restaurants to an existing delivery pool

## Verify

Run `bun test` inside `packages/apisguru-apis-just-eat.co.uk-1.0.0-openapi/`.
