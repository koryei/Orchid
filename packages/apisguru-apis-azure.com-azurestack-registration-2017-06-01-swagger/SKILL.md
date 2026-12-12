---
name: apisguru-apis-azure-com-azurestack-registration-2017-06-01-0ceed
description: Call the Azure Stack Azure Bridge Client API (version 2017-06-01, 6 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-azure.com-azurestack-registration-2017-06-01-swagger. Use when a task mentions Azure Stack Azure Bridge Client or operations such as RegistrationsList, RegistrationsGet, RegistrationsCreateOrUpdate.
---

# Azure Stack Azure Bridge Client

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Azure Stack Azure Bridge Client API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-azure.com-azurestack-registration-2017-06-01-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-azure.com-azurestack-registration-2017-06-01-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management.azure.com`.
4. Authentication: OAuth 2.0 (`azureauth`).

## Operations (6)

- `RegistrationsList` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations`: Returns a list of all registrations.
- `RegistrationsGet` — `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}`: Returns the properties of an Azure Stack registration.
- `RegistrationsCreateOrUpdate` — `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}`: Create or update an Azure Stack registration.
- `RegistrationsDelete` — `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}`: Delete the requested Azure Stack registration.
- `RegistrationsUpdate` — `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}`: Patch an Azure Stack registration.
- `RegistrationsGetActivationKey` — `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroup}/providers/Microsoft.AzureStack/registrations/{registrationName}/getactivationkey`: Returns Azure Stack Activation Key.

## Verify

Run `bun test` inside `packages/apisguru-apis-azure.com-azurestack-registration-2017-06-01-swagger/`.
