---
name: apisguru-apis-googleapis-com-reseller-v1-openapi
description: Call the Google Workspace Reseller API API (version v1, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-reseller-v1-openapi. Use when a task mentions Google Workspace Reseller API or operations such as reseller.customers.insert, reseller.customers.get, reseller.customers.update.
---

# Google Workspace Reseller API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google Workspace Reseller API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-reseller-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-reseller-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://reseller.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (17)

- `reseller.customers.insert` — `POST /apps/reseller/v1/customers`: Orders a new customer's account.
- `reseller.customers.get` — `GET /apps/reseller/v1/customers/{customerId}`: Gets a customer account.
- `reseller.customers.update` — `PUT /apps/reseller/v1/customers/{customerId}`: Updates a customer account's settings.
- `reseller.customers.patch` — `PATCH /apps/reseller/v1/customers/{customerId}`: Updates a customer account's settings.
- `reseller.subscriptions.insert` — `POST /apps/reseller/v1/customers/{customerId}/subscriptions`: Creates or transfer a subscription.
- `reseller.subscriptions.get` — `GET /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}`: Gets a specific subscription.
- `reseller.subscriptions.delete` — `DELETE /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}`: Cancels, suspends, or transfers a subscription to direct.
- `reseller.subscriptions.activate` — `POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/activate`: Activates a subscription previously suspended by the reseller.
- `reseller.subscriptions.changePlan` — `POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changePlan`: Updates a subscription plan.
- `reseller.subscriptions.changeRenewalSettings` — `POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changeRenewalSettings`: Updates a user license's renewal settings.
- `reseller.subscriptions.changeSeats` — `POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/changeSeats`: Updates a subscription's user license settings.
- `reseller.subscriptions.startPaidService` — `POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/startPaidService`: Immediately move a 30-day free trial subscription to a paid service subscription.
- `reseller.subscriptions.suspend` — `POST /apps/reseller/v1/customers/{customerId}/subscriptions/{subscriptionId}/suspend`: Suspends an active subscription.
- `reseller.resellernotify.getwatchdetails` — `GET /apps/reseller/v1/resellernotify/getwatchdetails`: Returns all the details of the watch corresponding to the reseller.
- `reseller.resellernotify.register` — `POST /apps/reseller/v1/resellernotify/register`: Registers a Reseller for receiving notifications.
- `reseller.resellernotify.unregister` — `POST /apps/reseller/v1/resellernotify/unregister`: Unregisters a Reseller for receiving notifications.
- `reseller.subscriptions.list` — `GET /apps/reseller/v1/subscriptions`: Lists of subscriptions managed by the reseller.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-reseller-v1-openapi/`.
