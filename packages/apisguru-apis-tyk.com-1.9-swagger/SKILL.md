---
name: apisguru-apis-tyk-com-1-9-swagger
description: Call the Gateway REST API API (version 1.9, 18 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-tyk.com-1.9-swagger. Use when a task mentions Gateway REST API or operations such as GET /tyk/apis/, POST /tyk/apis/, GET /tyk/apis/{apiID}.
---

# Gateway REST API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Gateway REST API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-tyk.com-1.9-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-tyk.com-1.9-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//tyk.local`.
4. Authentication: none declared in the OpenAPI document.

## Operations (18)

- `GET /tyk/apis/`: Gets a list of API Definition objects that are currently live on the gateway
- `POST /tyk/apis/`: Create an API Definition object
- `GET /tyk/apis/{apiID}`: Gets an API Definition object, if it exists
- `PUT /tyk/apis/{apiID}`: Updates an API Definition object, if it exists
- `DELETE /tyk/apis/{apiID}`: Deletes an API Definition object, if it exists
- `GET /tyk/health/`: Gets the health check values for an API if it is being recorded
- `GET /tyk/keys/`: Gets a list of key IDs (will only work with non-hashed installations)
- `POST /tyk/keys/create`: Create a new API token with the session object defined in the body
- `PUT /tyk/keys/{keyId}`: Update an API token with the session object defined in the body, this operatin overwrites the…
- `POST /tyk/keys/{keyId}`: Add a pre-specified API token with the session object defined in the body, this operatin creates a…
- `DELETE /tyk/keys/{keyId}`: Remove this API token from the gateway, this will completely destroy the token and metadata…
- `POST /tyk/oauth/authorize-client/`: The final request from an authorising party for a redirect URI during the Tyk OAuth flow
- `POST /tyk/oauth/clients/create`: Create a new OAuth client
- `GET /tyk/oauth/clients/{apiId}`: Get a list of OAuth clients bound to this back end
- `DELETE /tyk/oauth/clients/{apiId}/{clientId}`: Delete the OAuth client
- `DELETE /tyk/oauth/refresh/{keyId}`: Invalidate a refresh token
- `GET /tyk/reload/`: Will reload the targetted gateway
- `GET /tyk/reload/group`: Will reload the cluster via the targeted gateway

## Verify

Run `bun test` inside `packages/apisguru-apis-tyk.com-1.9-swagger/`.
