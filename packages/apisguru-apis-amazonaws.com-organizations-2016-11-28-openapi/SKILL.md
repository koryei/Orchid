---
name: apisguru-apis-amazonaws-com-organizations-2016-11-28-openapi
description: Call the AWS Organizations API (version 2016-11-28, 55 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-organizations-2016-11-28-openapi. Use when a task mentions AWS Organizations or operations such as AcceptHandshake, AttachPolicy, CancelHandshake.
---

# AWS Organizations

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Organizations API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-organizations-2016-11-28-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-organizations-2016-11-28-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://organizations.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 55 shown)

- `AcceptHandshake` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.AcceptHandshake`: Sends a response to the originator of a handshake agreeing to the action proposed by the handshake…
- `AttachPolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.AttachPolicy`: Attaches a policy to a root, an organizational unit (OU), or an individual account.
- `CancelHandshake` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.CancelHandshake`: Cancels a handshake.
- `CloseAccount` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.CloseAccount`: Closes an Amazon Web Services member account within an organization.
- `CreateAccount` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.CreateAccount`: Creates an Amazon Web Services account that is automatically a member of the organization whose…
- `CreateGovCloudAccount` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.CreateGovCloudAccount`: This action is available if all of the following are true: You're authorized to create accounts in…
- `CreateOrganization` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.CreateOrganization`: Creates an Amazon Web Services organization.
- `CreateOrganizationalUnit` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.CreateOrganizationalUnit`: Creates an organizational unit (OU) within a root or parent OU.
- `CreatePolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.CreatePolicy`: Creates a policy of a specified type that you can attach to a root, an organizational unit (OU)…
- `DeclineHandshake` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DeclineHandshake`: Declines a handshake request.
- `DeleteOrganization` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DeleteOrganization`: Deletes the organization.
- `DeleteOrganizationalUnit` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DeleteOrganizationalUnit`: Deletes an organizational unit (OU) from a root or another OU.
- `DeletePolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DeletePolicy`: Deletes the specified policy from your organization.
- `DeleteResourcePolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DeleteResourcePolicy`: Deletes the resource policy from your organization.
- `DeregisterDelegatedAdministrator` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DeregisterDelegatedAdministrator`: Removes the specified member Amazon Web Services account as a delegated administrator for the…
- `DescribeAccount` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribeAccount`: Retrieves Organizations-related information about the specified account.
- `DescribeCreateAccountStatus` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribeCreateAccountStatus`: Retrieves the current status of an asynchronous request to create an account.
- `DescribeEffectivePolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribeEffectivePolicy`: Returns the contents of the effective policy for specified policy type and account.
- `DescribeHandshake` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribeHandshake`: Retrieves information about a previously requested handshake.
- `DescribeOrganization` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribeOrganization`: Retrieves information about the organization that the user's account belongs to.
- `DescribeOrganizationalUnit` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribeOrganizationalUnit`: Retrieves information about an organizational unit (OU).
- `DescribePolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribePolicy`: Retrieves information about a policy.
- `DescribeResourcePolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DescribeResourcePolicy`: Retrieves information about a resource policy.
- `DetachPolicy` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DetachPolicy`: Detaches a policy from a target root, organizational unit (OU), or account.
- `DisableAWSServiceAccess` — `POST /#X-Amz-Target=AWSOrganizationsV20161128.DisableAWSServiceAccess`: Disables the integration of an Amazon Web Services service (the service that is specified by…

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-organizations-2016-11-28-openapi/`.
