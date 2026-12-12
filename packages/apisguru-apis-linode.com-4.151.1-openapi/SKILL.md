---
name: apisguru-apis-linode-com-4-151-1-openapi
description: Call the Linode API API (version 4.151.1, 350 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-linode.com-4.151.1-openapi. Use when a task mentions Linode API or operations such as getAccount, updateAccount, cancelAccount.
---

# Linode API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Linode API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-linode.com-4.151.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-linode.com-4.151.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.linode.com/v4`.
4. Authentication: OAuth 2.0 (`oauth`), HTTP Bearer (`personalAccessToken`).

## Operations (25 of 350 shown)

- `getAccount` — `GET /account`: Account View
- `updateAccount` — `PUT /account`: Account Update
- `cancelAccount` — `POST /account/cancel`: Account Cancel
- `createCreditCard` — `POST /account/credit-card`: Credit Card Add/Edit
- `getEntityTransfers` — `GET /account/entity-transfers`: Entity Transfers List
- `createEntityTransfer` — `POST /account/entity-transfers`: Entity Transfer Create
- `getEntityTransfer` — `GET /account/entity-transfers/{token}`: Entity Transfer View
- `deleteEntityTransfer` — `DELETE /account/entity-transfers/{token}`: Entity Transfer Cancel
- `acceptEntityTransfer` — `POST /account/entity-transfers/{token}/accept`: Entity Transfer Accept
- `getEvents` — `GET /account/events`: Events List
- `getEvent` — `GET /account/events/{eventId}`: Event View
- `eventRead` — `POST /account/events/{eventId}/read`: Event Mark as Read
- `eventSeen` — `POST /account/events/{eventId}/seen`: Event Mark as Seen
- `getInvoices` — `GET /account/invoices`: Invoices List
- `getInvoice` — `GET /account/invoices/{invoiceId}`: Invoice View
- `getInvoiceItems` — `GET /account/invoices/{invoiceId}/items`: Invoice Items List
- `getAccountLogins` — `GET /account/logins`: User Logins List All
- `getAccountLogin` — `GET /account/logins/{loginId}`: Login View
- `getMaintenance` — `GET /account/maintenance`: Maintenance List
- `getNotifications` — `GET /account/notifications`: Notifications List
- `getClients` — `GET /account/oauth-clients`: OAuth Clients List
- `createClient` — `POST /account/oauth-clients`: OAuth Client Create
- `getClient` — `GET /account/oauth-clients/{clientId}`: OAuth Client View
- `updateClient` — `PUT /account/oauth-clients/{clientId}`: OAuth Client Update
- `deleteClient` — `DELETE /account/oauth-clients/{clientId}`: OAuth Client Delete

## Verify

Run `bun test` inside `packages/apisguru-apis-linode.com-4.151.1-openapi/`.
