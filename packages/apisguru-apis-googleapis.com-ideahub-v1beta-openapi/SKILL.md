---
name: apisguru-apis-googleapis-com-ideahub-v1beta-openapi
description: Call the Idea Hub API API (version v1beta, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-ideahub-v1beta-openapi. Use when a task mentions Idea Hub API or operations such as ideahub.platforms.properties.topicStates.patch, ideahub.platforms.properties.ideaActivities.create, ideahub.platforms.properties.ideas.list.
---

# Idea Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Idea Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-ideahub-v1beta-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-ideahub-v1beta-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ideahub.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `ideahub.platforms.properties.topicStates.patch` — `PATCH /v1beta/{name}`: Update a topic state resource.
- `ideahub.platforms.properties.ideaActivities.create` — `POST /v1beta/{parent}/ideaActivities`: Creates an idea activity entry.
- `ideahub.platforms.properties.ideas.list` — `GET /v1beta/{parent}/ideas`: List ideas for a given Creator and filter and sort options.
- `ideahub.platforms.properties.locales.list` — `GET /v1beta/{parent}/locales`: Returns which locales ideas are available in for a given Creator.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-ideahub-v1beta-openapi/`.
