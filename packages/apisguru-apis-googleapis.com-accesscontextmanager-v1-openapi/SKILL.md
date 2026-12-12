---
name: apisguru-apis-googleapis-com-accesscontextmanager-v1-openapi
description: Call the Access Context Manager API API (version v1, 22 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-accesscontextmanager-v1-openapi. Use when a task mentions Access Context Manager API or operations such as accesscontextmanager.accessPolicies.list, accesscontextmanager.accessPolicies.create, accesscontextmanager.services.list.
---

# Access Context Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Access Context Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-accesscontextmanager-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-accesscontextmanager-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://accesscontextmanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (22)

- `accesscontextmanager.accessPolicies.list` — `GET /v1/accessPolicies`: Lists all access policies in an organization.
- `accesscontextmanager.accessPolicies.create` — `POST /v1/accessPolicies`: Creates an access policy.
- `accesscontextmanager.services.list` — `GET /v1/services`: Lists all VPC-SC supported services.
- `accesscontextmanager.services.get` — `GET /v1/services/{name}`: Returns a VPC-SC supported service based on the service name.
- `accesscontextmanager.organizations.gcpUserAccessBindings.get` — `GET /v1/{name}`: Gets the GcpUserAccessBinding with the given name.
- `accesscontextmanager.organizations.gcpUserAccessBindings.delete` — `DELETE /v1/{name}`: Deletes a GcpUserAccessBinding.
- `accesscontextmanager.organizations.gcpUserAccessBindings.patch` — `PATCH /v1/{name}`: Updates a GcpUserAccessBinding.
- `accesscontextmanager.operations.cancel` — `POST /v1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `accesscontextmanager.accessPolicies.accessLevels.list` — `GET /v1/{parent}/accessLevels`: Lists all access levels for an access policy.
- `accesscontextmanager.accessPolicies.accessLevels.create` — `POST /v1/{parent}/accessLevels`: Creates an access level.
- `accesscontextmanager.accessPolicies.accessLevels.replaceAll` — `POST /v1/{parent}/accessLevels:replaceAll`: Replaces all existing access levels in an access policy with the access levels provided.
- `accesscontextmanager.accessPolicies.authorizedOrgsDescs.list` — `GET /v1/{parent}/authorizedOrgsDescs`: Lists all authorized orgs descs for an access policy.
- `accesscontextmanager.accessPolicies.authorizedOrgsDescs.create` — `POST /v1/{parent}/authorizedOrgsDescs`: Creates an authorized orgs desc.
- `accesscontextmanager.organizations.gcpUserAccessBindings.list` — `GET /v1/{parent}/gcpUserAccessBindings`: Lists all GcpUserAccessBindings for a Google Cloud organization.
- `accesscontextmanager.organizations.gcpUserAccessBindings.create` — `POST /v1/{parent}/gcpUserAccessBindings`: Creates a GcpUserAccessBinding.
- `accesscontextmanager.accessPolicies.servicePerimeters.list` — `GET /v1/{parent}/servicePerimeters`: Lists all service perimeters for an access policy.
- `accesscontextmanager.accessPolicies.servicePerimeters.create` — `POST /v1/{parent}/servicePerimeters`: Creates a service perimeter.
- `accesscontextmanager.accessPolicies.servicePerimeters.commit` — `POST /v1/{parent}/servicePerimeters:commit`: Commits the dry-run specification for all the service perimeters in an access policy.
- `accesscontextmanager.accessPolicies.servicePerimeters.replaceAll` — `POST /v1/{parent}/servicePerimeters:replaceAll`: Replace all existing service perimeters in an access policy with the service perimeters provided.
- `accesscontextmanager.accessPolicies.getIamPolicy` — `POST /v1/{resource}:getIamPolicy`: Gets the IAM policy for the specified Access Context Manager access policy.
- `accesscontextmanager.accessPolicies.setIamPolicy` — `POST /v1/{resource}:setIamPolicy`: Sets the IAM policy for the specified Access Context Manager access policy.
- `accesscontextmanager.accessPolicies.servicePerimeters.testIamPermissions` — `POST /v1/{resource}:testIamPermissions`: Returns the IAM permissions that the caller has on the specified Access Context Manager resource.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-accesscontextmanager-v1-openapi/`.
