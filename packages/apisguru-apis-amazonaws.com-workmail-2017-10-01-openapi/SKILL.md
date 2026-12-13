---
name: apisguru-apis-amazonaws-com-workmail-2017-10-01-openapi
description: Call the Amazon WorkMail API (version 2017-10-01, 80 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-workmail-2017-10-01-openapi. Use when a task mentions Amazon WorkMail or operations such as AssociateDelegateToResource, AssociateMemberToGroup, AssumeImpersonationRole.
---

# Amazon WorkMail

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Amazon WorkMail API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-workmail-2017-10-01-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-workmail-2017-10-01-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://workmail.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 80 shown)

- `AssociateDelegateToResource` — `POST /#X-Amz-Target=WorkMailService.AssociateDelegateToResource`: Adds a member (user or group) to the resource's set of delegates.
- `AssociateMemberToGroup` — `POST /#X-Amz-Target=WorkMailService.AssociateMemberToGroup`: Adds a member (user or group) to the group's set.
- `AssumeImpersonationRole` — `POST /#X-Amz-Target=WorkMailService.AssumeImpersonationRole`: Assumes an impersonation role for the given WorkMail organization.
- `CancelMailboxExportJob` — `POST /#X-Amz-Target=WorkMailService.CancelMailboxExportJob`: Cancels a mailbox export job.
- `CreateAlias` — `POST /#X-Amz-Target=WorkMailService.CreateAlias`: Adds an alias to the set of a given member (user or group) of WorkMail.
- `CreateAvailabilityConfiguration` — `POST /#X-Amz-Target=WorkMailService.CreateAvailabilityConfiguration`: Creates an AvailabilityConfiguration for the given WorkMail organization and domain.
- `CreateGroup` — `POST /#X-Amz-Target=WorkMailService.CreateGroup`: Creates a group that can be used in WorkMail by calling the RegisterToWorkMail operation.
- `CreateImpersonationRole` — `POST /#X-Amz-Target=WorkMailService.CreateImpersonationRole`: Creates an impersonation role for the given WorkMail organization.
- `CreateMobileDeviceAccessRule` — `POST /#X-Amz-Target=WorkMailService.CreateMobileDeviceAccessRule`: Creates a new mobile device access rule for the specified WorkMail organization.
- `CreateOrganization` — `POST /#X-Amz-Target=WorkMailService.CreateOrganization`: Creates a new WorkMail organization.
- `CreateResource` — `POST /#X-Amz-Target=WorkMailService.CreateResource`: Creates a new WorkMail resource.
- `CreateUser` — `POST /#X-Amz-Target=WorkMailService.CreateUser`: Creates a user who can be used in WorkMail by calling the RegisterToWorkMail operation.
- `DeleteAccessControlRule` — `POST /#X-Amz-Target=WorkMailService.DeleteAccessControlRule`: Deletes an access control rule for the specified WorkMail organization.
- `DeleteAlias` — `POST /#X-Amz-Target=WorkMailService.DeleteAlias`: Remove one or more specified aliases from a set of aliases for a given user.
- `DeleteAvailabilityConfiguration` — `POST /#X-Amz-Target=WorkMailService.DeleteAvailabilityConfiguration`: Deletes the AvailabilityConfiguration for the given WorkMail organization and domain.
- `DeleteEmailMonitoringConfiguration` — `POST /#X-Amz-Target=WorkMailService.DeleteEmailMonitoringConfiguration`: Deletes the email monitoring configuration for a specified organization.
- `DeleteGroup` — `POST /#X-Amz-Target=WorkMailService.DeleteGroup`: Deletes a group from WorkMail.
- `DeleteImpersonationRole` — `POST /#X-Amz-Target=WorkMailService.DeleteImpersonationRole`: Deletes an impersonation role for the given WorkMail organization.
- `DeleteMailboxPermissions` — `POST /#X-Amz-Target=WorkMailService.DeleteMailboxPermissions`: Deletes permissions granted to a member (user or group).
- `DeleteMobileDeviceAccessOverride` — `POST /#X-Amz-Target=WorkMailService.DeleteMobileDeviceAccessOverride`: Deletes the mobile device access override for the given WorkMail organization, user, and device.
- `DeleteMobileDeviceAccessRule` — `POST /#X-Amz-Target=WorkMailService.DeleteMobileDeviceAccessRule`: Deletes a mobile device access rule for the specified WorkMail organization.
- `DeleteOrganization` — `POST /#X-Amz-Target=WorkMailService.DeleteOrganization`: Deletes an WorkMail organization and all underlying AWS resources managed by WorkMail as part of…
- `DeleteResource` — `POST /#X-Amz-Target=WorkMailService.DeleteResource`: Deletes the specified resource.
- `DeleteRetentionPolicy` — `POST /#X-Amz-Target=WorkMailService.DeleteRetentionPolicy`: Deletes the specified retention policy from the specified organization.
- `DeleteUser` — `POST /#X-Amz-Target=WorkMailService.DeleteUser`: Deletes a user from WorkMail and all subsequent systems.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-workmail-2017-10-01-openapi/`.
