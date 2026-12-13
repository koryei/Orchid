---
name: apisguru-apis-apis-guru-2-2-0-openapi
description: Call the APIs.guru API (version 2.2.0, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-apis.guru-2.2.0-openapi. Use when a task mentions APIs.guru or operations such as listAPIs, getMetrics, getProviders.
---

# APIs.guru

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the APIs.guru API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-apis.guru-2.2.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-apis.guru-2.2.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.apis.guru/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `listAPIs` — `GET /list.json`: List all APIs
- `getMetrics` — `GET /metrics.json`: Get basic metrics
- `getProviders` — `GET /providers.json`: List all providers
- `getAPI` — `GET /specs/{provider}/{api}.json`: Retrieve one version of a particular API
- `getServiceAPI` — `GET /specs/{provider}/{service}/{api}.json`: Retrieve one version of a particular API with a serviceName.
- `getProvider` — `GET /{provider}.json`: List all APIs for a particular provider
- `getServices` — `GET /{provider}/services.json`: List all serviceNames for a particular provider

## Verify

Run `bun test` inside `packages/apisguru-apis-apis.guru-2.2.0-openapi/`.
