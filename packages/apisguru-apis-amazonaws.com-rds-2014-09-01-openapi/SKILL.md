---
name: apisguru-apis-amazonaws-com-rds-2014-09-01-openapi
description: Call the Amazon Relational Database Service (RDS) API, version 2014-09-01, from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-rds-2014-09-01-openapi. Use when a task mentions Amazon RDS, a database instance, a database snapshot, a parameter group, a subnet group, an option group, a security group, a reserved instance, an event subscription, or actions such as DescribeDBInstances, CreateDBSnapshot, RebootDBInstance or ListTagsForResource.
---

# Amazon Relational Database Service

<!-- orchid-docs: polished -->

## When to use this

Use this package when a task needs to talk to the Amazon RDS API and you want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand. It covers the whole document: 54 actions, each over GET and POST, so 108 operations in total.

## Trigger phrases

Use it when the request sounds like one of these, and map it to the action in brackets:

- "List my RDS database instances" or "show the databases in us-east-1" [`DescribeDBInstances`]
- "Create a MySQL instance called my-db" [`CreateDBInstance`]
- "Add a read replica for my-db" [`CreateDBInstanceReadReplica`]
- "Reboot my-db" or "fail over my-db to the standby" [`RebootDBInstance`]
- "Take a snapshot of my-db before the migration" [`CreateDBSnapshot`]
- "Copy that snapshot to a new name" [`CopyDBSnapshot`]
- "Restore a database from a snapshot" [`RestoreDBInstanceFromDBSnapshot`]
- "Restore my-db to how it looked at 10:00" [`RestoreDBInstanceToPointInTime`]
- "Delete the old snapshot" [`DeleteDBSnapshot`]
- "Which engine versions are available?" [`DescribeDBEngineVersions`]
- "Show the parameters of my parameter group" [`DescribeDBParameters`]
- "Change a parameter in my parameter group" [`ModifyDBParameterGroup`]
- "Reset my parameter group to its defaults" [`ResetDBParameterGroup`]
- "List the subnets in my subnet group" [`DescribeDBSubnetGroups`]
- "Which instance classes and AZs are orderable for postgres?" [`DescribeOrderableDBInstanceOptions`]
- "What happened in RDS in the last hour?" [`DescribeEvents`]
- "List the tags on this ARN" [`ListTagsForResource`]
- "Tag this instance with env=prod" [`AddTagsToResource`]
- "Remove the env tag" [`RemoveTagsFromResource`]
- "Subscribe to RDS event notifications on an SNS topic" [`CreateEventSubscription`]
- "Show my reserved instance purchases" [`DescribeReservedDBInstances`]
- "Download the error log of my-db" [`DownloadDBLogFilePortion`]
- "Which databases were slow or throttled?" [`DescribeEvents`], then inspect the `Throttling` error code from `RdsApiError`

If the request is about a different AWS service, or about the database engine itself rather than its RDS resource, this package is not the right tool.

## How to use it

1. **SDK.** The client lives in `packages/apisguru-apis-amazonaws.com-rds-2014-09-01-openapi/src/client.ts`. Build it with `createClient({ region: "us-east-1" })` or `new RdsClient(...)`. `SDK_ENDPOINTS` lists every operation as a method, path and operation id, and `OPERATIONS` lists every action with its documented parameters.
2. **Typed methods.** Each action has one method named after it with a lower-case first letter: `describeDBInstances`, `createDBSnapshot`, `rebootDBInstance`. Each takes a parameter object and optional request options.
3. **Any verb.** `client.invoke("GET" | "POST", "ActionId", params, options)` sends a specific HTTP method. The typed methods use GET.
4. **MCP.** The tools live in `packages/apisguru-apis-amazonaws.com-rds-2014-09-01-openapi/src/mcp.ts`. `MCP_TOOLS` has 108 tools named `GET_<Action>` and `POST_<Action>`, each with a strict Zod input schema; `callTool(name, input, client?)` runs one.
5. **Base URL.** `https://rds.{region}.amazonaws.com`; the default region is `us-east-1`.
6. **Authentication.** AWS Signature Version 4, declared as the API key `hmac` in the `Authorization` header. The SDK does not sign requests: pass signed headers in `createClient({ headers })`, or a `tokens` source implementing `TokenSource` (the client then sends a bearer token and refreshes it once on a 401).

```ts
import { createClient } from "@orchid/apisguru-apis-amazonaws.com-rds-2014-09-01-openapi";

const client = createClient({ region: "us-east-1" });
const result = await client.describeDBInstances({ MaxRecords: 20 });
console.log(result.status, result.text);
```

## Operations

`SDK_ENDPOINTS` holds all 108 entries and `MCP_TOOLS` mirrors them. A few examples:

- `DescribeDBInstances` - `GET /#Action=DescribeDBInstances` and `POST /#Action=DescribeDBInstances`
- `CreateDBInstance` - `GET /#Action=CreateDBInstance` and `POST /#Action=CreateDBInstance`
- `CreateDBSnapshot` - `GET /#Action=CreateDBSnapshot` and `POST /#Action=CreateDBSnapshot`
- `RebootDBInstance` - `GET /#Action=RebootDBInstance` and `POST /#Action=RebootDBInstance`
- `ListTagsForResource` - `GET /#Action=ListTagsForResource` and `POST /#Action=ListTagsForResource`

## What to expect

- Non-2xx answers throw `RdsApiError` with `status`, `code` and `body`. Throttling (`429`, `Throttling`) and 5xx answers are retried twice by default with exponential backoff.
- `RdsTimeoutError` means one attempt passed `timeoutMs` (default 15,000 ms). `RdsAbortError` means your `AbortSignal` fired.
- Required parameters are enforced before any request is sent, so a missing `DBInstanceIdentifier` fails fast.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-rds-2014-09-01-openapi/`.
