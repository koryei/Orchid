---
name: apisguru-apis-amazonaws-com-cloudformation-2010-05-15-openapi
description: Call the AWS CloudFormation API (version 2010-05-15, 140 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-cloudformation-2010-05-15-openapi. Use when a task mentions AWS CloudFormation or operations such as GETActivateOrganizationsAccess, POSTActivateOrganizationsAccess, GETActivateType.
---

# AWS CloudFormation

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS CloudFormation API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-cloudformation-2010-05-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-cloudformation-2010-05-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://cloudformation.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 140 shown)

- `GETActivateOrganizationsAccess` — `GET /#Action=ActivateOrganizationsAccess`: Activate trusted access with Organizations.
- `POSTActivateOrganizationsAccess` — `POST /#Action=ActivateOrganizationsAccess`: Activate trusted access with Organizations.
- `GETActivateType` — `GET /#Action=ActivateType`: Activates a public third-party extension, making it available for use in stack templates.
- `POSTActivateType` — `POST /#Action=ActivateType`: Activates a public third-party extension, making it available for use in stack templates.
- `GETBatchDescribeTypeConfigurations` — `GET /#Action=BatchDescribeTypeConfigurations`: Returns configuration data for the specified CloudFormation extensions, from the CloudFormation…
- `POSTBatchDescribeTypeConfigurations` — `POST /#Action=BatchDescribeTypeConfigurations`: Returns configuration data for the specified CloudFormation extensions, from the CloudFormation…
- `GETCancelUpdateStack` — `GET /#Action=CancelUpdateStack`: Cancels an update on the specified stack.
- `POSTCancelUpdateStack` — `POST /#Action=CancelUpdateStack`: Cancels an update on the specified stack.
- `GETContinueUpdateRollback` — `GET /#Action=ContinueUpdateRollback`: For a specified stack that's in the UPDATEROLLBACKFAILED state, continues rolling it back to the…
- `POSTContinueUpdateRollback` — `POST /#Action=ContinueUpdateRollback`: For a specified stack that's in the UPDATEROLLBACKFAILED state, continues rolling it back to the…
- `GETCreateChangeSet` — `GET /#Action=CreateChangeSet`: Creates a list of changes that will be applied to a stack so that you can review the changes…
- `POSTCreateChangeSet` — `POST /#Action=CreateChangeSet`: Creates a list of changes that will be applied to a stack so that you can review the changes…
- `GETCreateStack` — `GET /#Action=CreateStack`: Creates a stack as specified in the template.
- `POSTCreateStack` — `POST /#Action=CreateStack`: Creates a stack as specified in the template.
- `GETCreateStackInstances` — `GET /#Action=CreateStackInstances`: Creates stack instances for the specified accounts, within the specified Amazon Web Services…
- `POSTCreateStackInstances` — `POST /#Action=CreateStackInstances`: Creates stack instances for the specified accounts, within the specified Amazon Web Services…
- `GETCreateStackSet` — `GET /#Action=CreateStackSet`: Creates a stack set.
- `POSTCreateStackSet` — `POST /#Action=CreateStackSet`: Creates a stack set.
- `GETDeactivateOrganizationsAccess` — `GET /#Action=DeactivateOrganizationsAccess`: Deactivates trusted access with Organizations.
- `POSTDeactivateOrganizationsAccess` — `POST /#Action=DeactivateOrganizationsAccess`: Deactivates trusted access with Organizations.
- `GETDeactivateType` — `GET /#Action=DeactivateType`: Deactivates a public extension that was previously activated in this account and Region.
- `POSTDeactivateType` — `POST /#Action=DeactivateType`: Deactivates a public extension that was previously activated in this account and Region.
- `GETDeleteChangeSet` — `GET /#Action=DeleteChangeSet`: Deletes the specified change set.
- `POSTDeleteChangeSet` — `POST /#Action=DeleteChangeSet`: Deletes the specified change set.
- `GETDeleteStack` — `GET /#Action=DeleteStack`: Deletes a specified stack.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-cloudformation-2010-05-15-openapi/`.
