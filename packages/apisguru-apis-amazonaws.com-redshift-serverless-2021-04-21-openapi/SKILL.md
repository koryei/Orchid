---
name: apisguru-apis-amazonaws-com-redshift-serverless-2021-04-21-3ff81
description: Call the Redshift Serverless API (version 2021-04-21, 40 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-redshift-serverless-2021-04-21-openapi. Use when a task mentions Redshift Serverless or operations such as ConvertRecoveryPointToSnapshot, CreateEndpointAccess, CreateNamespace.
---

# Redshift Serverless

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Redshift Serverless API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-redshift-serverless-2021-04-21-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-redshift-serverless-2021-04-21-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://redshift-serverless.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 40 shown)

- `ConvertRecoveryPointToSnapshot` — `POST /#X-Amz-Target=RedshiftServerless.ConvertRecoveryPointToSnapshot`: Converts a recovery point to a snapshot.
- `CreateEndpointAccess` — `POST /#X-Amz-Target=RedshiftServerless.CreateEndpointAccess`: Creates an Amazon Redshift Serverless managed VPC endpoint.
- `CreateNamespace` — `POST /#X-Amz-Target=RedshiftServerless.CreateNamespace`: Creates a namespace in Amazon Redshift Serverless.
- `CreateSnapshot` — `POST /#X-Amz-Target=RedshiftServerless.CreateSnapshot`: Creates a snapshot of all databases in a namespace.
- `CreateUsageLimit` — `POST /#X-Amz-Target=RedshiftServerless.CreateUsageLimit`: Creates a usage limit for a specified Amazon Redshift Serverless usage type.
- `CreateWorkgroup` — `POST /#X-Amz-Target=RedshiftServerless.CreateWorkgroup`: Creates an workgroup in Amazon Redshift Serverless.
- `DeleteEndpointAccess` — `POST /#X-Amz-Target=RedshiftServerless.DeleteEndpointAccess`: Deletes an Amazon Redshift Serverless managed VPC endpoint.
- `DeleteNamespace` — `POST /#X-Amz-Target=RedshiftServerless.DeleteNamespace`: Deletes a namespace from Amazon Redshift Serverless.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=RedshiftServerless.DeleteResourcePolicy`: Deletes the specified resource policy.
- `DeleteSnapshot` — `POST /#X-Amz-Target=RedshiftServerless.DeleteSnapshot`: Deletes a snapshot from Amazon Redshift Serverless.
- `DeleteUsageLimit` — `POST /#X-Amz-Target=RedshiftServerless.DeleteUsageLimit`: Deletes a usage limit from Amazon Redshift Serverless.
- `DeleteWorkgroup` — `POST /#X-Amz-Target=RedshiftServerless.DeleteWorkgroup`: Deletes a workgroup.
- `GetCredentials` — `POST /#X-Amz-Target=RedshiftServerless.GetCredentials`: Returns a database user name and temporary password with temporary authorization to log in to…
- `GetEndpointAccess` — `POST /#X-Amz-Target=RedshiftServerless.GetEndpointAccess`: Returns information, such as the name, about a VPC endpoint.
- `GetNamespace` — `POST /#X-Amz-Target=RedshiftServerless.GetNamespace`: Returns information about a namespace in Amazon Redshift Serverless.
- `GetRecoveryPoint` — `POST /#X-Amz-Target=RedshiftServerless.GetRecoveryPoint`: Returns information about a recovery point.
- `GetResourcePolicy` — `POST /#X-Amz-Target=RedshiftServerless.GetResourcePolicy`: Returns a resource policy.
- `GetSnapshot` — `POST /#X-Amz-Target=RedshiftServerless.GetSnapshot`: Returns information about a specific snapshot.
- `GetTableRestoreStatus` — `POST /#X-Amz-Target=RedshiftServerless.GetTableRestoreStatus`: Returns information about a TableRestoreStatus object.
- `GetUsageLimit` — `POST /#X-Amz-Target=RedshiftServerless.GetUsageLimit`: Returns information about a usage limit.
- `GetWorkgroup` — `POST /#X-Amz-Target=RedshiftServerless.GetWorkgroup`: Returns information about a specific workgroup.
- `ListEndpointAccess` — `POST /#X-Amz-Target=RedshiftServerless.ListEndpointAccess`: Returns an array of EndpointAccess objects and relevant information.
- `ListNamespaces` — `POST /#X-Amz-Target=RedshiftServerless.ListNamespaces`: Returns information about a list of specified namespaces.
- `ListRecoveryPoints` — `POST /#X-Amz-Target=RedshiftServerless.ListRecoveryPoints`: Returns an array of recovery points.
- `ListSnapshots` — `POST /#X-Amz-Target=RedshiftServerless.ListSnapshots`: Returns a list of snapshots.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-redshift-serverless-2021-04-21-openapi/`.
