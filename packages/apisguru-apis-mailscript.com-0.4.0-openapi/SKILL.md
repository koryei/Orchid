---
name: apisguru-apis-mailscript-com-0-4-0-openapi
description: Call the Mailscript API (version 0.4.0, 38 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-mailscript.com-0.4.0-openapi. Use when a task mentions Mailscript or operations such as getAllActions, addAction, updateAction.
---

# Mailscript

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Mailscript API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-mailscript.com-0.4.0-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-mailscript.com-0.4.0-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://api.mailscript.com/v2`.
4. Authentication: HTTP Bearer (`bearerAuth`).

## Operations (25 of 38 shown)

- `getAllActions` — `GET /actions`: Get all actions for the user
- `addAction` — `POST /actions`: Add an action
- `updateAction` — `PUT /actions/{action}`: Update an action key
- `deleteAction` — `DELETE /actions/{action}`: Delete an action
- `getAllAddresses` — `GET /addresses`: Get all addresses you have access to
- `addAddress` — `POST /addresses`: Claim a new Mailscript address
- `deleteAddress` — `DELETE /addresses/{address}`: Delete a mailscript address
- `getAllKeys` — `GET /addresses/{address}/keys`: List address keys
- `addKey` — `POST /addresses/{address}/keys`: Add address key
- `getKey` — `GET /addresses/{address}/keys/{key}`: Get address key
- `updateKey` — `PUT /addresses/{address}/keys/{key}`: Update an address key
- `deleteKey` — `DELETE /addresses/{address}/keys/{key}`: Delete address key
- `getDaemonToken` — `GET /daemons/{daemon}/token`: Get a token for opening a daemon connection
- `getAllDomains` — `GET /domains`: Get all domains you have access to
- `addDomain` — `POST /domains`: Claim a new Domain
- `getDomainVerify` — `GET /domains/verify/{domain}`: Get domain verification
- `CheckDomainVerify` — `POST /domains/verify/{domain}`: Check a new Domain
- `removeDomainVerify` — `DELETE /domains/{domain}`: Remove a domain
- `getAllInputs` — `GET /inputs`: Get all inputs you have access to
- `getAllIntegrations` — `GET /integrations`: Get all integrations for the user
- `deleteIntegration` — `DELETE /integrations/{integration}`: Delete an integration
- `send` — `POST /send`: Send an email
- `getAllTriggers` — `GET /triggers`: Get all triggers you have access to
- `addTrigger` — `POST /triggers`: Setup a trigger
- `updateTrigger` — `PUT /triggers/{trigger}`: Update a trigger

## Verify

Run `bun test` inside `packages/apisguru-apis-mailscript.com-0.4.0-openapi/`.
