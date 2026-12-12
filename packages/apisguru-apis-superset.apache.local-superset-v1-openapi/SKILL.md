---
name: apisguru-apis-superset-apache-local-superset-v1-openapi
description: Call the Superset API (version v1, 120 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-superset.apache.local-superset-v1-openapi. Use when a task mentions Superset or operations such as GET /annotationlayer/, POST /annotationlayer/, DELETE /annotationlayer/.
---

# Superset

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Superset API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-superset.apache.local-superset-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-superset.apache.local-superset-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://superset.apache.local`.
4. Authentication: HTTP Bearer (`jwt`), HTTP Bearer (`jwtrefresh`).

## Operations (25 of 120 shown)

- `GET /annotation_layer/`: Get a list of Annotation layers, use Rison or JSON query parameters for filtering, sorting…
- `POST /annotation_layer/`: Create an Annotation layer
- `DELETE /annotation_layer/`: Deletes multiple annotation layers in a bulk operation.
- `GET /annotation_layer/_info`: Get metadata information about this API resource
- `GET /annotation_layer/related/{column_name}`
- `GET /annotation_layer/{pk}`: Get an Annotation layer
- `PUT /annotation_layer/{pk}`: Update an Annotation layer
- `DELETE /annotation_layer/{pk}`: Delete Annotation layer
- `GET /annotation_layer/{pk}/annotation/`: Get a list of Annotation layers, use Rison or JSON query parameters for filtering, sorting…
- `POST /annotation_layer/{pk}/annotation/`: Create an Annotation layer
- `DELETE /annotation_layer/{pk}/annotation/`: Deletes multiple annotation in a bulk operation.
- `GET /annotation_layer/{pk}/annotation/{annotation_id}`: Get an Annotation layer
- `PUT /annotation_layer/{pk}/annotation/{annotation_id}`: Update an Annotation layer
- `DELETE /annotation_layer/{pk}/annotation/{annotation_id}`: Delete Annotation layer
- `GET /async_event/`: Reads off of the Redis events stream, using the user's JWT token and optional query params for…
- `POST /cachekey/invalidate`: Takes a list of datasources, finds the associated cache records and invalidates them and removes…
- `GET /chart/`: Get a list of charts, use Rison or JSON query parameters for filtering, sorting, pagination and…
- `POST /chart/`: Create a new Chart.
- `DELETE /chart/`: Deletes multiple Charts in a bulk operation.
- `GET /chart/_info`: Several metadata information about chart API endpoints.
- `POST /chart/data`: Takes a query context constructed in the client and returns payload data response for the given…
- `GET /chart/data/{cache_key}`: Takes a query context cache key and returns payload data response for the given query.
- `GET /chart/export/`: Exports multiple charts and downloads them as YAML files
- `GET /chart/favorite_status/`: Check favorited dashboards for current user
- `POST /chart/import/`

## Verify

Run `bun test` inside `packages/apisguru-apis-superset.apache.local-superset-v1-openapi/`.
