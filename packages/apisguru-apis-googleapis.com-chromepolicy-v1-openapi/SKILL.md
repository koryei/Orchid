---
name: apisguru-apis-googleapis-com-chromepolicy-v1-openapi
description: Call the Chrome Policy API API (version v1, 14 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-chromepolicy-v1-openapi. Use when a task mentions Chrome Policy API or operations such as chromepolicy.media.upload, chromepolicy.customers.policies.groups.batchDelete, chromepolicy.customers.policies.groups.batchModify.
---

# Chrome Policy API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Chrome Policy API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-chromepolicy-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-chromepolicy-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://chromepolicy.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (14)

- `chromepolicy.media.upload` — `POST /v1/{customer}/policies/files:uploadPolicyFile`: Creates an enterprise file from the content provided by user.
- `chromepolicy.customers.policies.groups.batchDelete` — `POST /v1/{customer}/policies/groups:batchDelete`: Delete multiple policy values that are applied to a specific group.
- `chromepolicy.customers.policies.groups.batchModify` — `POST /v1/{customer}/policies/groups:batchModify`: Modify multiple policy values that are applied to a specific group.
- `chromepolicy.customers.policies.groups.listGroupPriorityOrdering` — `POST /v1/{customer}/policies/groups:listGroupPriorityOrdering`: Retrieve a group priority ordering for an app.
- `chromepolicy.customers.policies.groups.updateGroupPriorityOrdering` — `POST /v1/{customer}/policies/groups:updateGroupPriorityOrdering`: Update a group priority ordering for an app.
- `chromepolicy.customers.policies.networks.defineCertificate` — `POST /v1/{customer}/policies/networks:defineCertificate`: Creates a certificate at a specified OU for a customer.
- `chromepolicy.customers.policies.networks.defineNetwork` — `POST /v1/{customer}/policies/networks:defineNetwork`: Define a new network.
- `chromepolicy.customers.policies.networks.removeCertificate` — `POST /v1/{customer}/policies/networks:removeCertificate`: Remove an existing certificate by guid.
- `chromepolicy.customers.policies.networks.removeNetwork` — `POST /v1/{customer}/policies/networks:removeNetwork`: Remove an existing network by guid.
- `chromepolicy.customers.policies.orgunits.batchInherit` — `POST /v1/{customer}/policies/orgunits:batchInherit`: Modify multiple policy values that are applied to a specific org unit so that they now inherit the…
- `chromepolicy.customers.policies.orgunits.batchModify` — `POST /v1/{customer}/policies/orgunits:batchModify`: Modify multiple policy values that are applied to a specific org unit.
- `chromepolicy.customers.policies.resolve` — `POST /v1/{customer}/policies:resolve`: Gets the resolved policy values for a list of policies that match a search query.
- `chromepolicy.customers.policySchemas.get` — `GET /v1/{name}`: Get a specific policy schema for a customer by its resource name.
- `chromepolicy.customers.policySchemas.list` — `GET /v1/{parent}/policySchemas`: Gets a list of policy schemas that match a specified filter value for a given customer.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-chromepolicy-v1-openapi/`.
