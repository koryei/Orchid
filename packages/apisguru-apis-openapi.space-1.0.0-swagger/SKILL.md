---
name: apisguru-apis-openapi-space-1-0-0-swagger
description: Call the OpenAPI space API (version 1.0.0, 15 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-openapi.space-1.0.0-swagger. Use when a task mentions OpenAPI space or operations such as searchapis, getownerapis, getapiversions.
---

# OpenAPI space

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the OpenAPI space API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-openapi.space-1.0.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-openapi.space-1.0.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://openapi.space/api/v1`.
4. Authentication: API key (`AuthToken`).

## Operations (15)

- `searchapis` — `GET /apis`: Retrieves a list of currently defined APIs in API meta list format.
- `getownerapis` — `GET /apis/{owner}`: Retrieves an API meta listing of all APIs defined for this owner
- `getapiversions` — `GET /apis/{owner}/{api}`: Retrieves an API meta listing for all API versions for this owner and API
- `savedefinition` — `POST /apis/{owner}/{api}`: Saves the provided Swagger definition
- `deleteapi` — `DELETE /apis/{owner}/{api}`: Deletes the specified API
- `publishapiversion` — `POST /apis/{owner}/{api}/{version}`: Publish a particular version of the specified API
- `deleteapiversion` — `DELETE /apis/{owner}/{api}/{version}`: Deletes a particular version of the specified API
- `getjsondefinition` — `GET /apis/{owner}/{api}/{version}/swagger.json`: Retrieves the Swagger definition for the specified API and version in JSON format
- `getyamldefinition` — `GET /apis/{owner}/{api}/{version}/swagger.yaml`: Retrieves the Swagger definition for the specified API and version in YAML format
- `login` — `POST /auth/login`: Log in to OpenAPI space
- `loginapinf` — `POST /auth/login/apinf`: Log in to OpenAPI space using an APInf account
- `loginapinftoken` — `POST /auth/login/apinf_token`: Log in to OpenAPI space using an APInf authentication token
- `logout` — `POST /auth/logout`: Log out from OpenAPI space
- `ping` — `POST /auth/ping`: Check whether or not you are authenticated
- `register` — `POST /auth/register`: Register to OpenAPI space

## Verify

Run `bun test` inside `packages/apisguru-apis-openapi.space-1.0.0-swagger/`.
