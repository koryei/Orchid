---
name: apisguru-apis-amazonaws-com-awsmigrationhub-2017-05-31-openapi
description: Call the AWS Migration Hub API (version 2017-05-31, 17 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-awsmigrationhub-2017-05-31-openapi. Use when a task mentions AWS Migration Hub or operations such as AssociateCreatedArtifact, AssociateDiscoveredResource, CreateProgressUpdateStream.
---

# AWS Migration Hub

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Migration Hub API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-awsmigrationhub-2017-05-31-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-awsmigrationhub-2017-05-31-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://mgh.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (17)

- `AssociateCreatedArtifact` — `POST /#X-Amz-Target=AWSMigrationHub.AssociateCreatedArtifact`: Associates a created artifact of an AWS cloud resource, the target receiving the migration, with…
- `AssociateDiscoveredResource` — `POST /#X-Amz-Target=AWSMigrationHub.AssociateDiscoveredResource`: Associates a discovered resource ID from Application Discovery Service with a migration task.
- `CreateProgressUpdateStream` — `POST /#X-Amz-Target=AWSMigrationHub.CreateProgressUpdateStream`: Creates a progress update stream which is an AWS resource used for access control as well as a…
- `DeleteProgressUpdateStream` — `POST /#X-Amz-Target=AWSMigrationHub.DeleteProgressUpdateStream`: Deletes a progress update stream, including all of its tasks, which was previously created as an…
- `DescribeApplicationState` — `POST /#X-Amz-Target=AWSMigrationHub.DescribeApplicationState`: Gets the migration status of an application.
- `DescribeMigrationTask` — `POST /#X-Amz-Target=AWSMigrationHub.DescribeMigrationTask`: Retrieves a list of all attributes associated with a specific migration task.
- `DisassociateCreatedArtifact` — `POST /#X-Amz-Target=AWSMigrationHub.DisassociateCreatedArtifact`: Disassociates a created artifact of an AWS resource with a migration task performed by a migration…
- `DisassociateDiscoveredResource` — `POST /#X-Amz-Target=AWSMigrationHub.DisassociateDiscoveredResource`: Disassociate an Application Discovery Service discovered resource from a migration task.
- `ImportMigrationTask` — `POST /#X-Amz-Target=AWSMigrationHub.ImportMigrationTask`: Registers a new migration task which represents a server, database, etc., being migrated to AWS by…
- `ListApplicationStates` — `POST /#X-Amz-Target=AWSMigrationHub.ListApplicationStates`: Lists all the migration statuses for your applications.
- `ListCreatedArtifacts` — `POST /#X-Amz-Target=AWSMigrationHub.ListCreatedArtifacts`: Lists the created artifacts attached to a given migration task in an update stream.
- `ListDiscoveredResources` — `POST /#X-Amz-Target=AWSMigrationHub.ListDiscoveredResources`: Lists discovered resources associated with the given MigrationTask .
- `ListMigrationTasks` — `POST /#X-Amz-Target=AWSMigrationHub.ListMigrationTasks`: Lists all, or filtered by resource name, migration tasks associated with the user account making…
- `ListProgressUpdateStreams` — `POST /#X-Amz-Target=AWSMigrationHub.ListProgressUpdateStreams`: Lists progress update streams associated with the user account making this call.
- `NotifyApplicationState` — `POST /#X-Amz-Target=AWSMigrationHub.NotifyApplicationState`: Sets the migration state of an application.
- `NotifyMigrationTaskState` — `POST /#X-Amz-Target=AWSMigrationHub.NotifyMigrationTaskState`: Notifies Migration Hub of the current status, progress, or other detail regarding a migration task.
- `PutResourceAttributes` — `POST /#X-Amz-Target=AWSMigrationHub.PutResourceAttributes`: Provides identifying details of the resource being migrated so that it can be associated in the…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-awsmigrationhub-2017-05-31-openapi/`.
