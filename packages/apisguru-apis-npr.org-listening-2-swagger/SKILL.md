---
name: apisguru-apis-npr-org-listening-2-swagger
description: Call the NPR Listening Service API (version 2, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-npr.org-listening-2-swagger. Use when a task mentions NPR Listening Service or operations such as getAggRecommendations, getChannels, getHistory.
---

# NPR Listening Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the NPR Listening Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-npr.org-listening-2-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-npr.org-listening-2-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://listening.api.npr.org`.
4. Authentication: OAuth 2.0 (`oauth2`).

## Operations (9)

- `getAggRecommendations` — `GET /v2/aggregation/{aggId}/recommendations`: Get a set of recommendations for an aggregation independent of the user's listening history
- `getChannels` — `GET /v2/channels`: Get the list of available channels
- `getHistory` — `GET /v2/history`: Get recent ratings the logged-in user has submitted
- `getOrganizationCategory` — `GET /v2/organizations/{orgId}/categories/{category}/recommendations`: Get a list of recommendations from a category of content from an organization
- `getOrganizationOverview` — `GET /v2/organizations/{orgId}/recommendations`: Get a variety of details about an organization including various lists of recent audio items
- `getPromo` — `GET /v2/promo/recommendations`: Retrieve the most recent promo audio heard by the logged-in user
- `postRating` — `POST /v2/ratings`: Collect new ratings for media previously recommended to the logged-in user
- `getRecommendations` — `GET /v2/recommendations`: Get a list of media for the logged-in user from NPR's recommendation engine
- `getSearchRecommendations` — `GET /v2/search/recommendations`: Get a list of recent audio and aggregation items associated with search terms

## Verify

Run `bun test` inside `packages/apisguru-apis-npr.org-listening-2-swagger/`.
