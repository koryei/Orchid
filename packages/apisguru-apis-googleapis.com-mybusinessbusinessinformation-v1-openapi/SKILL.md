---
name: apisguru-apis-googleapis-com-mybusinessbusinessinformation-44d10
description: Call the My Business Business Information API API (version v1, 11 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-mybusinessbusinessinformation-v1-openapi. Use when a task mentions My Business Business Information API or operations such as mybusinessbusinessinformation.attributes.list, mybusinessbusinessinformation.categories.list, mybusinessbusinessinformation.categories.batchGet.
---

# My Business Business Information API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the My Business Business Information API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-mybusinessbusinessinformation-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-mybusinessbusinessinformation-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://mybusinessbusinessinformation.googleapis.com/`.
4. Authentication: none declared in the OpenAPI document.

## Operations (11)

- `mybusinessbusinessinformation.attributes.list` — `GET /v1/attributes`: Returns the list of attributes that would be available for a location with the given primary…
- `mybusinessbusinessinformation.categories.list` — `GET /v1/categories`: Returns a list of business categories.
- `mybusinessbusinessinformation.categories.batchGet` — `GET /v1/categories:batchGet`: Returns a list of business categories for the provided language and GConcept ids.
- `mybusinessbusinessinformation.chains.search` — `GET /v1/chains:search`: Searches the chain based on chain name.
- `mybusinessbusinessinformation.googleLocations.search` — `POST /v1/googleLocations:search`: Search all of the possible locations that are a match to the specified request.
- `mybusinessbusinessinformation.locations.getAttributes` — `GET /v1/{name}`: Looks up all the attributes set for a given location.
- `mybusinessbusinessinformation.locations.delete` — `DELETE /v1/{name}`: Deletes a location.
- `mybusinessbusinessinformation.locations.updateAttributes` — `PATCH /v1/{name}`: Update attributes for a given location.
- `mybusinessbusinessinformation.locations.attributes.getGoogleUpdated` — `GET /v1/{name}:getGoogleUpdated`: Gets the Google-updated version of the specified location.
- `mybusinessbusinessinformation.accounts.locations.list` — `GET /v1/{parent}/locations`: Lists the locations for the specified account.
- `mybusinessbusinessinformation.accounts.locations.create` — `POST /v1/{parent}/locations`: Creates a new Location that will be owned by the logged in user.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-mybusinessbusinessinformation-v1-openapi/`.
