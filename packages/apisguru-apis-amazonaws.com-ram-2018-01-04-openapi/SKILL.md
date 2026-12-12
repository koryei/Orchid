---
name: apisguru-apis-amazonaws-com-ram-2018-01-04-openapi
description: Call the AWS Resource Access Manager API (version 2018-01-04, 34 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-amazonaws.com-ram-2018-01-04-openapi. Use when a task mentions AWS Resource Access Manager or operations such as AcceptResourceShareInvitation, AssociateResourceShare, AssociateResourceSharePermission.
---

# AWS Resource Access Manager

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the AWS Resource Access Manager API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `http://ram.{region}.amazonaws.com`.
4. Authentication: API key (`hmac`).

## Operations (25 of 34 shown)

- `AcceptResourceShareInvitation` — `POST /acceptresourceshareinvitation`: Accepts an invitation to a resource share from another Amazon Web Services account.
- `AssociateResourceShare` — `POST /associateresourceshare`: Adds the specified list of principals and list of resources to a resource share.
- `AssociateResourceSharePermission` — `POST /associateresourcesharepermission`: Adds or replaces the RAM permission for a resource type included in a resource share.
- `CreatePermission` — `POST /createpermission`: Creates a customer managed permission for a specified resource type that you can attach to…
- `CreatePermissionVersion` — `POST /createpermissionversion`: Creates a new version of the specified customer managed permission.
- `CreateResourceShare` — `POST /createresourceshare`: Creates a resource share.
- `DeletePermission` — `DELETE /deletepermission#permissionArn`: Deletes the specified customer managed permission in the Amazon Web Services Region in which you…
- `DeletePermissionVersion` — `DELETE /deletepermissionversion#permissionArn&permissionVersion`: Deletes one version of a customer managed permission.
- `DeleteResourceShare` — `DELETE /deleteresourceshare#resourceShareArn`: Deletes the specified resource share.
- `DisassociateResourceShare` — `POST /disassociateresourceshare`: Removes the specified principals or resources from participating in the specified resource share.
- `DisassociateResourceSharePermission` — `POST /disassociateresourcesharepermission`: Removes a managed permission from a resource share.
- `EnableSharingWithAwsOrganization` — `POST /enablesharingwithawsorganization`: Enables resource sharing within your organization in Organizations.
- `GetPermission` — `POST /getpermission`: Retrieves the contents of a managed permission in JSON format.
- `GetResourcePolicies` — `POST /getresourcepolicies`: Retrieves the resource policies for the specified resources that you own and have shared.
- `GetResourceShareAssociations` — `POST /getresourceshareassociations`: Retrieves the lists of resources and principals that associated for resource shares that you own.
- `GetResourceShareInvitations` — `POST /getresourceshareinvitations`: Retrieves details about invitations that you have received for resource shares.
- `GetResourceShares` — `POST /getresourceshares`: Retrieves details about the resource shares that you own or that are shared with you.
- `ListPendingInvitationResources` — `POST /listpendinginvitationresources`: Lists the resources in a resource share that is shared with you but for which the invitation is…
- `ListPermissionAssociations` — `POST /listpermissionassociations`: Lists information about the managed permission and its associations to any resource shares that…
- `ListPermissionVersions` — `POST /listpermissionversions`: Lists the available versions of the specified RAM permission.
- `ListPermissions` — `POST /listpermissions`: Retrieves a list of available RAM permissions that you can use for the supported resource types.
- `ListPrincipals` — `POST /listprincipals`: Lists the principals that you are sharing resources with or that are sharing resources with you.
- `ListReplacePermissionAssociationsWork` — `POST /listreplacepermissionassociationswork`: Retrieves the current status of the asynchronous tasks performed by RAM when you perform the…
- `ListResourceSharePermissions` — `POST /listresourcesharepermissions`: Lists the RAM permissions that are associated with a resource share.
- `ListResourceTypes` — `POST /listresourcetypes`: Lists the resource types that can be shared by RAM.

## Verify

Run `bun test` inside `packages/apisguru-apis-amazonaws.com-ram-2018-01-04-openapi/`.
