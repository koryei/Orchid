---
name: apisguru-apis-phantauth-net-1-0-0-openapi
description: Call the PhantAuth API (version 1.0.0, 10 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-phantauth.net-1.0.0-openapi. Use when a task mentions PhantAuth or operations such as POST /client, GET /client/{clientid}, GET /client/{clientid}/token/{kind}.
---

# PhantAuth

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the PhantAuth API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-phantauth.net-1.0.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-phantauth.net-1.0.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://phantauth.net`.
4. Authentication: none declared in the OpenAPI document.

## Operations (10)

- `POST /client`: Create a Client Selfie
- `GET /client/{client_id}`: Get a Client
- `GET /client/{client_id}/token/{kind}`: Get a Client Token
- `GET /domain/{domainname}`: Get a Domain
- `GET /fleet/{fleetname}`: Get a Fleet
- `GET /team/{teamname}`: Get a Team
- `GET /tenant/{tenantname}`: Get a Tenant
- `POST /user`: Create a User Selfie
- `GET /user/{username}`: Get a User
- `GET /user/{username}/token/{kind}`: Get a User Token

## Verify

Run `bun test` inside `packages/apisguru-apis-phantauth.net-1.0.0-openapi/`.
