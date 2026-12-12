---
name: apisguru-apis-azure-com-web-certificates-2016-03-01-swagger
description: Call the Certificates API Client API (version 2016-03-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-web-certificates-2016-03-01-swagger. Use when a task mentions Certificates API Client or operations such as CertificatesList, CertificatesListByResourceGroup, CertificatesGet.
---

# Certificates API Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Certificates API Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-web-certificates-2016-03-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-web-certificates-2016-03-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `CertificatesList` — `GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/certificates`: Get all certificates for a subscription.
- `CertificatesListByResourceGroup` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates`: Get all certificates in a resource group.
- `CertificatesGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`: Get a certificate.
- `CertificatesCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`: Create or update a certificate.
- `CertificatesDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`: Delete a certificate.
- `CertificatesUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/certificates/{name}`: Create or update a certificate.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-web-certificates-2016-03-01-swagger/`.
