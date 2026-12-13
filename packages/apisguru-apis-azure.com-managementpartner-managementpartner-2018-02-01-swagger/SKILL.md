---
name: apisguru-apis-azure-com-managementpartner-managementpartne-81a06
description: Call the ACE Provisioning ManagementPartner API (version 2018-02-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-managementpartner-managementpartner-2018-02-01-swagger. Use when a task mentions ACE Provisioning ManagementPartner or operations such as OperationList, PartnersGet, PartnerGet.
---

# ACE Provisioning ManagementPartner

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ACE Provisioning ManagementPartner API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-managementpartner-managementpartner-2018-02-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-managementpartner-managementpartner-2018-02-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `OperationList` — `GET /providers/Microsoft.ManagementPartner/operations`: Get operations.
- `PartnersGet` — `GET /providers/Microsoft.ManagementPartner/partners`: Get a specific Partner.
- `PartnerGet` — `GET /providers/Microsoft.ManagementPartner/partners/{partnerId}`: Get a specific Partner.
- `PartnerCreate` — `PUT /providers/Microsoft.ManagementPartner/partners/{partnerId}`: Create a specific Partner.
- `PartnerDelete` — `DELETE /providers/Microsoft.ManagementPartner/partners/{partnerId}`: Delete a specific Partner.
- `PartnerUpdate` — `PATCH /providers/Microsoft.ManagementPartner/partners/{partnerId}`: Update a specific Partner.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-managementpartner-managementpartner-2018-02-01-swagger/`.
