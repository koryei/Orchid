---
name: apisguru-apis-googleapis-com-iap-v1-openapi
description: Call the Cloud Identity-Aware Proxy API API (version v1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-iap-v1-openapi. Use when a task mentions Cloud Identity-Aware Proxy API or operations such as iap.projects.iaptunnel.locations.destGroups.get, iap.projects.iaptunnel.locations.destGroups.delete, iap.projects.iaptunnel.locations.destGroups.patch.
---

# Cloud Identity-Aware Proxy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Identity-Aware Proxy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-iap-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-iap-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://iap.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `iap.projects.iaptunnel.locations.destGroups.get` — `GET /v1/{name}`: Retrieves an existing TunnelDestGroup.
- `iap.projects.iaptunnel.locations.destGroups.delete` — `DELETE /v1/{name}`: Deletes a TunnelDestGroup.
- `iap.projects.iaptunnel.locations.destGroups.patch` — `PATCH /v1/{name}`: Updates a TunnelDestGroup.
- `iap.getIapSettings` — `GET /v1/{name}:iapSettings`: Gets the IAP settings on a particular IAP protected resource.
- `iap.updateIapSettings` — `PATCH /v1/{name}:iapSettings`: Updates the IAP settings on a particular IAP protected resource.
- `iap.projects.brands.identityAwareProxyClients.resetSecret` — `POST /v1/{name}:resetSecret`: Resets an Identity Aware Proxy (IAP) OAuth client secret.
- `iap.validateAttributeExpression` — `POST /v1/{name}:validateAttributeExpression`: Validates a given CEL expression conforms to IAP restrictions.
- `iap.projects.brands.list` — `GET /v1/{parent}/brands`: Lists the existing brands for the project.
- `iap.projects.brands.create` — `POST /v1/{parent}/brands`: Constructs a new OAuth brand for the project if one does not exist.
- `iap.projects.iaptunnel.locations.destGroups.list` — `GET /v1/{parent}/destGroups`: Lists the existing TunnelDestGroups.
- `iap.projects.iaptunnel.locations.destGroups.create` — `POST /v1/{parent}/destGroups`: Creates a new TunnelDestGroup.
- `iap.projects.brands.identityAwareProxyClients.list` — `GET /v1/{parent}/identityAwareProxyClients`: Lists the existing clients for the brand.
- `iap.projects.brands.identityAwareProxyClients.create` — `POST /v1/{parent}/identityAwareProxyClients`: Creates an Identity Aware Proxy (IAP) OAuth client.
- `iap.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Gets the access control policy for an Identity-Aware Proxy protected resource.
- `iap.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the access control policy for an Identity-Aware Proxy protected resource.
- `iap.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns permissions that a caller has on the Identity-Aware Proxy protected resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-iap-v1-openapi/`.
