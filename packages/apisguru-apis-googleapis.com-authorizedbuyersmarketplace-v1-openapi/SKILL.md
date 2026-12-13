---
name: apisguru-apis-googleapis-com-authorizedbuyersmarketplace-v-2ff0c
description: Call the Authorized Buyers Marketplace API API (version v1, 27 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi. Use when a task mentions Authorized Buyers Marketplace API or operations such as authorizedbuyersmarketplace.buyers.auctionPackages.subscribeClients, authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribeClients, authorizedbuyersmarketplace.buyers.proposals.sendRfp.
---

# Authorized Buyers Marketplace API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Authorized Buyers Marketplace API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://authorizedbuyersmarketplace.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 27 shown)

- `authorizedbuyersmarketplace.buyers.auctionPackages.subscribeClients` — `POST /v1/{auctionPackage}:subscribeClients`: Subscribe the specified clients of the buyer to the auction package.
- `authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribeClients` — `POST /v1/{auctionPackage}:unsubscribeClients`: Unsubscribe from the auction package for the specified clients of the buyer.
- `authorizedbuyersmarketplace.buyers.proposals.sendRfp` — `POST /v1/{buyer}/proposals:sendRfp`: Sends a request for proposal (RFP) to a publisher to initiate the negotiation regarding certain…
- `authorizedbuyersmarketplace.buyers.finalizedDeals.addCreative` — `POST /v1/{deal}:addCreative`: Add creative to be used in the bidding process for a finalized deal.
- `authorizedbuyersmarketplace.buyers.finalizedDeals.setReadyToServe` — `POST /v1/{deal}:setReadyToServe`: Sets the given finalized deal as ready to serve.
- `authorizedbuyersmarketplace.buyers.publisherProfiles.get` — `GET /v1/{name}`: Gets the requested publisher profile by name.
- `authorizedbuyersmarketplace.buyers.clients.users.delete` — `DELETE /v1/{name}`: Deletes an existing client user.
- `authorizedbuyersmarketplace.buyers.proposals.deals.patch` — `PATCH /v1/{name}`: Updates the given deal at the buyer known revision number.
- `authorizedbuyersmarketplace.buyers.proposals.accept` — `POST /v1/{name}:accept`: Accepts the proposal at the given revision number.
- `authorizedbuyersmarketplace.buyers.clients.users.activate` — `POST /v1/{name}:activate`: Activates an existing client user.
- `authorizedbuyersmarketplace.buyers.clients.users.deactivate` — `POST /v1/{name}:deactivate`: Deactivates an existing client user.
- `authorizedbuyersmarketplace.buyers.finalizedDeals.pause` — `POST /v1/{name}:pause`: Pauses serving of the given finalized deal.
- `authorizedbuyersmarketplace.buyers.finalizedDeals.resume` — `POST /v1/{name}:resume`: Resumes serving of the given finalized deal.
- `authorizedbuyersmarketplace.buyers.auctionPackages.subscribe` — `POST /v1/{name}:subscribe`: Subscribe to the auction package for the specified buyer.
- `authorizedbuyersmarketplace.buyers.auctionPackages.unsubscribe` — `POST /v1/{name}:unsubscribe`: Unsubscribe from the auction package for the specified buyer.
- `authorizedbuyersmarketplace.buyers.auctionPackages.list` — `GET /v1/{parent}/auctionPackages`: List the auction packages subscribed by a buyer and its clients.
- `authorizedbuyersmarketplace.buyers.clients.list` — `GET /v1/{parent}/clients`: Lists all the clients for the current buyer.
- `authorizedbuyersmarketplace.buyers.clients.create` — `POST /v1/{parent}/clients`: Creates a new client.
- `authorizedbuyersmarketplace.buyers.proposals.deals.list` — `GET /v1/{parent}/deals`: Lists all deals in a proposal.
- `authorizedbuyersmarketplace.buyers.proposals.deals.batchUpdate` — `POST /v1/{parent}/deals:batchUpdate`: Batch updates multiple deals in the same proposal.
- `authorizedbuyersmarketplace.buyers.finalizedDeals.list` — `GET /v1/{parent}/finalizedDeals`: Lists finalized deals.
- `authorizedbuyersmarketplace.buyers.proposals.list` — `GET /v1/{parent}/proposals`: Lists proposals.
- `authorizedbuyersmarketplace.buyers.publisherProfiles.list` — `GET /v1/{parent}/publisherProfiles`: Lists publisher profiles.
- `authorizedbuyersmarketplace.buyers.clients.users.list` — `GET /v1/{parent}/users`: Lists all client users for a specified client.
- `authorizedbuyersmarketplace.buyers.clients.users.create` — `POST /v1/{parent}/users`: Creates a new client user in "INVITED" state.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-authorizedbuyersmarketplace-v1-openapi/`.
