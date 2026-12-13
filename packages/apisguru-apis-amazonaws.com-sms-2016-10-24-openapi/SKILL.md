---
name: apisguru-apis-amazonaws-com-sms-2016-10-24-openapi
description: Call the AWS Server Migration Service API (version 2016-10-24, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-sms-2016-10-24-openapi. Use when a task mentions AWS Server Migration Service or operations such as CreateApp, CreateReplicationJob, DeleteApp.
---

# AWS Server Migration Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Server Migration Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-sms-2016-10-24-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-sms-2016-10-24-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://sms.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 35 shown)

- `CreateApp` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.CreateApp`: Creates an application.
- `CreateReplicationJob` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.CreateReplicationJob`: Creates a replication job.
- `DeleteApp` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.DeleteApp`: Deletes the specified application.
- `DeleteAppLaunchConfiguration` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.DeleteAppLaunchConfiguration`: Deletes the launch configuration for the specified application.
- `DeleteAppReplicationConfiguration` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.DeleteAppReplicationConfiguration`: Deletes the replication configuration for the specified application.
- `DeleteAppValidationConfiguration` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.DeleteAppValidationConfiguration`: Deletes the validation configuration for the specified application.
- `DeleteReplicationJob` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.DeleteReplicationJob`: Deletes the specified replication job.
- `DeleteServerCatalog` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.DeleteServerCatalog`: Deletes all servers from your server catalog.
- `DisassociateConnector` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.DisassociateConnector`: Disassociates the specified connector from Server Migration Service.
- `GenerateChangeSet` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GenerateChangeSet`: Generates a target change set for a currently launched stack and writes it to an Amazon S3 object…
- `GenerateTemplate` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GenerateTemplate`: Generates an CloudFormation template based on the current launch configuration and writes it to an…
- `GetApp` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetApp`: Retrieve information about the specified application.
- `GetAppLaunchConfiguration` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetAppLaunchConfiguration`: Retrieves the application launch configuration associated with the specified application.
- `GetAppReplicationConfiguration` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetAppReplicationConfiguration`: Retrieves the application replication configuration associated with the specified application.
- `GetAppValidationConfiguration` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetAppValidationConfiguration`: Retrieves information about a configuration for validating an application.
- `GetAppValidationOutput` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetAppValidationOutput`: Retrieves output from validating an application.
- `GetConnectors` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetConnectors`: Describes the connectors registered with the Server Migration Service.
- `GetReplicationJobs` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetReplicationJobs`: Describes the specified replication job or all of your replication jobs.
- `GetReplicationRuns` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetReplicationRuns`: Describes the replication runs for the specified replication job.
- `GetServers` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.GetServers`: Describes the servers in your server catalog.
- `ImportAppCatalog` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.ImportAppCatalog`: Allows application import from Migration Hub.
- `ImportServerCatalog` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.ImportServerCatalog`: Gathers a complete list of on-premises servers.
- `LaunchApp` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.LaunchApp`: Launches the specified application as a stack in CloudFormation.
- `ListApps` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.ListApps`: Retrieves summaries for all applications.
- `NotifyAppValidationOutput` — `POST /#X-Amz-Target=AWSServerMigrationService_V2016_10_24.NotifyAppValidationOutput`: Provides information to Server Migration Service about whether application validation is successful.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-sms-2016-10-24-openapi/`.
