---
name: apisguru-apis-googleapis-com-managedidentities-v1alpha1-openapi
description: Call the Managed Service for Microsoft Active Directory API (version v1alpha1, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi. Use when a task mentions Managed Service for Microsoft Active Directory API, Managed AD, LDAPS settings, domain trusts, or operations such as managedidentities.projects.locations.global.domains.list and managedidentities.projects.locations.global.domains.backups.create.
---

# Managed Service for Microsoft Active Directory API

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to read or change Microsoft Active Directory (AD) resources hosted by Google Cloud, and you want a typed client or ready-made MCP tools instead of writing HTTP calls by hand.

Concrete phrases that should trigger it:

- "List the Managed AD domains in my project" or "which domains exist in `projects/p/locations/global`?" → `listDomains`.
- "Create a new Active Directory domain for `corp.example.com`" → `createDomain`.
- "List the backups of a domain" or "take an on-demand backup before the change" → `listBackups`, `createBackup`.
- "Restore the domain from backup `abc123`" → `restoreDomain`.
- "Attach, detach, reconfigure or validate a trust with the on-prem forest" → `attachTrust`, `detachTrust`, `reconfigureTrust`, `validateTrust`.
- "Turn on LDAPS for the domain" or "upload a certificate for LDAPS" → `getLdapsSettings`, `updateLdapsSettings`.
- "Reset the admin password of the domain" → `resetAdminPassword`.
- "Check whether this domain can migrate" or "enable or disable domain migration" → `checkMigrationPermission`, `enableMigration`, `disableMigration`.
- "Join this Compute Engine VM to the domain" → `domainJoinMachine`.
- "List the peerings, or create one for the Managed AD instance" → `listPeerings`, `createPeering`, `getPeering`.
- "Which SQL Server instances are integrated with this domain?" → `listSqlIntegrations`.
- "Who can read this peering resource?" or "grant a role on it" → `getIamPolicy`, `setIamPolicy`, `testIamPermissions`.
- "Is the long-running operation still running? Cancel it." → `listOperations`, `cancelOperation`.
- "Which regions does the service support?" → `listLocations`.

## How to use it

1. SDK (software development kit): the client lives in `src/client.ts`. `SDK_ENDPOINTS` lists every operation as method, path and operation id. Use `createClient(options)` or `new ManagedIdentitiesClient(options)`.
2. MCP (Model Context Protocol, a tool interface for AI assistants): the tools live in `src/mcp.ts`. `MCP_TOOLS` has one tool per operation, each with a strict Zod input schema, and `createMcpServer(client)` wires them to the SDK.
3. Base URL: `https://managedidentities.googleapis.com`. Override it with the `baseUrl` option.
4. Authentication: OAuth 2.0 (`Oauth2` implicit flow, `Oauth2c` authorization-code flow), scope `https://www.googleapis.com/auth/cloud-platform`. Pass a token as `accessToken`; the client sends `Authorization: Bearer <token>`.
5. Tool names drop the `managedidentities` prefix and join the rest with underscores in lower snake case, for example `projects_locations_global_domains_list`.

## Operations (29)

Every operation is available; the full table with descriptions is in [`README.md`](README.md). The groups:

- **Domains**: list, create, check migration permission, enable or disable migration, join a machine, extend schema, reset admin password, restore, validate trust, attach, detach and reconfigure trust, get and update LDAPS settings.
- **Backups**: list and create.
- **Peerings**: list, create, get, patch, delete, and the IAM calls get, set and test permissions.
- **SQL integrations**: list.
- **Locations and operations**: list locations, list operations, cancel an operation.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi/`.
