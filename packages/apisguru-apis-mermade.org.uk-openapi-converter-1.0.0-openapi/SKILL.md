---
name: apisguru-apis-mermade-org-uk-openapi-converter-1-0-0-openapi
description: Call the Swagger2OpenAPI Converter API (version 1.0.0, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mermade.org.uk-openapi-converter-1.0.0-openapi. Use when a task mentions Swagger2OpenAPI Converter or operations such as getBadge, convertUrl, convert.
---

# Swagger2OpenAPI Converter

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Swagger2OpenAPI Converter API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mermade.org.uk-openapi-converter-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mermade.org.uk-openapi-converter-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mermade.org.uk/api/v1`.
4. Authentication: none declared in the OpenAPI document.

## Operations (6)

- `getBadge` — `GET /badge`: Return a redirect to a badge svg file depending on a source definition's validity
- `convertUrl` — `GET /convert`: Convert a Swagger 2.0 definition to OpenAPI 3.0.x from a URL
- `convert` — `POST /convert`: Convert a Swagger 2.0 definition passed in the body to OpenAPI 3.0.x
- `getStatus` — `GET /status`: Get the status of the API
- `validateUrl` — `GET /validate`: Validate an OpenAPI 3.0.x definition
- `validate` — `POST /validate`: Validate an OpenAPI 3.0.x definition supplied in the body of the request

## Verify

Run `bun test` inside `packages/apisguru-apis-mermade.org.uk-openapi-converter-1.0.0-openapi/`.
