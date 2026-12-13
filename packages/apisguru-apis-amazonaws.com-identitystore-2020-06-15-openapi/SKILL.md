---
name: apisguru-apis-amazonaws-com-identitystore-2020-06-15-openapi
description: Call the AWS SSO Identity Store API (version 2020-06-15, 19 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-identitystore-2020-06-15-openapi. Use when a task mentions AWS SSO Identity Store or operations such as CreateGroup, CreateGroupMembership, CreateUser.
---

# AWS SSO Identity Store

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS SSO Identity Store API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-identitystore-2020-06-15-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-identitystore-2020-06-15-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://identitystore.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (19)

- `CreateGroup` — `POST /#X-Amz-Target=AWSIdentityStore.CreateGroup`: Creates a group within the specified identity store.
- `CreateGroupMembership` — `POST /#X-Amz-Target=AWSIdentityStore.CreateGroupMembership`: Creates a relationship between a member and a group.
- `CreateUser` — `POST /#X-Amz-Target=AWSIdentityStore.CreateUser`: Creates a user within the specified identity store.
- `DeleteGroup` — `POST /#X-Amz-Target=AWSIdentityStore.DeleteGroup`: Delete a group within an identity store given GroupId .
- `DeleteGroupMembership` — `POST /#X-Amz-Target=AWSIdentityStore.DeleteGroupMembership`: Delete a membership within a group given MembershipId .
- `DeleteUser` — `POST /#X-Amz-Target=AWSIdentityStore.DeleteUser`: Deletes a user within an identity store given UserId .
- `DescribeGroup` — `POST /#X-Amz-Target=AWSIdentityStore.DescribeGroup`: Retrieves the group metadata and attributes from GroupId in an identity store.
- `DescribeGroupMembership` — `POST /#X-Amz-Target=AWSIdentityStore.DescribeGroupMembership`: Retrieves membership metadata and attributes from MembershipId in an identity store.
- `DescribeUser` — `POST /#X-Amz-Target=AWSIdentityStore.DescribeUser`: Retrieves the user metadata and attributes from the UserId in an identity store.
- `GetGroupId` — `POST /#X-Amz-Target=AWSIdentityStore.GetGroupId`: Retrieves GroupId in an identity store.
- `GetGroupMembershipId` — `POST /#X-Amz-Target=AWSIdentityStore.GetGroupMembershipId`: Retrieves the MembershipId in an identity store.
- `GetUserId` — `POST /#X-Amz-Target=AWSIdentityStore.GetUserId`: Retrieves the UserId in an identity store.
- `IsMemberInGroups` — `POST /#X-Amz-Target=AWSIdentityStore.IsMemberInGroups`: Checks the user's membership in all requested groups and returns if the member exists in all…
- `ListGroupMemberships` — `POST /#X-Amz-Target=AWSIdentityStore.ListGroupMemberships`: For the specified group in the specified identity store, returns the list of all GroupMembership…
- `ListGroupMembershipsForMember` — `POST /#X-Amz-Target=AWSIdentityStore.ListGroupMembershipsForMember`: For the specified member in the specified identity store, returns the list of all GroupMembership…
- `ListGroups` — `POST /#X-Amz-Target=AWSIdentityStore.ListGroups`: Lists all groups in the identity store.
- `ListUsers` — `POST /#X-Amz-Target=AWSIdentityStore.ListUsers`: Lists all users in the identity store.
- `UpdateGroup` — `POST /#X-Amz-Target=AWSIdentityStore.UpdateGroup`: For the specified group in the specified identity store, updates the group metadata and attributes.
- `UpdateUser` — `POST /#X-Amz-Target=AWSIdentityStore.UpdateUser`: For the specified user in the specified identity store, updates the user metadata and attributes.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-identitystore-2020-06-15-openapi/`.
