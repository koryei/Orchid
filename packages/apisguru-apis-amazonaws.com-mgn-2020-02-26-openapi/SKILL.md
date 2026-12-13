---
name: apisguru-apis-amazonaws-com-mgn-2020-02-26-openapi
description: Call the Application Migration Service API (version 2020-02-26, 65 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi. Use when a task mentions Application Migration Service or operations such as ArchiveApplication, ArchiveWave, AssociateApplications.
---

# Application Migration Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Application Migration Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mgn.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 65 shown)

- `ArchiveApplication` — `POST /ArchiveApplication`: Archive application.
- `ArchiveWave` — `POST /ArchiveWave`: Archive wave.
- `AssociateApplications` — `POST /AssociateApplications`: Associate applications to wave.
- `AssociateSourceServers` — `POST /AssociateSourceServers`: Associate source servers to application.
- `ChangeServerLifeCycleState` — `POST /ChangeServerLifeCycleState`: Allows the user to set the SourceServer.LifeCycle.state property for specific Source Server IDs to…
- `CreateApplication` — `POST /CreateApplication`: Create application.
- `CreateLaunchConfigurationTemplate` — `POST /CreateLaunchConfigurationTemplate`: Creates a new Launch Configuration Template.
- `CreateReplicationConfigurationTemplate` — `POST /CreateReplicationConfigurationTemplate`: Creates a new ReplicationConfigurationTemplate.
- `CreateWave` — `POST /CreateWave`: Create wave.
- `DeleteApplication` — `POST /DeleteApplication`: Delete application.
- `DeleteJob` — `POST /DeleteJob`: Deletes a single Job by ID.
- `DeleteLaunchConfigurationTemplate` — `POST /DeleteLaunchConfigurationTemplate`: Deletes a single Launch Configuration Template by ID.
- `DeleteReplicationConfigurationTemplate` — `POST /DeleteReplicationConfigurationTemplate`: Deletes a single Replication Configuration Template by ID
- `DeleteSourceServer` — `POST /DeleteSourceServer`: Deletes a single source server by ID.
- `DeleteVcenterClient` — `POST /DeleteVcenterClient`: Deletes a given vCenter client by ID.
- `DeleteWave` — `POST /DeleteWave`: Delete wave.
- `DescribeJobLogItems` — `POST /DescribeJobLogItems`: Retrieves detailed job log items with paging.
- `DescribeJobs` — `POST /DescribeJobs`: Returns a list of Jobs.
- `DescribeLaunchConfigurationTemplates` — `POST /DescribeLaunchConfigurationTemplates`: Lists all Launch Configuration Templates, filtered by Launch Configuration Template IDs
- `DescribeReplicationConfigurationTemplates` — `POST /DescribeReplicationConfigurationTemplates`: Lists all ReplicationConfigurationTemplates, filtered by Source Server IDs.
- `DescribeSourceServers` — `POST /DescribeSourceServers`: Retrieves all SourceServers or multiple SourceServers by ID.
- `DescribeVcenterClients` — `GET /DescribeVcenterClients`: Returns a list of the installed vCenter clients.
- `DisassociateApplications` — `POST /DisassociateApplications`: Disassociate applications from wave.
- `DisassociateSourceServers` — `POST /DisassociateSourceServers`: Disassociate source servers from application.
- `DisconnectFromService` — `POST /DisconnectFromService`: Disconnects specific Source Servers from Application Migration Service.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/`.
