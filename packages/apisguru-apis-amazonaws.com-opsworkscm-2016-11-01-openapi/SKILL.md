---
name: apisguru-apis-amazonaws-com-opsworkscm-2016-11-01-openapi
description: Call the AWS OpsWorks CM API (version 2016-11-01, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-opsworkscm-2016-11-01-openapi. Use when a task mentions AWS OpsWorks CM or operations such as AssociateNode, CreateBackup, CreateServer.
---

# AWS OpsWorks CM

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS OpsWorks CM API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-opsworkscm-2016-11-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-opsworkscm-2016-11-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://opsworks-cm.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `AssociateNode` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.AssociateNode`: Associates a new node with the server.
- `CreateBackup` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.CreateBackup`: Creates an application-level backup of a server.
- `CreateServer` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.CreateServer`: Creates and immedately starts a new server.
- `DeleteBackup` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DeleteBackup`: Deletes a backup.
- `DeleteServer` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DeleteServer`: Deletes the server and the underlying AWS CloudFormation stacks (including the server's EC2…
- `DescribeAccountAttributes` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeAccountAttributes`: Describes your OpsWorks-CM account attributes.
- `DescribeBackups` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeBackups`: Describes backups.
- `DescribeEvents` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeEvents`: Describes events for a specified server.
- `DescribeNodeAssociationStatus` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeNodeAssociationStatus`: Returns the current status of an existing association or disassociation request.
- `DescribeServers` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DescribeServers`: Lists all configuration management servers that are identified with your account.
- `DisassociateNode` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.DisassociateNode`: Disassociates a node from an AWS OpsWorks CM server, and removes the node from the server's…
- `ExportServerEngineAttribute` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.ExportServerEngineAttribute`: Exports a specified server engine attribute as a base64-encoded string.
- `ListTagsForResource` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.ListTagsForResource`: Returns a list of tags that are applied to the specified AWS OpsWorks for Chef Automate or AWS…
- `RestoreServer` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.RestoreServer`: Restores a backup to a server that is in a CONNECTIONLOST , HEALTHY , RUNNING , UNHEALTHY , or…
- `StartMaintenance` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.StartMaintenance`: Manually starts server maintenance.
- `TagResource` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.TagResource`: Applies tags to an AWS OpsWorks for Chef Automate or AWS OpsWorks for Puppet Enterprise server, or…
- `UntagResource` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.UntagResource`: Removes specified tags from an AWS OpsWorks-CM server or backup.
- `UpdateServer` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.UpdateServer`: Updates settings for a server.
- `UpdateServerEngineAttributes` — `POST /#X-Amz-Target=OpsWorksCM_V2016_11_01.UpdateServerEngineAttributes`: Updates engine-specific attributes on a specified server.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-opsworkscm-2016-11-01-openapi/`.
