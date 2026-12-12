---
name: apisguru-apis-googleapis-com-networksecurity-v1-openapi
description: Call the Network Security API API (version v1, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-networksecurity-v1-openapi. Use when a task mentions Network Security API or operations such as networksecurity.projects.locations.addressGroups.addItems, networksecurity.projects.locations.addressGroups.cloneItems, networksecurity.projects.locations.addressGroups.listReferences.
---

# Network Security API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Network Security API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-networksecurity-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-networksecurity-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://networksecurity.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 29 shown)

- `networksecurity.projects.locations.addressGroups.addItems` — `POST /v1/{addressGroup}:addItems`: Adds items to an address group.
- `networksecurity.projects.locations.addressGroups.cloneItems` — `POST /v1/{addressGroup}:cloneItems`: Clones items from one address group to another.
- `networksecurity.projects.locations.addressGroups.listReferences` — `GET /v1/{addressGroup}:listReferences`: Lists references of an address group.
- `networksecurity.projects.locations.addressGroups.removeItems` — `POST /v1/{addressGroup}:removeItems`: Removes items from an address group.
- `networksecurity.projects.locations.urlLists.get` — `GET /v1/{name}`: Gets details of a single UrlList.
- `networksecurity.projects.locations.urlLists.delete` — `DELETE /v1/{name}`: Deletes a single UrlList.
- `networksecurity.projects.locations.urlLists.patch` — `PATCH /v1/{name}`: Updates the parameters of a single UrlList.
- `networksecurity.projects.locations.list` — `GET /v1/{name}/locations`: Lists information about the supported locations for this service.
- `networksecurity.projects.locations.operations.list` — `GET /v1/{name}/operations`: Lists operations that match the specified filter in the request.
- `networksecurity.projects.locations.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `networksecurity.projects.locations.addressGroups.list` — `GET /v1/{parent}/addressGroups`: Lists address groups in a given project and location.
- `networksecurity.projects.locations.addressGroups.create` — `POST /v1/{parent}/addressGroups`: Creates a new address group in a given project and location.
- `networksecurity.projects.locations.authorizationPolicies.list` — `GET /v1/{parent}/authorizationPolicies`: Lists AuthorizationPolicies in a given project and location.
- `networksecurity.projects.locations.authorizationPolicies.create` — `POST /v1/{parent}/authorizationPolicies`: Creates a new AuthorizationPolicy in a given project and location.
- `networksecurity.projects.locations.clientTlsPolicies.list` — `GET /v1/{parent}/clientTlsPolicies`: Lists ClientTlsPolicies in a given project and location.
- `networksecurity.projects.locations.clientTlsPolicies.create` — `POST /v1/{parent}/clientTlsPolicies`: Creates a new ClientTlsPolicy in a given project and location.
- `networksecurity.projects.locations.gatewaySecurityPolicies.list` — `GET /v1/{parent}/gatewaySecurityPolicies`: Lists GatewaySecurityPolicies in a given project and location.
- `networksecurity.projects.locations.gatewaySecurityPolicies.create` — `POST /v1/{parent}/gatewaySecurityPolicies`: Creates a new GatewaySecurityPolicy in a given project and location.
- `networksecurity.projects.locations.gatewaySecurityPolicies.rules.list` — `GET /v1/{parent}/rules`: Lists GatewaySecurityPolicyRules in a given project and location.
- `networksecurity.projects.locations.gatewaySecurityPolicies.rules.create` — `POST /v1/{parent}/rules`: Creates a new GatewaySecurityPolicy in a given project and location.
- `networksecurity.projects.locations.serverTlsPolicies.list` — `GET /v1/{parent}/serverTlsPolicies`: Lists ServerTlsPolicies in a given project and location.
- `networksecurity.projects.locations.serverTlsPolicies.create` — `POST /v1/{parent}/serverTlsPolicies`: Creates a new ServerTlsPolicy in a given project and location.
- `networksecurity.projects.locations.tlsInspectionPolicies.list` — `GET /v1/{parent}/tlsInspectionPolicies`: Lists TlsInspectionPolicies in a given project and location.
- `networksecurity.projects.locations.tlsInspectionPolicies.create` — `POST /v1/{parent}/tlsInspectionPolicies`: Creates a new TlsInspectionPolicy in a given project and location.
- `networksecurity.projects.locations.urlLists.list` — `GET /v1/{parent}/urlLists`: Lists UrlLists in a given project and location.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-networksecurity-v1-openapi/`.
