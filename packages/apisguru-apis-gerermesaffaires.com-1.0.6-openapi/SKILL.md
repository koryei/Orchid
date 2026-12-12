---
name: apisguru-apis-gerermesaffaires-com-1-0-6-openapi
description: Call the GererMesAffaires {REST:API} API (version 1.0.6, 280 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-gerermesaffaires.com-1.0.6-openapi. Use when a task mentions GererMesAffaires {REST:API} or operations such as GET /box/menus, GET /business-groups, POST /business-groups.
---

# GererMesAffaires {REST:API}

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the GererMesAffaires {REST:API} API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-gerermesaffaires.com-1.0.6-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-gerermesaffaires.com-1.0.6-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://sandbox.gerermesaffaires.com/api/v1/`.
4. Authentication: OAuth 2.0 (`gmaauth`).

## Operations (25 of 280 shown)

- `GET /box/menus`: Returns predefined folders and workbooks of the Box for all the spaces
- `GET /business-groups`: Returns a list of groups custom ordered by name
- `POST /business-groups`: Adds a group (only for managers and ADN collaborators)
- `PATCH /business-groups`: Modifies an object
- `GET /business-groups/all`: Returns list of groups custom for managers
- `GET /business-groups/{id}`: Returns a group
- `GET /business-groups/{id}/spaces`: Returns spaces of the business group with id
- `DELETE /business-groups/{id}/spaces/{spaceId}`: Remove a customer space from partner
- `POST /business-groups/{id}/spaces/{spaceId}/legal-entities/{personId}/customers/{folderId}/guest-in-space`: send an invitation to manager the private space of personId
- `POST /business-groups/{id}/spaces/{spaceId}/legal-entities/{personId}/customers/{folderId}/spaces`: Add a Space in a group
- `GET /hub/business-groups/{Id}/menus`: Returns predefined folders and workbooks of the Hub for all the spaces of the business group
- `POST /hub/documents`: Add a document (this document is analyzed to be saved in the correct folder and correct space)
- `GET /hub/menus`: Returns predefined folders and workbooks of the Hub for all the spaces
- `GET /hub/menus/all`: Returns predefined folders and workbooks of the Hub for all the spaces and customer spaces
- `POST /hub/payslips`: Add a payslip (this document is analyzed to be saved in the correct folder and correct space)
- `POST /hub/spaces/{spaceId}/documents`: Add a document in a space (this document is analyzed to be saved in the correct folder)
- `GET /hub/spaces/{spaceId}/menus`: Returns predefined folders and workbooks of the Hub for the space
- `POST /hub/spaces/{spaceId}/payslips`: Add a payslip in a space (this document is analyzed to be saved in the correct folder)
- `GET /menus`: Returns predefined entries
- `POST /menus/{menuId}/documents`: add a document to the target menuId
- `GET /profile`: Returns status of member
- `POST /profile`: create infos of profile
- `PATCH /profile`: modify infos of profile
- `PATCH /profile/email`: modify email of profile
- `GET /profile/id-file`: Returns status of member

## Verify

Run `bun test` inside `packages/apisguru-apis-gerermesaffaires.com-1.0.6-openapi/`.
