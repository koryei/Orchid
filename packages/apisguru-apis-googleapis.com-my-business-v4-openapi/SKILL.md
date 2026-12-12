---
name: apisguru-apis-googleapis-com-my-business-v4-openapi
description: Call the Google My Business API API (version v4, 50 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-my-business-v4-openapi. Use when a task mentions Google My Business API or operations such as mybusiness.accounts.list, mybusiness.accounts.create, mybusiness.attributes.list.
---

# Google My Business API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Google My Business API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-my-business-v4-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-my-business-v4-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusiness.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 50 shown)

- `mybusiness.accounts.list` — `GET /v4/accounts`: Lists all of the accounts for the authenticated user.
- `mybusiness.accounts.create` — `POST /v4/accounts`: Creates an account with the specified name and type under the given parent.
- `mybusiness.attributes.list` — `GET /v4/attributes`: Returns the list of available attributes that would be available for a location with the given…
- `mybusiness.categories.list` — `GET /v4/categories`: Returns a list of business categories.
- `mybusiness.categories.batchGet` — `GET /v4/categories:batchGet`: Returns a list of business categories for the provided language and GConcept ids.
- `mybusiness.chains.search` — `GET /v4/chains:search`: Searches the chain based on chain name.
- `mybusiness.googleLocations.search` — `POST /v4/googleLocations:search`: Search all of the possible locations that are a match to the specified request.
- `mybusiness.chains.get` — `GET /v4/{name}`: Gets the specified chain.
- `mybusiness.accounts.updateNotifications` — `PUT /v4/{name}`: Sets the pubsub notification settings for the account informing Business Profile which topic to…
- `mybusiness.accounts.locations.questions.delete` — `DELETE /v4/{name}`: Deletes a specific question written by the current user.
- `mybusiness.accounts.locations.questions.patch` — `PATCH /v4/{name}`: Updates a specific question written by the current user.
- `mybusiness.accounts.locations.localPosts.reportInsights` — `POST /v4/{name}/localPosts:reportInsights`: Returns insights for a set of local posts associated with a single listing.
- `mybusiness.accounts.locations.batchGet` — `POST /v4/{name}/locations:batchGet`: Gets all of the specified locations in the given account.
- `mybusiness.accounts.locations.batchGetReviews` — `POST /v4/{name}/locations:batchGetReviews`: Returns the paginated list of reviews for all specified locations.
- `mybusiness.accounts.locations.reportInsights` — `POST /v4/{name}/locations:reportInsights`: Returns a report containing insights on one or more metrics by location.
- `mybusiness.accounts.locations.reviews.updateReply` — `PUT /v4/{name}/reply`: Updates the reply to the specified review.
- `mybusiness.accounts.locations.reviews.deleteReply` — `DELETE /v4/{name}/reply`: Deletes the response to the specified review.
- `mybusiness.accounts.invitations.accept` — `POST /v4/{name}:accept`: Accepts the specified invitation.
- `mybusiness.accounts.locations.associate` — `POST /v4/{name}:associate`: Associates a location to a place ID.
- `mybusiness.accounts.locations.clearAssociation` — `POST /v4/{name}:clearAssociation`: Clears an association between a location and its place ID.
- `mybusiness.accounts.locations.verifications.complete` — `POST /v4/{name}:complete`: Completes a PENDING verification.
- `mybusiness.accounts.invitations.decline` — `POST /v4/{name}:decline`: Declines the specified invitation.
- `mybusiness.accounts.locations.fetchVerificationOptions` — `POST /v4/{name}:fetchVerificationOptions`: Reports all eligible verification options for a location in a specific language.
- `mybusiness.accounts.locations.findMatches` — `POST /v4/{name}:findMatches`: Finds all of the possible locations that are a match to the specified location.
- `mybusiness.accounts.generateAccountNumber` — `POST /v4/{name}:generateAccountNumber`: Generates an account number for this account.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-my-business-v4-openapi/`.
