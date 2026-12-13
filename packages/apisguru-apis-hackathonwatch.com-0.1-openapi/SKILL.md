---
name: apisguru-apis-hackathonwatch-com-0-1-openapi
description: Call the HackathonWatch API (version 0.1, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-hackathonwatch.com-0.1-openapi. Use when a task mentions HackathonWatch or operations such as GET-hackathons-coming---format-, GET-hackathons--id---format-, GET-swaggerdoc---format-.
---

# HackathonWatch

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the HackathonWatch API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-hackathonwatch.com-0.1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-hackathonwatch.com-0.1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://www.hackathonwatch.com/api/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `GET-hackathons-coming---format-` — `GET /hackathons/coming.json`: Return a list of coming hackathons
- `GET-hackathons--id---format-` — `GET /hackathons/{id}.json`: Return the detail of a given hackathon
- `GET-swaggerdoc---format-` — `GET /swagger_doc.json`: Swagger compatible API description
- `GET-swaggerdoc--name---format-` — `GET /swagger_doc/{name}.json`: Swagger compatible API description for specific API

## Verify

Run `bun test` inside `packages/apisguru-apis-hackathonwatch.com-0.1-openapi/`.
