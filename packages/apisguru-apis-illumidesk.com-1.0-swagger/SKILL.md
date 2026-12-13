---
name: apisguru-apis-illumidesk-com-1-0-swagger
description: Call the IllumiDesk API (version 1.0, 144 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-illumidesk.com-1.0-swagger. Use when a task mentions IllumiDesk or operations such as authjwt-token-auth, authjwt-token-refresh, authjwt-token-verify.
---

# IllumiDesk

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the IllumiDesk API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-illumidesk.com-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-illumidesk.com-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.illumidesk.com`.
4. Authentication: API key (`jwt`).

## Operations (25 of 144 shown)

- `authjwt-token-auth` — `POST /auth/jwt-token-auth/`: Create JSON Web Token (JWT)
- `authjwt-token-refresh` — `POST /auth/jwt-token-refresh/`: Refresh a JSON Web Token (JWT)
- `authjwt-token-verify` — `POST /auth/jwt-token-verify/`: Validate JSON Web Token (JWT)
- `oauthlogin` — `GET /auth/login/{provider}/`
- `authregister` — `POST /auth/register/`: Register a user
- `me` — `GET /v1/me`: A convenience endpoint that is equivalent to GET /v1/users/profiles/ /
- `serversoptionssizeslist` — `GET /v1/servers/options/server-size/`: Retrieve available server sizes
- `serversoptionsserversizecreate` — `POST /v1/servers/options/server-size/`: Create a new server size item
- `serversoptionsresourcesread` — `GET /v1/servers/options/server-size/{size}/`: Get a server size by id
- `serversoptionsserversizereplace` — `PUT /v1/servers/options/server-size/{size}/`: Replace a server size by id
- `serversoptionsserversizedelete` — `DELETE /v1/servers/options/server-size/{size}/`: Delete a server size by id
- `serversoptionsserversizeupdate` — `PATCH /v1/servers/options/server-size/{size}/`: Update a server size by id
- `teamslist` — `GET /v1/teams/`: Get teams
- `teamscreate` — `POST /v1/teams/`: Create a new team
- `teamsread` — `GET /v1/teams/{team}/`: Get a team
- `teamsreplace` — `PUT /v1/teams/{team}/`: Replace a team
- `teamsdelete` — `DELETE /v1/teams/{team}/`: Delete a team
- `teamsupdate` — `PATCH /v1/teams/{team}/`: Update a team
- `teamsbillinginvoiceslist` — `GET /v1/teams/{team}/billing/invoices/`: Get team invoices
- `teamsbillinginvoicesread` — `GET /v1/teams/{team}/billing/invoices/{id}/`: Get an invoice
- `teamsbillinginvoiceitemslist` — `GET /v1/teams/{team}/billing/invoices/{invoice_id}/invoice-items/`: Get team invoice items for a given invoice.
- `teamsbillinginvoiceitemsread` — `GET /v1/teams/{team}/billing/invoices/{invoice_id}/invoice-items/{id}`: Get a specific team InvoiceItem.
- `teamsbillingsubscriptionslist` — `GET /v1/teams/{team}/billing/subscriptions/`: Get active team subscriptons
- `teamsbillingsubscriptionscreate` — `POST /v1/teams/{team}/billing/subscriptions/`: Create a new team subscription
- `teamsbillingsubscriptionsread` — `GET /v1/teams/{team}/billing/subscriptions/{id}/`: Get team subscriptions

## Verify

Run `bun test` inside `packages/apisguru-apis-illumidesk.com-1.0-swagger/`.
