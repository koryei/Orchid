---
name: apisguru-apis-googleapis-com-contactcenteraiplatform-v1alp-278d9
description: Call the Contact Center AI Platform API API (version v1alpha1, 9 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-contactcenteraiplatform-v1alpha1-openapi. Use when a task mentions Contact Center AI Platform API or operations such as contactcenteraiplatform.projects.locations.operations.get, contactcenteraiplatform.projects.locations.operations.delete, contactcenteraiplatform.projects.locations.contactCenters.patch.
---

# Contact Center AI Platform API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Contact Center AI Platform API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-contactcenteraiplatform-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-contactcenteraiplatform-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://contactcenteraiplatform.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (9)

- `contactcenteraiplatform.projects.locations.operations.get` — `GET /v1alpha1/{name}`: Gets the latest state of a long-running operation.
- `contactcenteraiplatform.projects.locations.operations.delete` — `DELETE /v1alpha1/{name}`: Deletes a long-running operation.
- `contactcenteraiplatform.projects.locations.contactCenters.patch` — `PATCH /v1alpha1/{name}`: Updates the parameters of a single ContactCenter.
- `contactcenteraiplatform.projects.locations.list` — `GET /v1alpha1/{name}/locations`: Lists information about the supported locations for this service.
- `contactcenteraiplatform.projects.locations.operations.list` — `GET /v1alpha1/{name}/operations`: Lists operations that match the specified filter in the request.
- `contactcenteraiplatform.projects.locations.operations.cancel` — `POST /v1alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `contactcenteraiplatform.projects.locations.contactCenters.list` — `GET /v1alpha1/{parent}/contactCenters`: Lists ContactCenters in a given project and location.
- `contactcenteraiplatform.projects.locations.contactCenters.create` — `POST /v1alpha1/{parent}/contactCenters`: Creates a new ContactCenter in a given project and location.
- `contactcenteraiplatform.projects.locations.queryContactCenterQuota` — `GET /v1alpha1/{parent}:queryContactCenterQuota`: Queries the contact center quota, an aggregation over all the projects, that belongs to the…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-contactcenteraiplatform-v1alpha1-openapi/`.
