---
name: apisguru-apis-googleapis-com-ideahub-v1alpha-openapi
description: Call the Idea Hub API API (version v1alpha, 5 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-ideahub-v1alpha-openapi. Use when a task mentions Idea Hub API or operations such as ideahub.ideas.list, ideahub.platforms.properties.topicStates.patch, ideahub.platforms.properties.ideaActivities.create.
---

# Idea Hub API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Idea Hub API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-ideahub-v1alpha-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-ideahub-v1alpha-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://ideahub.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (5)

- `ideahub.ideas.list` — `GET /v1alpha/ideas`: List ideas for a given Creator and filter and sort options.
- `ideahub.platforms.properties.topicStates.patch` — `PATCH /v1alpha/{name}`: Update a topic state resource.
- `ideahub.platforms.properties.ideaActivities.create` — `POST /v1alpha/{parent}/ideaActivities`: Creates an idea activity entry.
- `ideahub.platforms.properties.ideas.list` — `GET /v1alpha/{parent}/ideas`: List ideas for a given Creator and filter and sort options.
- `ideahub.platforms.properties.locales.list` — `GET /v1alpha/{parent}/locales`: Returns which locales ideas are available in for a given Creator.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-ideahub-v1alpha-openapi/`.
