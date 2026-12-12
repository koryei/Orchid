---
name: apisguru-apis-uebermaps-com-2-0-swagger
description: Call the uebermaps API endpoints API (version 2.0, 56 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-uebermaps.com-2.0-swagger. Use when a task mentions uebermaps API endpoints or operations such as PATCH /account, DELETE /attachments/{id}, POST /authentication.
---

# uebermaps API endpoints

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the uebermaps API endpoints API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-uebermaps.com-2.0-swagger/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-uebermaps.com-2.0-swagger/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `//uebermaps.com/api/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 56 shown)

- `PATCH /account`: Update account
- `DELETE /attachments/{id}`: Delete attachment
- `POST /authentication`: Sign in user
- `GET /collaborator_invitations`: List your collaborator invitations
- `POST /collaborator_invitations`: Invite user to collaborate on map
- `GET /collaborator_invitations/{id}`: Show collaborator invitation
- `DELETE /collaborator_invitations/{id}`: Delete collaborator invitation
- `PATCH /collaborator_invitations/{id}`: Accept collaborator invitation.
- `DELETE /comments/{id}`: Delete comment
- `PATCH /comments/{id}`: Update comment
- `GET /events`: List your own events
- `GET /events/{id}`: Get event
- `DELETE /events/{id}`: Delete event
- `PATCH /events/{id}`: Update event
- `GET /maps`: List your own maps
- `POST /maps`: Create map
- `GET /maps/search`: Search maps
- `GET /maps/{id}`: Get map
- `DELETE /maps/{id}`: Delete map
- `PATCH /maps/{id}`: Update map
- `GET /maps/{id}/attachments`: List attachments for a given map
- `POST /maps/{id}/attachments`: Upload map attachment
- `GET /maps/{id}/collaborators/`: List collaborators of a map
- `DELETE /maps/{id}/collaborators/{user_id}`: Delete collaboration
- `PATCH /maps/{id}/collaborators/{user_id}`: Update collaborator

## Verify

Run `bun test` inside `packages/apisguru-apis-uebermaps.com-2.0-swagger/`.
