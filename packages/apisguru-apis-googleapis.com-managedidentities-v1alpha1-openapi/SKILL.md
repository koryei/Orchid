---
name: apisguru-apis-googleapis-com-managedidentities-v1alpha1-openapi
description: Call the Managed Service for Microsoft Active Directory API API (version v1alpha1, 29 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi. Use when a task mentions Managed Service for Microsoft Active Directory API or operations such as managedidentities.projects.locations.global.domains.checkMigrationPermission, managedidentities.projects.locations.global.domains.disableMigration, managedidentities.projects.locations.global.domains.domainJoinMachine.
---

# Managed Service for Microsoft Active Directory API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Managed Service for Microsoft Active Directory API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://managedidentities.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 29 shown)

- `managedidentities.projects.locations.global.domains.checkMigrationPermission` — `POST /v1alpha1/{domain}:checkMigrationPermission`: AuditMigration API gets the current state of DomainMigration
- `managedidentities.projects.locations.global.domains.disableMigration` — `POST /v1alpha1/{domain}:disableMigration`: Disable Domain Migration
- `managedidentities.projects.locations.global.domains.domainJoinMachine` — `POST /v1alpha1/{domain}:domainJoinMachine`: DomainJoinMachine API joins a Compute Engine VM to the domain
- `managedidentities.projects.locations.global.domains.enableMigration` — `POST /v1alpha1/{domain}:enableMigration`: Enable Domain Migration
- `managedidentities.projects.locations.global.domains.extendSchema` — `POST /v1alpha1/{domain}:extendSchema`: Extend Schema for Domain
- `managedidentities.projects.locations.global.peerings.get` — `GET /v1alpha1/{name}`: Gets details of a single Peering.
- `managedidentities.projects.locations.global.peerings.delete` — `DELETE /v1alpha1/{name}`: Deletes identified Peering.
- `managedidentities.projects.locations.global.peerings.patch` — `PATCH /v1alpha1/{name}`: Updates the labels for specified Peering.
- `managedidentities.projects.locations.global.domains.getLdapssettings` — `GET /v1alpha1/{name}/ldapssettings`: Gets the domain ldaps settings.
- `managedidentities.projects.locations.global.domains.updateLdapssettings` — `PATCH /v1alpha1/{name}/ldapssettings`: Patches a single ldaps settings.
- `managedidentities.projects.locations.list` — `GET /v1alpha1/{name}/locations`: Lists information about the supported locations for this service.
- `managedidentities.projects.locations.global.operations.list` — `GET /v1alpha1/{name}/operations`: Lists operations that match the specified filter in the request.
- `managedidentities.projects.locations.global.domains.attachTrust` — `POST /v1alpha1/{name}:attachTrust`: Adds AD trust in a given domain.
- `managedidentities.projects.locations.global.operations.cancel` — `POST /v1alpha1/{name}:cancel`: Starts asynchronous cancellation on a long-running operation.
- `managedidentities.projects.locations.global.domains.detachTrust` — `POST /v1alpha1/{name}:detachTrust`: Removes identified trust.
- `managedidentities.projects.locations.global.domains.reconfigureTrust` — `POST /v1alpha1/{name}:reconfigureTrust`: Updates the dns conditional forwarder.
- `managedidentities.projects.locations.global.domains.resetAdminPassword` — `POST /v1alpha1/{name}:resetAdminPassword`: Resets managed identities admin password identified by managedidentitiesadminname
- `managedidentities.projects.locations.global.domains.restore` — `POST /v1alpha1/{name}:restore`: RestoreDomain restores domain backup mentioned in the RestoreDomainRequest
- `managedidentities.projects.locations.global.domains.validateTrust` — `POST /v1alpha1/{name}:validateTrust`: Validate the trust state Operation
- `managedidentities.projects.locations.global.domains.backups.list` — `GET /v1alpha1/{parent}/backups`: Lists Backup in a given project.
- `managedidentities.projects.locations.global.domains.backups.create` — `POST /v1alpha1/{parent}/backups`: Creates a Backup for a domain.
- `managedidentities.projects.locations.global.domains.list` — `GET /v1alpha1/{parent}/domains`: Lists Domains in a given project.
- `managedidentities.projects.locations.global.domains.create` — `POST /v1alpha1/{parent}/domains`: Creates a Microsoft AD Domain in a given project.
- `managedidentities.projects.locations.global.peerings.list` — `GET /v1alpha1/{parent}/peerings`: Lists Peerings in a given project.
- `managedidentities.projects.locations.global.peerings.create` — `POST /v1alpha1/{parent}/peerings`: Creates a Peering for Managed AD instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-managedidentities-v1alpha1-openapi/`.
