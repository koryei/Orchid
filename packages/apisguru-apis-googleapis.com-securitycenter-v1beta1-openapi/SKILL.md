---
name: apisguru-apis-googleapis-com-securitycenter-v1beta1-openapi
description: Call the Security Command Center API API (version v1beta1, 16 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-securitycenter-v1beta1-openapi. Use when a task mentions Security Command Center API or operations such as securitycenter.organizations.sources.get, securitycenter.organizations.operations.delete, securitycenter.organizations.sources.findings.updateSecurityMarks.
---

# Security Command Center API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Security Command Center API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-securitycenter-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-securitycenter-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://securitycenter.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (16)

- `securitycenter.organizations.sources.get` — `GET /v1beta1/{name}`: Gets a source.
- `securitycenter.organizations.operations.delete` — `DELETE /v1beta1/{name}`: Deletes a long-running operation.
- `securitycenter.organizations.sources.findings.updateSecurityMarks` — `PATCH /v1beta1/{name}`: Updates security marks.
- `securitycenter.organizations.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `securitycenter.organizations.sources.findings.setState` — `POST /v1beta1/{name}:setState`: Updates the state of a finding.
- `securitycenter.organizations.assets.list` — `GET /v1beta1/{parent}/assets`: Lists an organization's assets.
- `securitycenter.organizations.assets.group` — `POST /v1beta1/{parent}/assets:group`: Filters an organization's assets and groups them by their specified properties.
- `securitycenter.organizations.assets.runDiscovery` — `POST /v1beta1/{parent}/assets:runDiscovery`: Runs asset discovery.
- `securitycenter.organizations.sources.findings.list` — `GET /v1beta1/{parent}/findings`: Lists an organization or source's findings.
- `securitycenter.organizations.sources.findings.create` — `POST /v1beta1/{parent}/findings`: Creates a finding.
- `securitycenter.organizations.sources.findings.group` — `POST /v1beta1/{parent}/findings:group`: Filters an organization or source's findings and groups them by their specified properties.
- `securitycenter.organizations.sources.list` — `GET /v1beta1/{parent}/sources`: Lists all sources belonging to an organization.
- `securitycenter.organizations.sources.create` — `POST /v1beta1/{parent}/sources`: Creates a source.
- `securitycenter.organizations.sources.getIamPolicy` — `POST /v1beta1/{resource}:getIamPolicy`: Gets the access control policy on the specified Source.
- `securitycenter.organizations.sources.setIamPolicy` — `POST /v1beta1/{resource}:setIamPolicy`: Sets the access control policy on the specified Source.
- `securitycenter.organizations.sources.testIamPermissions` — `POST /v1beta1/{resource}:testIamPermissions`: Returns the permissions that a caller has on the specified source.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-securitycenter-v1beta1-openapi/`.
