---
name: apisguru-apis-amazonaws-com-drs-2020-02-26-openapi
description: Call the Elastic Disaster Recovery Service API (version 2020-02-26, 47 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-drs-2020-02-26-openapi. Use when a task mentions Elastic Disaster Recovery Service or operations such as AssociateSourceNetworkStack, CreateExtendedSourceServer, CreateLaunchConfigurationTemplate.
---

# Elastic Disaster Recovery Service

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Elastic Disaster Recovery Service API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://drs.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 47 shown)

- `AssociateSourceNetworkStack` — `POST /AssociateSourceNetworkStack`: Associate a Source Network to an existing CloudFormation Stack and modify launch templates to use…
- `CreateExtendedSourceServer` — `POST /CreateExtendedSourceServer`: Create an extended source server in the target Account based on the source server in staging…
- `CreateLaunchConfigurationTemplate` — `POST /CreateLaunchConfigurationTemplate`: Creates a new Launch Configuration Template.
- `CreateReplicationConfigurationTemplate` — `POST /CreateReplicationConfigurationTemplate`: Creates a new ReplicationConfigurationTemplate.
- `CreateSourceNetwork` — `POST /CreateSourceNetwork`: Create a new Source Network resource for a provided VPC ID.
- `DeleteJob` — `POST /DeleteJob`: Deletes a single Job by ID.
- `DeleteLaunchConfigurationTemplate` — `POST /DeleteLaunchConfigurationTemplate`: Deletes a single Launch Configuration Template by ID.
- `DeleteRecoveryInstance` — `POST /DeleteRecoveryInstance`: Deletes a single Recovery Instance by ID.
- `DeleteReplicationConfigurationTemplate` — `POST /DeleteReplicationConfigurationTemplate`: Deletes a single Replication Configuration Template by ID
- `DeleteSourceNetwork` — `POST /DeleteSourceNetwork`: Delete Source Network resource.
- `DeleteSourceServer` — `POST /DeleteSourceServer`: Deletes a single Source Server by ID.
- `DescribeJobLogItems` — `POST /DescribeJobLogItems`: Retrieves a detailed Job log with pagination.
- `DescribeJobs` — `POST /DescribeJobs`: Returns a list of Jobs.
- `DescribeLaunchConfigurationTemplates` — `POST /DescribeLaunchConfigurationTemplates`: Lists all Launch Configuration Templates, filtered by Launch Configuration Template IDs
- `DescribeRecoveryInstances` — `POST /DescribeRecoveryInstances`: Lists all Recovery Instances or multiple Recovery Instances by ID.
- `DescribeRecoverySnapshots` — `POST /DescribeRecoverySnapshots`: Lists all Recovery Snapshots for a single Source Server.
- `DescribeReplicationConfigurationTemplates` — `POST /DescribeReplicationConfigurationTemplates`: Lists all ReplicationConfigurationTemplates, filtered by Source Server IDs.
- `DescribeSourceNetworks` — `POST /DescribeSourceNetworks`: Lists all Source Networks or multiple Source Networks filtered by ID.
- `DescribeSourceServers` — `POST /DescribeSourceServers`: Lists all Source Servers or multiple Source Servers filtered by ID.
- `DisconnectRecoveryInstance` — `POST /DisconnectRecoveryInstance`: Disconnect a Recovery Instance from Elastic Disaster Recovery.
- `DisconnectSourceServer` — `POST /DisconnectSourceServer`: Disconnects a specific Source Server from Elastic Disaster Recovery.
- `ExportSourceNetworkCfnTemplate` — `POST /ExportSourceNetworkCfnTemplate`: Export the Source Network CloudFormation template to an S3 bucket.
- `GetFailbackReplicationConfiguration` — `POST /GetFailbackReplicationConfiguration`: Lists all Failback ReplicationConfigurations, filtered by Recovery Instance ID.
- `GetLaunchConfiguration` — `POST /GetLaunchConfiguration`: Gets a LaunchConfiguration, filtered by Source Server IDs.
- `GetReplicationConfiguration` — `POST /GetReplicationConfiguration`: Gets a ReplicationConfiguration, filtered by Source Server ID.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/`.
