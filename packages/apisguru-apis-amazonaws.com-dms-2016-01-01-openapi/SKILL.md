---
name: apisguru-apis-amazonaws-com-dms-2016-01-01-openapi
description: Call the AWS Database Migration Service API (version 2016-01-01, 106 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-dms-2016-01-01-openapi. Use when a task mentions AWS Database Migration Service or operations such as AddTagsToResource, ApplyPendingMaintenanceAction, BatchStartRecommendations.
---

# AWS Database Migration Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Database Migration Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-dms-2016-01-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-dms-2016-01-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://dms.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 106 shown)

- `AddTagsToResource` — `POST /#X-Amz-Target=AmazonDMSv20160101.AddTagsToResource`: Adds metadata tags to an DMS resource, including replication instance, endpoint, subnet group, and…
- `ApplyPendingMaintenanceAction` — `POST /#X-Amz-Target=AmazonDMSv20160101.ApplyPendingMaintenanceAction`: Applies a pending maintenance action to a resource (for example, to a replication instance).
- `BatchStartRecommendations` — `POST /#X-Amz-Target=AmazonDMSv20160101.BatchStartRecommendations`: Starts the analysis of up to 20 source databases to recommend target engines for each source…
- `CancelReplicationTaskAssessmentRun` — `POST /#X-Amz-Target=AmazonDMSv20160101.CancelReplicationTaskAssessmentRun`: Cancels a single premigration assessment run.
- `CreateDataProvider` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateDataProvider`: Creates a data provider using the provided settings.
- `CreateEndpoint` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateEndpoint`: Creates an endpoint using the provided settings.
- `CreateEventSubscription` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateEventSubscription`: Creates an DMS event notification subscription.
- `CreateFleetAdvisorCollector` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateFleetAdvisorCollector`: Creates a Fleet Advisor collector using the specified parameters.
- `CreateInstanceProfile` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateInstanceProfile`: Creates the instance profile using the specified parameters.
- `CreateMigrationProject` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateMigrationProject`: Creates the migration project using the specified parameters.
- `CreateReplicationConfig` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateReplicationConfig`: Creates a configuration that you can later provide to configure and start an DMS Serverless…
- `CreateReplicationInstance` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateReplicationInstance`: Creates the replication instance using the specified parameters.
- `CreateReplicationSubnetGroup` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateReplicationSubnetGroup`: Creates a replication subnet group given a list of the subnet IDs in a VPC.
- `CreateReplicationTask` — `POST /#X-Amz-Target=AmazonDMSv20160101.CreateReplicationTask`: Creates a replication task using the specified parameters.
- `DeleteCertificate` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteCertificate`: Deletes the specified certificate.
- `DeleteConnection` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteConnection`: Deletes the connection between a replication instance and an endpoint.
- `DeleteDataProvider` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteDataProvider`: Deletes the specified data provider.
- `DeleteEndpoint` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteEndpoint`: Deletes the specified endpoint.
- `DeleteEventSubscription` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteEventSubscription`: Deletes an DMS event subscription.
- `DeleteFleetAdvisorCollector` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteFleetAdvisorCollector`: Deletes the specified Fleet Advisor collector.
- `DeleteFleetAdvisorDatabases` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteFleetAdvisorDatabases`: Deletes the specified Fleet Advisor collector databases.
- `DeleteInstanceProfile` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteInstanceProfile`: Deletes the specified instance profile.
- `DeleteMigrationProject` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteMigrationProject`: Deletes the specified migration project.
- `DeleteReplicationConfig` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteReplicationConfig`: Deletes an DMS Serverless replication configuration.
- `DeleteReplicationInstance` — `POST /#X-Amz-Target=AmazonDMSv20160101.DeleteReplicationInstance`: Deletes the specified replication instance.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-dms-2016-01-01-openapi/`.
