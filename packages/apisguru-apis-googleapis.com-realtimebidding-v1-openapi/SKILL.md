---
name: apisguru-apis-googleapis-com-realtimebidding-v1-openapi
description: Call the Real-time Bidding API API (version v1, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-realtimebidding-v1-openapi. Use when a task mentions Real-time Bidding API or operations such as realtimebidding.bidders.list, realtimebidding.buyers.list, realtimebidding.buyers.userLists.get.
---

# Real-time Bidding API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Real-time Bidding API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-realtimebidding-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-realtimebidding-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://realtimebidding.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 28 shown)

- `realtimebidding.bidders.list` — `GET /v1/bidders`: Lists all the bidder accounts that belong to the caller.
- `realtimebidding.buyers.list` — `GET /v1/buyers`: Lists all buyer account information the calling buyer user or service account is permissioned to…
- `realtimebidding.buyers.userLists.get` — `GET /v1/{name}`: Gets a user list by its name.
- `realtimebidding.buyers.userLists.update` — `PUT /v1/{name}`: Updates the given user list.
- `realtimebidding.bidders.pretargetingConfigs.delete` — `DELETE /v1/{name}`: Deletes a pretargeting configuration.
- `realtimebidding.buyers.creatives.patch` — `PATCH /v1/{name}`: Updates a creative.
- `realtimebidding.bidders.pretargetingConfigs.activate` — `POST /v1/{name}:activate`: Activates a pretargeting configuration.
- `realtimebidding.buyers.userLists.close` — `POST /v1/{name}:close`: Changes the status of a user list to CLOSED.
- `realtimebidding.buyers.userLists.getRemarketingTag` — `GET /v1/{name}:getRemarketingTag`: This has been sunset as of October 2023, and will return an error response if called.
- `realtimebidding.buyers.userLists.open` — `POST /v1/{name}:open`: Changes the status of a user list to OPEN.
- `realtimebidding.bidders.pretargetingConfigs.suspend` — `POST /v1/{name}:suspend`: Suspends a pretargeting configuration.
- `realtimebidding.buyers.creatives.list` — `GET /v1/{parent}/creatives`: Lists creatives as they are at the time of the initial request.
- `realtimebidding.buyers.creatives.create` — `POST /v1/{parent}/creatives`: Creates a creative.
- `realtimebidding.bidders.creatives.watch` — `POST /v1/{parent}/creatives:watch`: Watches all creatives pertaining to a bidder.
- `realtimebidding.bidders.endpoints.list` — `GET /v1/{parent}/endpoints`: Lists all the bidder's endpoints.
- `realtimebidding.bidders.pretargetingConfigs.list` — `GET /v1/{parent}/pretargetingConfigs`: Lists all pretargeting configurations for a single bidder.
- `realtimebidding.bidders.pretargetingConfigs.create` — `POST /v1/{parent}/pretargetingConfigs`: Creates a pretargeting configuration.
- `realtimebidding.bidders.publisherConnections.list` — `GET /v1/{parent}/publisherConnections`: Lists publisher connections for a given bidder.
- `realtimebidding.bidders.publisherConnections.batchApprove` — `POST /v1/{parent}/publisherConnections:batchApprove`: Batch approves multiple publisher connections.
- `realtimebidding.bidders.publisherConnections.batchReject` — `POST /v1/{parent}/publisherConnections:batchReject`: Batch rejects multiple publisher connections.
- `realtimebidding.buyers.userLists.list` — `GET /v1/{parent}/userLists`: Lists the user lists visible to the current user.
- `realtimebidding.buyers.userLists.create` — `POST /v1/{parent}/userLists`: Creates a new user list.
- `realtimebidding.bidders.pretargetingConfigs.addTargetedApps` — `POST /v1/{pretargetingConfig}:addTargetedApps`: Adds targeted apps to the pretargeting configuration.
- `realtimebidding.bidders.pretargetingConfigs.addTargetedPublishers` — `POST /v1/{pretargetingConfig}:addTargetedPublishers`: Adds targeted publishers to the pretargeting config.
- `realtimebidding.bidders.pretargetingConfigs.addTargetedSites` — `POST /v1/{pretargetingConfig}:addTargetedSites`: Adds targeted sites to the pretargeting configuration.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-realtimebidding-v1-openapi/`.
