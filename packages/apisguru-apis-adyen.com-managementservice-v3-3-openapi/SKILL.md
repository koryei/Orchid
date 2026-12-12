---
name: apisguru-apis-adyen-com-managementservice-v3-3-openapi
description: Call the Management API API (version 3, 132 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-adyen.com-managementservice-v3-3-openapi. Use when a task mentions Management API or operations such as get-companies, get-companies-companyId, get-companies-companyId-androidApps.
---

# Management API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Management API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-adyen.com-managementservice-v3-3-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-adyen.com-managementservice-v3-3-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://management-test.adyen.com/v3`.
4. Authentication: API key (`ApiKeyAuth`), HTTP Basic (`BasicAuth`).

## Operations (25 of 132 shown)

- `get-companies` — `GET /companies`: Get a list of company accounts
- `get-companies-companyId` — `GET /companies/{companyId}`: Get a company account
- `get-companies-companyId-androidApps` — `GET /companies/{companyId}/androidApps`: Get a list of Android apps
- `post-companies-companyId-androidApps` — `POST /companies/{companyId}/androidApps`: Upload Android App
- `get-companies-companyId-androidApps-id` — `GET /companies/{companyId}/androidApps/{id}`: Get Android app
- `get-companies-companyId-androidCertificates` — `GET /companies/{companyId}/androidCertificates`: Get a list of Android certificates
- `get-companies-companyId-apiCredentials` — `GET /companies/{companyId}/apiCredentials`: Get a list of API credentials
- `post-companies-companyId-apiCredentials` — `POST /companies/{companyId}/apiCredentials`: Create an API credential.
- `get-companies-companyId-apiCredentials-apiCredentialId` — `GET /companies/{companyId}/apiCredentials/{apiCredentialId}`: Get an API credential
- `patch-companies-companyId-apiCredentials-apiCredentialId` — `PATCH /companies/{companyId}/apiCredentials/{apiCredentialId}`: Update an API credential.
- `get-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins` — `GET /companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins`: Get a list of allowed origins
- `post-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins` — `POST /companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins`: Create an allowed origin
- `get-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins-originId` — `GET /companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins/{originId}`: Get an allowed origin
- `delete-companies-companyId-apiCredentials-apiCredentialId-allowedOrigins-originId` — `DELETE /companies/{companyId}/apiCredentials/{apiCredentialId}/allowedOrigins/{originId}`: Delete an allowed origin
- `post-companies-companyId-apiCredentials-apiCredentialId-generateApiKey` — `POST /companies/{companyId}/apiCredentials/{apiCredentialId}/generateApiKey`: Generate new API key
- `post-companies-companyId-apiCredentials-apiCredentialId-generateClientKey` — `POST /companies/{companyId}/apiCredentials/{apiCredentialId}/generateClientKey`: Generate new client key
- `get-companies-companyId-billingEntities` — `GET /companies/{companyId}/billingEntities`: Get a list of billing entities
- `get-companies-companyId-merchants` — `GET /companies/{companyId}/merchants`: Get a list of merchant accounts
- `get-companies-companyId-shippingLocations` — `GET /companies/{companyId}/shippingLocations`: Get a list of shipping locations
- `post-companies-companyId-shippingLocations` — `POST /companies/{companyId}/shippingLocations`: Create a shipping location
- `get-companies-companyId-terminalActions` — `GET /companies/{companyId}/terminalActions`: Get a list of terminal actions
- `get-companies-companyId-terminalActions-actionId` — `GET /companies/{companyId}/terminalActions/{actionId}`: Get terminal action
- `get-companies-companyId-terminalLogos` — `GET /companies/{companyId}/terminalLogos`: Get the terminal logo
- `patch-companies-companyId-terminalLogos` — `PATCH /companies/{companyId}/terminalLogos`: Update the terminal logo
- `get-companies-companyId-terminalModels` — `GET /companies/{companyId}/terminalModels`: Get a list of terminal models

## Verify

Run `bun test` inside `packages/apisguru-apis-adyen.com-managementservice-v3-3-openapi/`.
