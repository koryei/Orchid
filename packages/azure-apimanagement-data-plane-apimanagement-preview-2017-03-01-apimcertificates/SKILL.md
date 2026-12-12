---
name: azure-apimanagement-data-plane-apimanagement-preview-2017-53b88
description: Call the ApiManagementClient API (version 2017-03-01, 4 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimcertificates. Use when a task mentions ApiManagementClient or operations such as CertificateList, CertificateGet, CertificateCreateOrUpdate.
---

# ApiManagementClient

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ApiManagementClient API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimcertificates/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimcertificates/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `{apimBaseUrl}`.
4. Authentication: API key (`apimkey`).

## Operations (4)

- `CertificateList` — `GET /certificates`: Lists a collection of all certificates in the specified service instance.
- `CertificateGet` — `GET /certificates/{certificateId}`: Gets the details of the certificate specified by its identifier.
- `CertificateCreateOrUpdate` — `PUT /certificates/{certificateId}`: Creates or updates the certificate being used for authentication with the backend.
- `CertificateDelete` — `DELETE /certificates/{certificateId}`: Deletes specific certificate.

## Verify

Run `bun test` inside `packages/azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimcertificates/`.
