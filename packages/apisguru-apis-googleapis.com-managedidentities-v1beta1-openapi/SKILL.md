---
name: apisguru-apis-googleapis-com-managedidentities-v1beta1-openapi
description: Call the Managed Service for Microsoft Active Directory API API (version v1beta1, 28 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-managedidentities-v1beta1-openapi. Use when a task mentions Managed Service for Microsoft Active Directory API or operations such as managedidentities.projects.locations.global.domains.checkMigrationPermission, managedidentities.projects.locations.global.domains.disableMigration, managedidentities.projects.locations.global.domains.domainJoinMachine.
---

# Managed Service for Microsoft Active Directory API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Managed Service for Microsoft Active Directory API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-managedidentities-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-managedidentities-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://managedidentities.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 28 shown)

- `managedidentities.projects.locations.global.domains.checkMigrationPermission` — `POST /v1beta1/{domain}:checkMigrationPermission`: CheckMigrationPermission API gets the current state of DomainMigration
- `managedidentities.projects.locations.global.domains.disableMigration` — `POST /v1beta1/{domain}:disableMigration`: Disable Domain Migration
- `managedidentities.projects.locations.global.domains.domainJoinMachine` — `POST /v1beta1/{domain}:domainJoinMachine`: DomainJoinMachine API joins a Compute Engine VM to the domain
- `managedidentities.projects.locations.global.domains.enableMigration` — `POST /v1beta1/{domain}:enableMigration`: Enable Domain Migration
- `managedidentities.projects.locations.global.domains.extendSchema` — `POST /v1beta1/{domain}:extendSchema`: Extend Schema for Domain
- `managedidentities.projects.locations.global.peerings.get` — `GET /v1beta1/{name}`: Gets details of a single Peering.
- `managedidentities.projects.locations.global.peerings.delete` — `DELETE /v1beta1/{name}`: Deletes identified Peering.
- `managedidentities.projects.locations.global.peerings.patch` — `PATCH /v1beta1/{name}`: Updates the labels for specified Peering.
- `managedidentities.projects.locations.global.domains.getLdapssettings` — `GET /v1beta1/{name}/ldapssettings`: Gets the domain ldaps settings.
- `managedidentities.projects.locations.global.domains.updateLdapssettings` — `PATCH /v1beta1/{name}/ldapssettings`: Patches a single ldaps settings.
- `managedidentities.projects.locations.list` — `GET /v1beta1/{name}/locations`: Lists information about the supported locations for this service.
- `managedidentities.projects.locations.global.domains.attachTrust` — `POST /v1beta1/{name}:attachTrust`: Adds an AD trust to a domain.
- `managedidentities.projects.locations.global.operations.cancel` — `POST /v1beta1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `managedidentities.projects.locations.global.domains.detachTrust` — `POST /v1beta1/{name}:detachTrust`: Removes an AD trust.
- `managedidentities.projects.locations.global.domains.reconfigureTrust` — `POST /v1beta1/{name}:reconfigureTrust`: Updates the DNS conditional forwarder.
- `managedidentities.projects.locations.global.domains.resetAdminPassword` — `POST /v1beta1/{name}:resetAdminPassword`: Resets a domain's administrator password.
- `managedidentities.projects.locations.global.domains.restore` — `POST /v1beta1/{name}:restore`: RestoreBackup restores domain mentioned in the RestoreBackupRequest
- `managedidentities.projects.locations.global.domains.validateTrust` — `POST /v1beta1/{name}:validateTrust`: Validates a trust state, that the target domain is reachable, and that the target domain is able…
- `managedidentities.projects.locations.global.domains.backups.list` — `GET /v1beta1/{parent}/backups`: Lists Backup in a given project.
- `managedidentities.projects.locations.global.domains.backups.create` — `POST /v1beta1/{parent}/backups`: Creates a Backup for a domain.
- `managedidentities.projects.locations.global.domains.list` — `GET /v1beta1/{parent}/domains`: Lists domains in a project.
- `managedidentities.projects.locations.global.domains.create` — `POST /v1beta1/{parent}/domains`: Creates a Microsoft AD domain.
- `managedidentities.projects.locations.global.peerings.list` — `GET /v1beta1/{parent}/peerings`: Lists Peerings in a given project.
- `managedidentities.projects.locations.global.peerings.create` — `POST /v1beta1/{parent}/peerings`: Creates a Peering for Managed AD instance.
- `managedidentities.projects.locations.global.domains.sqlIntegrations.list` — `GET /v1beta1/{parent}/sqlIntegrations`: Lists SqlIntegrations in a given domain.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-managedidentities-v1beta1-openapi/`.
