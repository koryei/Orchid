---
name: apisguru-apis-id4i-de-1-0-2-openapi
description: Call the ID4i API API (version 1.0.2, 107 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-id4i.de-1.0.2-openapi. Use when a task mentions ID4i API or operations such as verifyPasswordReset, requestPasswordReset, completeRegistration.
---

# ID4i API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the ID4i API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-id4i.de-1.0.2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-id4i.de-1.0.2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//backend.id4i.de`.
4. Authentication: API key (`Authorization`).

## Operations (25 of 107 shown)

- `verifyPasswordReset` — `PUT /account/password`: Verify password reset
- `requestPasswordReset` — `POST /account/password`: Request password reset
- `completeRegistration` — `PUT /account/registration`: Complete registration
- `registerUser` — `POST /account/registration`: Register user
- `verifyUserRegistration` — `POST /account/verification`: Verify registration
- `listAllApiKeysOfOrganization` — `GET /api/v1/apikeys`: Find API key by organization
- `createNewApiKey` — `POST /api/v1/apikeys`: Create API key
- `listAllApiKeyPrivileges` — `GET /api/v1/apikeys/privileges`: List all privileges
- `getApiKey` — `GET /api/v1/apikeys/{key}`: Show API key
- `updateApiKey` — `PUT /api/v1/apikeys/{key}`: Update API keys
- `deleteApiKey` — `DELETE /api/v1/apikeys/{key}`: Delete API key
- `listApiKeyPrivileges` — `GET /api/v1/apikeys/{key}/privileges`: List privileges
- `addApiKeyPrivilege` — `POST /api/v1/apikeys/{key}/privileges`: Add privilege
- `removeApiKeyPrivilege` — `DELETE /api/v1/apikeys/{key}/privileges`: Remove privilege
- `listId4ns` — `GET /api/v1/apikeys/{key}/privileges/{privilege}/id4ns`: ID4ns of a privilege
- `addApiKeyPrivilegeForId4ns` — `POST /api/v1/apikeys/{key}/privileges/{privilege}/id4ns`: Add ID4ns of a privilege
- `removeApiKeyPrivilegeForId4ns` — `DELETE /api/v1/apikeys/{key}/privileges/{privilege}/id4ns`: Remove id4ns of a privilege
- `getSumForOrganization` — `GET /api/v1/billing/{organizationId}`: Get billing amount of services for a given organization
- `getPositionsForOrganization` — `GET /api/v1/billing/{organizationId}/positions`: Get billing positions for a given organization
- `listOrganizationChangeLog` — `GET /api/v1/changelog/organization/{organizationId}/`: List change log entries of an organization
- `createCollection` — `POST /api/v1/collections`: Create collection
- `findCollection` — `GET /api/v1/collections/{id4n}`: Find collection
- `deleteCollection` — `DELETE /api/v1/collections/{id4n}`: Delete collection
- `updateCollection` — `PATCH /api/v1/collections/{id4n}`: Update collection
- `listElementsOfCollection` — `GET /api/v1/collections/{id4n}/elements`: List contents of the collection

## Verify

Run `bun test` inside `packages/apisguru-apis-id4i.de-1.0.2-openapi/`.
