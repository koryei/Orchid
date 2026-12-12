---
name: apisguru-apis-combell-com-v2-openapi
description: Call the Public Api API (version v2, 75 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-combell.com-v2-openapi. Use when a task mentions Public Api or operations such as GetAccounts, CreateAccount, GetAccount.
---

# Public Api

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Public Api API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-combell.com-v2-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-combell.com-v2-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `/v2`.
4. Authentication: none declared in the OpenAPI document.

## Operations (25 of 75 shown)

- `GetAccounts` — `GET /accounts`: Overview of accounts
- `CreateAccount` — `POST /accounts`: Create a new account
- `GetAccount` — `GET /accounts/{accountId}`: Get a specific account
- `GET /dns/{domainName}/records`: Get records
- `POST /dns/{domainName}/records`: Create a record
- `GET /dns/{domainName}/records/{recordId}`: Get specific record
- `PUT /dns/{domainName}/records/{recordId}`: Edit a record
- `DELETE /dns/{domainName}/records/{recordId}`: Delete a record
- `GetDomains` — `GET /domains`: Overviews of domains
- `Register` — `POST /domains/registrations`: Register a domain
- `Transfer` — `POST /domains/transfers`: Transfer a domain
- `GetDomain` — `GET /domains/{domainName}`: Details of a domain
- `EditNameServers` — `PUT /domains/{domainName}/nameservers`: Edit domain name servers
- `ConfigureDomain` — `PUT /domains/{domainName}/renew`: Edit domain name renew state
- `GetLinuxHostings` — `GET /linuxhostings`: Overview of linux hostings
- `GetLinuxHosting` — `GET /linuxhostings/{domainName}`: Linux hosting detail
- `ConfigureFtp` — `PUT /linuxhostings/{domainName}/ftp/configuration`: Configure FTP
- `ChangeApcu` — `PUT /linuxhostings/{domainName}/phpsettings/apcu`: Configure PHP APCu setting
- `GetAvailablePhpVersions` — `GET /linuxhostings/{domainName}/phpsettings/availableversions`: Get the available PHP versions.
- `ChangePhpMemoryLimit` — `PUT /linuxhostings/{domainName}/phpsettings/memorylimit`: Configure PHP memory limit
- `ChangePhpVersion` — `PUT /linuxhostings/{domainName}/phpsettings/version`: Change the Linux hosting PHP version.
- `GetScheduledTasks` — `GET /linuxhostings/{domainName}/scheduledtasks`: Overview of scheduled tasks
- `AddScheduledTasks` — `POST /linuxhostings/{domainName}/scheduledtasks`: Add a scheduled task
- `GetScheduledTask` — `GET /linuxhostings/{domainName}/scheduledtasks/{scheduledTaskId}`: Get scheduled task detail
- `ConfigureScheduledTask` — `PUT /linuxhostings/{domainName}/scheduledtasks/{scheduledTaskId}`: Configure a scheduled task

## Verify

Run `bun test` inside `packages/apisguru-apis-combell.com-v2-openapi/`.
