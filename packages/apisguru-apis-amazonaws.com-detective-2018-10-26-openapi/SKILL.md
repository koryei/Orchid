---
name: apisguru-apis-amazonaws-com-detective-2018-10-26-openapi
description: Call the Amazon Detective API (version 2018-10-26, 24 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-detective-2018-10-26-openapi. Use when a task mentions Amazon Detective or operations such as AcceptInvitation, BatchGetGraphMemberDatasources, BatchGetMembershipDatasources.
---

# Amazon Detective

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon Detective API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-detective-2018-10-26-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-detective-2018-10-26-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://api.detective.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (24)

- `AcceptInvitation` — `PUT /invitation`: Accepts an invitation for the member account to contribute data to a behavior graph.
- `BatchGetGraphMemberDatasources` — `POST /graph/datasources/get`: Gets data source package information for the behavior graph.
- `BatchGetMembershipDatasources` — `POST /membership/datasources/get`: Gets information on the data source package history for an account.
- `CreateGraph` — `POST /graph`: Creates a new behavior graph for the calling account, and sets that account as the administrator…
- `CreateMembers` — `POST /graph/members`: CreateMembers is used to send invitations to accounts.
- `DeleteGraph` — `POST /graph/removal`: Disables the specified behavior graph and queues it to be deleted.
- `DeleteMembers` — `POST /graph/members/removal`: Removes the specified member accounts from the behavior graph.
- `DescribeOrganizationConfiguration` — `POST /orgs/describeOrganizationConfiguration`: Returns information about the configuration for the organization behavior graph.
- `DisableOrganizationAdminAccount` — `POST /orgs/disableAdminAccount`: Removes the Detective administrator account in the current Region.
- `DisassociateMembership` — `POST /membership/removal`: Removes the member account from the specified behavior graph.
- `EnableOrganizationAdminAccount` — `POST /orgs/enableAdminAccount`: Designates the Detective administrator account for the organization in the current Region.
- `GetMembers` — `POST /graph/members/get`: Returns the membership details for specified member accounts for a behavior graph.
- `ListDatasourcePackages` — `POST /graph/datasources/list`: Lists data source packages in the behavior graph.
- `ListGraphs` — `POST /graphs/list`: Returns the list of behavior graphs that the calling account is an administrator account of.
- `ListInvitations` — `POST /invitations/list`: Retrieves the list of open and accepted behavior graph invitations for the member account.
- `ListMembers` — `POST /graph/members/list`: Retrieves the list of member accounts for a behavior graph.
- `ListOrganizationAdminAccounts` — `POST /orgs/adminAccountslist`: Returns information about the Detective administrator account for an organization.
- `ListTagsForResource` — `GET /tags/{ResourceArn}`: Returns the tag values that are assigned to a behavior graph.
- `TagResource` — `POST /tags/{ResourceArn}`: Applies tag values to a behavior graph.
- `RejectInvitation` — `POST /invitation/removal`: Rejects an invitation to contribute the account data to a behavior graph.
- `StartMonitoringMember` — `POST /graph/member/monitoringstate`: Sends a request to enable data ingest for a member account that has a status of…
- `UntagResource` — `DELETE /tags/{ResourceArn}#tagKeys`: Removes tags from a behavior graph.
- `UpdateDatasourcePackages` — `POST /graph/datasources/update`: Starts a data source packages for the behavior graph.
- `UpdateOrganizationConfiguration` — `POST /orgs/updateOrganizationConfiguration`: Updates the configuration for the Organizations integration in the current Region.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-detective-2018-10-26-openapi/`.
