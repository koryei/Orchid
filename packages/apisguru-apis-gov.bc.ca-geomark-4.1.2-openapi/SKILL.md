---
name: apisguru-apis-gov-bc-ca-geomark-4-1-2-openapi
description: Call the GeoMark Web Service REST API API (version 4.1.2, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gov.bc.ca-geomark-4.1.2-openapi. Use when a task mentions GeoMark Web Service REST API or operations such as POST /geomarks/copy, POST /geomarks/new, GET /geomarks/{geomarkId}.{fileFormatExtension}.
---

# GeoMark Web Service REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GeoMark Web Service REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gov.bc.ca-geomark-4.1.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gov.bc.ca-geomark-4.1.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://apps.gov.bc.ca/pub/geomark`.
4. Authentication: none declared in the OpenAPI document.

## Operations (7)

- `POST /geomarks/copy`: Create a new geomark by copying the geometries from one or more existing geomarks from the current…
- `POST /geomarks/new`: Create a new geomark
- `GET /geomarks/{geomarkId}.{fileFormatExtension}`: Get information about a particular geomark
- `GET /geomarks/{geomarkId}/boundingBox.{fileFormatExtension}`: Gets the bounding box of the geomark
- `GET /geomarks/{geomarkId}/feature.{fileFormatExtension}`: Get the feature and attribution of the geomark
- `GET /geomarks/{geomarkId}/parts.{fileFormatExtension}`: Get the individual geometries within a multi-part geometry
- `GET /geomarks/{geomarkId}/point.{fileFormatExtension}`: Gets a single spatial point representative of the geomark.

## Verify

Run `bun test` inside `packages/apisguru-apis-gov.bc.ca-geomark-4.1.2-openapi/`.
