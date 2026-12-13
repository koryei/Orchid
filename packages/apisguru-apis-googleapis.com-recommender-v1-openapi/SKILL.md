---
name: apisguru-apis-googleapis-com-recommender-v1-openapi
description: Call the Recommender API API (version v1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-recommender-v1-openapi. Use when a task mentions Recommender API or operations such as recommender.projects.locations.recommenders.recommendations.get, recommender.projects.locations.recommenders.updateConfig, recommender.projects.locations.insightTypes.insights.markAccepted.
---

# Recommender API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Recommender API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-recommender-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-recommender-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://recommender.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `recommender.projects.locations.recommenders.recommendations.get` — `GET /v1/{name}`: Gets the requested recommendation.
- `recommender.projects.locations.recommenders.updateConfig` — `PATCH /v1/{name}`: Updates a Recommender Config.
- `recommender.projects.locations.insightTypes.insights.markAccepted` — `POST /v1/{name}:markAccepted`: Marks the Insight State as Accepted.
- `recommender.projects.locations.recommenders.recommendations.markClaimed` — `POST /v1/{name}:markClaimed`: Marks the Recommendation State as Claimed.
- `recommender.projects.locations.recommenders.recommendations.markDismissed` — `POST /v1/{name}:markDismissed`: Mark the Recommendation State as Dismissed.
- `recommender.projects.locations.recommenders.recommendations.markFailed` — `POST /v1/{name}:markFailed`: Marks the Recommendation State as Failed.
- `recommender.projects.locations.recommenders.recommendations.markSucceeded` — `POST /v1/{name}:markSucceeded`: Marks the Recommendation State as Succeeded.
- `recommender.projects.locations.insightTypes.insights.list` — `GET /v1/{parent}/insights`: Lists insights for the specified Cloud Resource.
- `recommender.projects.locations.recommenders.recommendations.list` — `GET /v1/{parent}/recommendations`: Lists recommendations for the specified Cloud Resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-recommender-v1-openapi/`.
