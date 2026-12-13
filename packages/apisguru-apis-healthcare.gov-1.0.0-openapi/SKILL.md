---
name: apisguru-apis-healthcare-gov-1-0-0-openapi
description: Call the Healthcare API (version 1.0.0, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-healthcare.gov-1.0.0-openapi. Use when a task mentions Healthcare or operations such as GET /api/articles{mediaTypeExtension}, GET /api/blog{mediaTypeExtension}, GET /api/glossary{mediaTypeExtension}.
---

# Healthcare

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Healthcare API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-healthcare.gov-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-healthcare.gov-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://www.healthcare.gov`.
4. Authentication: none declared in the OpenAPI document.

## Operations (16)

- `GET /api/articles{mediaTypeExtension}`: Returns pages content.
- `GET /api/blog{mediaTypeExtension}`: Returns pages content.
- `GET /api/glossary{mediaTypeExtension}`: Returns pages content.
- `GET /api/questions{mediaTypeExtension}`: Returns pages content.
- `GET /api/states{mediaTypeExtension}`: Returns pages content.
- `GET /api/topics{mediaTypeExtension}`: Returns pages content.
- `GET /blog/{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /es/blog/{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /es/glossary/{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /es/question/{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /es/{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /es/{stateName}{mediaTypeExtension}`: Returns pages content.
- `GET /glossary/{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /question/{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /{pageName}{mediaTypeExtension}`: Returns pages content.
- `GET /{stateName}{mediaTypeExtension}`: Returns pages content.

## Verify

Run `bun test` inside `packages/apisguru-apis-healthcare.gov-1.0.0-openapi/`.
