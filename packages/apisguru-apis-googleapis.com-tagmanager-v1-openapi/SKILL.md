---
name: apisguru-apis-googleapis-com-tagmanager-v1-openapi
description: Call the Tag Manager API API (version v1, 49 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-tagmanager-v1-openapi. Use when a task mentions Tag Manager API or operations such as tagmanager.accounts.list, tagmanager.accounts.get, tagmanager.accounts.update.
---

# Tag Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Tag Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-tagmanager-v1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-tagmanager-v1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tagmanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 49 shown)

- `tagmanager.accounts.list` — `GET /tagmanager/v1/accounts`: Lists all GTM Accounts that a user has access to.
- `tagmanager.accounts.get` — `GET /tagmanager/v1/accounts/{accountId}`: Gets a GTM Account.
- `tagmanager.accounts.update` — `PUT /tagmanager/v1/accounts/{accountId}`: Updates a GTM Account.
- `tagmanager.accounts.containers.list` — `GET /tagmanager/v1/accounts/{accountId}/containers`: Lists all Containers that belongs to a GTM Account.
- `tagmanager.accounts.containers.create` — `POST /tagmanager/v1/accounts/{accountId}/containers`: Creates a Container.
- `tagmanager.accounts.containers.get` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}`: Gets a Container.
- `tagmanager.accounts.containers.update` — `PUT /tagmanager/v1/accounts/{accountId}/containers/{containerId}`: Updates a Container.
- `tagmanager.accounts.containers.delete` — `DELETE /tagmanager/v1/accounts/{accountId}/containers/{containerId}`: Deletes a Container.
- `tagmanager.accounts.containers.environments.list` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments`: Lists all GTM Environments of a GTM Container.
- `tagmanager.accounts.containers.environments.create` — `POST /tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments`: Creates a GTM Environment.
- `tagmanager.accounts.containers.environments.get` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}`: Gets a GTM Environment.
- `tagmanager.accounts.containers.environments.update` — `PUT /tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}`: Updates a GTM Environment.
- `tagmanager.accounts.containers.environments.delete` — `DELETE /tagmanager/v1/accounts/{accountId}/containers/{containerId}/environments/{environmentId}`: Deletes a GTM Environment.
- `tagmanager.accounts.containers.folders.list` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders`: Lists all GTM Folders of a Container.
- `tagmanager.accounts.containers.folders.create` — `POST /tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders`: Creates a GTM Folder.
- `tagmanager.accounts.containers.folders.get` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}`: Gets a GTM Folder.
- `tagmanager.accounts.containers.folders.update` — `PUT /tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}`: Updates a GTM Folder.
- `tagmanager.accounts.containers.folders.delete` — `DELETE /tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}`: Deletes a GTM Folder.
- `tagmanager.accounts.containers.folders.entities.list` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}/folders/{folderId}/entities`: List all entities in a GTM Folder.
- `tagmanager.accounts.containers.movefolders.update` — `PUT /tagmanager/v1/accounts/{accountId}/containers/{containerId}/move_folders/{folderId}`: Moves entities to a GTM Folder.
- `tagmanager.accounts.containers.reauthorizeenvironments.update` — `PUT /tagmanager/v1/accounts/{accountId}/containers/{containerId}/reauthorize_environments/{environmentId}`: Re-generates the authorization code for a GTM Environment.
- `tagmanager.accounts.containers.tags.list` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags`: Lists all GTM Tags of a Container.
- `tagmanager.accounts.containers.tags.create` — `POST /tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags`: Creates a GTM Tag.
- `tagmanager.accounts.containers.tags.get` — `GET /tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}`: Gets a GTM Tag.
- `tagmanager.accounts.containers.tags.update` — `PUT /tagmanager/v1/accounts/{accountId}/containers/{containerId}/tags/{tagId}`: Updates a GTM Tag.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-tagmanager-v1-openapi/`.
