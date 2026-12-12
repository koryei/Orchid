---
name: apisguru-apis-googleapis-com-tagmanager-v2-openapi
description: Call the Tag Manager API API (version v2, 54 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-tagmanager-v2-openapi. Use when a task mentions Tag Manager API or operations such as tagmanager.accounts.list, tagmanager.accounts.containers.lookup, tagmanager.accounts.containers.workspaces.builtinvariables.list.
---

# Tag Manager API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Tag Manager API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-tagmanager-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-tagmanager-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://tagmanager.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 54 shown)

- `tagmanager.accounts.list` — `GET /tagmanager/v2/accounts`: Lists all GTM Accounts that a user has access to.
- `tagmanager.accounts.containers.lookup` — `GET /tagmanager/v2/accounts/containers:lookup`: Looks up a Container by destination ID.
- `tagmanager.accounts.containers.workspaces.builtinvariables.list` — `GET /tagmanager/v2/{parent}/built_in_variables`: Lists all the enabled Built-In Variables of a GTM Container.
- `tagmanager.accounts.containers.workspaces.builtinvariables.create` — `POST /tagmanager/v2/{parent}/built_in_variables`: Creates one or more GTM Built-In Variables.
- `tagmanager.accounts.containers.workspaces.clients.list` — `GET /tagmanager/v2/{parent}/clients`: Lists all GTM Clients of a GTM container workspace.
- `tagmanager.accounts.containers.workspaces.clients.create` — `POST /tagmanager/v2/{parent}/clients`: Creates a GTM Client.
- `tagmanager.accounts.containers.list` — `GET /tagmanager/v2/{parent}/containers`: Lists all Containers that belongs to a GTM Account.
- `tagmanager.accounts.containers.create` — `POST /tagmanager/v2/{parent}/containers`: Creates a Container.
- `tagmanager.accounts.containers.destinations.list` — `GET /tagmanager/v2/{parent}/destinations`: Lists all Destinations linked to a GTM Container.
- `tagmanager.accounts.containers.destinations.link` — `POST /tagmanager/v2/{parent}/destinations:link`: Adds a Destination to this Container and removes it from the Container to which it is currently…
- `tagmanager.accounts.containers.environments.list` — `GET /tagmanager/v2/{parent}/environments`: Lists all GTM Environments of a GTM Container.
- `tagmanager.accounts.containers.environments.create` — `POST /tagmanager/v2/{parent}/environments`: Creates a GTM Environment.
- `tagmanager.accounts.containers.workspaces.folders.list` — `GET /tagmanager/v2/{parent}/folders`: Lists all GTM Folders of a Container.
- `tagmanager.accounts.containers.workspaces.folders.create` — `POST /tagmanager/v2/{parent}/folders`: Creates a GTM Folder.
- `tagmanager.accounts.containers.workspaces.gtagconfig.list` — `GET /tagmanager/v2/{parent}/gtag_config`: Lists all Google tag configs in a Container.
- `tagmanager.accounts.containers.workspaces.gtagconfig.create` — `POST /tagmanager/v2/{parent}/gtag_config`: Creates a Google tag config.
- `tagmanager.accounts.containers.workspaces.tags.list` — `GET /tagmanager/v2/{parent}/tags`: Lists all GTM Tags of a Container.
- `tagmanager.accounts.containers.workspaces.tags.create` — `POST /tagmanager/v2/{parent}/tags`: Creates a GTM Tag.
- `tagmanager.accounts.containers.workspaces.templates.list` — `GET /tagmanager/v2/{parent}/templates`: Lists all GTM Templates of a GTM container workspace.
- `tagmanager.accounts.containers.workspaces.templates.create` — `POST /tagmanager/v2/{parent}/templates`: Creates a GTM Custom Template.
- `tagmanager.accounts.containers.workspaces.transformations.list` — `GET /tagmanager/v2/{parent}/transformations`: Lists all GTM Transformations of a GTM container workspace.
- `tagmanager.accounts.containers.workspaces.transformations.create` — `POST /tagmanager/v2/{parent}/transformations`: Creates a GTM Transformation.
- `tagmanager.accounts.containers.workspaces.triggers.list` — `GET /tagmanager/v2/{parent}/triggers`: Lists all GTM Triggers of a Container.
- `tagmanager.accounts.containers.workspaces.triggers.create` — `POST /tagmanager/v2/{parent}/triggers`: Creates a GTM Trigger.
- `tagmanager.accounts.userpermissions.list` — `GET /tagmanager/v2/{parent}/user_permissions`: List all users that have access to the account along with Account and Container user access…

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-tagmanager-v2-openapi/`.
