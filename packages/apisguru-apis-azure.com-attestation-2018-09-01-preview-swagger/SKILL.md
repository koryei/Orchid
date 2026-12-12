---
name: apisguru-apis-azure-com-attestation-2018-09-01-preview-swagger
description: Call the AttestationClient API (version 2018-09-01-preview, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-attestation-2018-09-01-preview-swagger. Use when a task mentions AttestationClient or operations such as MetadataConfigurationGet, CertsGet, PolicyGet.
---

# AttestationClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AttestationClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-attestation-2018-09-01-preview-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-attestation-2018-09-01-preview-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://azure.local`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `MetadataConfigurationGet` — `GET /.well-known/openid-configuration`: Retrieves the OpenID Configuration data for the Azure Attestation Service
- `CertsGet` — `GET /certs`: Retrieves the OpenID Configuration data for the Azure Attestation Service
- `PolicyGet` — `GET /operations/policy/current`: Retrieves the current policy for a given kind of TEE.
- `PolicySet` — `PUT /operations/policy/current`: Sets the policy for a given kind of TEE.
- `PolicyReset` — `POST /operations/policy/current`: Resets the attestation policy for the specified tenant and reverts to the default policy.
- `PolicyPrepareToSet` — `POST /operations/policy/updatepolicy`: Accepts a new policy document and returns a JWT which expresses used in preparation to set…

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-attestation-2018-09-01-preview-swagger/`.
