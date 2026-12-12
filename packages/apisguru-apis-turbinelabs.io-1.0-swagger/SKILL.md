---
name: apisguru-apis-turbinelabs-io-1-0-swagger
description: Call the Turbine Labs API API (version 1.0, 44 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-turbinelabs.io-1.0-swagger. Use when a task mentions Turbine Labs API or operations such as GET /admin/user/self, DELETE /admin/user/self/accesstoken/{access-token-key}, GET /admin/user/self/accesstokens.
---

# Turbine Labs API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Turbine Labs API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-turbinelabs.io-1.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-turbinelabs.io-1.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.turbinelabs.io/v1.0`.
4. Authentication: API key (`apikey`).

## Operations (25 of 44 shown)

- `GET /admin/user/self`: Returns the user object for the account authorized and making this request.
- `DELETE /admin/user/self/access_token/{access-token-key}`: Delete the specified access token.
- `GET /admin/user/self/access_tokens`: Lists Access Tokens that are configured for the authenticated user.
- `POST /admin/user/self/access_tokens`: Creates a new Access Token and associates it with the authenticated user.
- `GET /changelog/adhoc`: Allows an arbitrary filter to be specified and applied to the org\'s change log.
- `GET /changelog/cluster-graph/{clusterKey}`: get changes related to the indicated cluster
- `GET /changelog/domain-graph/{domainKey}`: get changes related to the indicated domain
- `GET /changelog/route-graph/{routeKey}`: get changes related to the indicated route
- `GET /changelog/shared-rules-graph/{sharedRulesKey}`: get changes related to the indicated SharedRules
- `GET /changelog/zone/{zoneKey}`: get changes in a specified zone
- `GET /cluster`: get clusters
- `POST /cluster`: create cluster
- `GET /cluster/{clusterKey}`: get cluster
- `PUT /cluster/{clusterKey}`: modify cluster
- `DELETE /cluster/{clusterKey}`: delete cluster
- `POST /cluster/{clusterKey}/instances`: add instance
- `DELETE /cluster/{clusterKey}/instances/{instanceIdentifier}`: remove instance
- `GET /domain`: get domains
- `POST /domain`: create domain
- `GET /domain/{domainKey}`: get domain
- `DELETE /domain/{domainKey}`: delete domain
- `GET /listener`: list listeners
- `POST /listener`: create listener
- `GET /listener/{listenerKey}`: get listener
- `PUT /listener/{listenerKey}`: modify listener

## Verify

Run `bun test` inside `packages/apisguru-apis-turbinelabs.io-1.0-swagger/`.
