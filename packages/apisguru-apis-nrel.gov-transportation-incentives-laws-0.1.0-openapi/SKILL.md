---
name: apisguru-apis-nrel-gov-transportation-incentives-laws-0-1-dcb70
description: Call the Transportation Laws and Incentives API (version 0.1.0, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-nrel.gov-transportation-incentives-laws-0.1.0-openapi. Use when a task mentions Transportation Laws and Incentives or operations such as transportationincentiveslawsall, transportationincentiveslawscategories, transportationincentiveslawspocs.
---

# Transportation Laws and Incentives

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Transportation Laws and Incentives API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-nrel.gov-transportation-incentives-laws-0.1.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-nrel.gov-transportation-incentives-laws-0.1.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/api/transportation-incentives-laws`.
4. Authentication: none declared in the OpenAPI document.

## Operations (4)

- `transportationincentiveslawsall` — `GET /v1.{output_format}`: Return a full list of laws and incentives that match your query.
- `transportationincentiveslawscategories` — `GET /v1/category-list.{output_format}`: Return the law categories for a given category type.
- `transportationincentiveslawspocs` — `GET /v1/pocs.{output_format}`: Get the points of contact for a given jurisdiction.
- `transportationincentiveslawsid` — `GET /v1/{id}.{output_format}`: Fetch the details of a specific law given the law's ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-nrel.gov-transportation-incentives-laws-0.1.0-openapi/`.
