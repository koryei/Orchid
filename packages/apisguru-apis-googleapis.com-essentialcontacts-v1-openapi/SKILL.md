---
name: apisguru-apis-googleapis-com-essentialcontacts-v1-openapi
description: Call the Essential Contacts API API (version v1, 7 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-essentialcontacts-v1-openapi. Use when a task mentions Essential Contacts API or operations such as essentialcontacts.projects.contacts.get, essentialcontacts.projects.contacts.delete, essentialcontacts.projects.contacts.patch.
---

# Essential Contacts API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Essential Contacts API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-essentialcontacts-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-essentialcontacts-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://essentialcontacts.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (7)

- `essentialcontacts.projects.contacts.get` — `GET /v1/{name}`: Gets a single contact.
- `essentialcontacts.projects.contacts.delete` — `DELETE /v1/{name}`: Deletes a contact.
- `essentialcontacts.projects.contacts.patch` — `PATCH /v1/{name}`: Updates a contact.
- `essentialcontacts.projects.contacts.list` — `GET /v1/{parent}/contacts`: Lists the contacts that have been set on a resource.
- `essentialcontacts.projects.contacts.create` — `POST /v1/{parent}/contacts`: Adds a new contact for a resource.
- `essentialcontacts.projects.contacts.compute` — `GET /v1/{parent}/contacts:compute`: Lists all contacts for the resource that are subscribed to the specified notification categories…
- `essentialcontacts.projects.contacts.sendTestMessage` — `POST /v1/{resource}/contacts:sendTestMessage`: Allows a contact admin to send a test message to contact to verify that it has been configured…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-essentialcontacts-v1-openapi/`.
