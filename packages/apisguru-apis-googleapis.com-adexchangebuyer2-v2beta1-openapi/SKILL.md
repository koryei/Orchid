---
name: apisguru-apis-googleapis-com-adexchangebuyer2-v2beta1-openapi
description: Call the Ad Exchange Buyer API II API (version v2beta1, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi. Use when a task mentions Ad Exchange Buyer API II or operations such as adexchangebuyer2.accounts.clients.list, adexchangebuyer2.accounts.clients.create, adexchangebuyer2.accounts.clients.get.
---

# Ad Exchange Buyer API II

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Ad Exchange Buyer API II API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://adexchangebuyer.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 50 shown)

- `adexchangebuyer2.accounts.clients.list` — `GET /v2beta1/accounts/{accountId}/clients`: Lists all the clients for the current sponsor buyer.
- `adexchangebuyer2.accounts.clients.create` — `POST /v2beta1/accounts/{accountId}/clients`: Creates a new client buyer.
- `adexchangebuyer2.accounts.clients.get` — `GET /v2beta1/accounts/{accountId}/clients/{clientAccountId}`: Gets a client buyer with a given client account ID.
- `adexchangebuyer2.accounts.clients.update` — `PUT /v2beta1/accounts/{accountId}/clients/{clientAccountId}`: Updates an existing client buyer.
- `adexchangebuyer2.accounts.clients.invitations.list` — `GET /v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations`: Lists all the client users invitations for a client with a given account ID.
- `adexchangebuyer2.accounts.clients.invitations.create` — `POST /v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations`: Creates and sends out an email invitation to access an Ad Exchange client buyer account.
- `adexchangebuyer2.accounts.clients.invitations.get` — `GET /v2beta1/accounts/{accountId}/clients/{clientAccountId}/invitations/{invitationId}`: Retrieves an existing client user invitation.
- `adexchangebuyer2.accounts.clients.users.list` — `GET /v2beta1/accounts/{accountId}/clients/{clientAccountId}/users`: Lists all the known client users for a specified sponsor buyer account ID.
- `adexchangebuyer2.accounts.clients.users.get` — `GET /v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}`: Retrieves an existing client user.
- `adexchangebuyer2.accounts.clients.users.update` — `PUT /v2beta1/accounts/{accountId}/clients/{clientAccountId}/users/{userId}`: Updates an existing client user.
- `adexchangebuyer2.accounts.creatives.list` — `GET /v2beta1/accounts/{accountId}/creatives`: Lists creatives.
- `adexchangebuyer2.accounts.creatives.create` — `POST /v2beta1/accounts/{accountId}/creatives`: Creates a creative.
- `adexchangebuyer2.accounts.creatives.get` — `GET /v2beta1/accounts/{accountId}/creatives/{creativeId}`: Gets a creative.
- `adexchangebuyer2.accounts.creatives.update` — `PUT /v2beta1/accounts/{accountId}/creatives/{creativeId}`: Updates a creative.
- `adexchangebuyer2.accounts.creatives.dealAssociations.list` — `GET /v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations`: List all creative-deal associations.
- `adexchangebuyer2.accounts.creatives.dealAssociations.add` — `POST /v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:add`: Associate an existing deal with a creative.
- `adexchangebuyer2.accounts.creatives.dealAssociations.remove` — `POST /v2beta1/accounts/{accountId}/creatives/{creativeId}/dealAssociations:remove`: Remove the association between a deal and a creative.
- `adexchangebuyer2.accounts.creatives.stopWatching` — `POST /v2beta1/accounts/{accountId}/creatives/{creativeId}:stopWatching`: Stops watching a creative.
- `adexchangebuyer2.accounts.creatives.watch` — `POST /v2beta1/accounts/{accountId}/creatives/{creativeId}:watch`: Watches a creative.
- `adexchangebuyer2.accounts.finalizedProposals.list` — `GET /v2beta1/accounts/{accountId}/finalizedProposals`: List finalized proposals, regardless if a proposal is being renegotiated.
- `adexchangebuyer2.accounts.finalizedProposals.pause` — `POST /v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:pause`: Update given deals to pause serving.
- `adexchangebuyer2.accounts.finalizedProposals.resume` — `POST /v2beta1/accounts/{accountId}/finalizedProposals/{proposalId}:resume`: Update given deals to resume serving.
- `adexchangebuyer2.accounts.products.list` — `GET /v2beta1/accounts/{accountId}/products`: List all products visible to the buyer (optionally filtered by the specified PQL query).
- `adexchangebuyer2.accounts.products.get` — `GET /v2beta1/accounts/{accountId}/products/{productId}`: Gets the requested product by ID.
- `adexchangebuyer2.accounts.proposals.list` — `GET /v2beta1/accounts/{accountId}/proposals`: List proposals.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-adexchangebuyer2-v2beta1-openapi/`.
