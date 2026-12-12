---
name: apisguru-apis-googleapis-com-cloudidentity-v1beta1-openapi
description: Call the Cloud Identity API API (version v1beta1, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi. Use when a task mentions Cloud Identity API or operations such as cloudidentity.devices.list, cloudidentity.devices.create, cloudidentity.groups.list.
---

# Cloud Identity API

<!-- orchid-docs: baseline -->

## When to use this

Use it when you need to talk to the Cloud Identity API API and want a typed, dependency-free client or ready-made MCP tools instead of writing HTTP calls by hand.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi/src/client.ts`. `SDK_ENDPOINTS` lists every operation (method, path, operation id).
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema.
3. Base URL: `https://cloudidentity.googleapis.com/`.
4. Authentication: OAuth 2.0 (`Oauth2`), OAuth 2.0 (`Oauth2c`).

## Operations (25 of 35 shown)

- `cloudidentity.devices.list` — `GET /v1beta1/devices`: Lists/Searches devices.
- `cloudidentity.devices.create` — `POST /v1beta1/devices`: Creates a device.
- `cloudidentity.groups.list` — `GET /v1beta1/groups`: Lists the Group resources under a customer or namespace.
- `cloudidentity.groups.create` — `POST /v1beta1/groups`: Creates a Group.
- `cloudidentity.groups.lookup` — `GET /v1beta1/groups:lookup`: Looks up the resource name(https://cloud.google.com/apis/design/resourcenames) of a Group by its…
- `cloudidentity.groups.search` — `GET /v1beta1/groups:search`: Searches for Group resources matching a specified query.
- `cloudidentity.inboundSamlSsoProfiles.list` — `GET /v1beta1/inboundSamlSsoProfiles`: Lists InboundSamlSsoProfiles for a customer.
- `cloudidentity.inboundSamlSsoProfiles.create` — `POST /v1beta1/inboundSamlSsoProfiles`: Creates an InboundSamlSsoProfile for a customer.
- `cloudidentity.inboundSsoAssignments.list` — `GET /v1beta1/inboundSsoAssignments`: Lists the InboundSsoAssignments for a Customer.
- `cloudidentity.inboundSsoAssignments.create` — `POST /v1beta1/inboundSsoAssignments`: Creates an InboundSsoAssignment for users and devices in a Customer under a given Group or OrgUnit.
- `cloudidentity.inboundSsoAssignments.get` — `GET /v1beta1/{name}`: Gets an InboundSsoAssignment.
- `cloudidentity.inboundSsoAssignments.delete` — `DELETE /v1beta1/{name}`: Deletes an InboundSsoAssignment.
- `cloudidentity.inboundSsoAssignments.patch` — `PATCH /v1beta1/{name}`: Updates an InboundSsoAssignment.
- `cloudidentity.devices.deviceUsers.approve` — `POST /v1beta1/{name}:approve`: Approves device to access user data.
- `cloudidentity.devices.deviceUsers.block` — `POST /v1beta1/{name}:block`: Blocks device from accessing user data
- `cloudidentity.customers.userinvitations.cancel` — `POST /v1beta1/{name}:cancel`: Cancels a UserInvitation that was already sent.
- `cloudidentity.devices.deviceUsers.cancelWipe` — `POST /v1beta1/{name}:cancelWipe`: Cancels an unfinished user account wipe.
- `cloudidentity.customers.userinvitations.isInvitableUser` — `GET /v1beta1/{name}:isInvitableUser`: Verifies whether a user account is eligible to receive a UserInvitation (is an unmanaged account).
- `cloudidentity.groups.memberships.modifyMembershipRoles` — `POST /v1beta1/{name}:modifyMembershipRoles`: Modifies the MembershipRoles of a Membership.
- `cloudidentity.orgUnits.memberships.move` — `POST /v1beta1/{name}:move`: Move an OrgMembership to a new OrgUnit.
- `cloudidentity.customers.userinvitations.send` — `POST /v1beta1/{name}:send`: Sends a UserInvitation to email.
- `cloudidentity.devices.deviceUsers.wipe` — `POST /v1beta1/{name}:wipe`: Wipes the user's account on a device.
- `cloudidentity.devices.deviceUsers.list` — `GET /v1beta1/{parent}/deviceUsers`: Lists/Searches DeviceUsers.
- `cloudidentity.inboundSamlSsoProfiles.idpCredentials.list` — `GET /v1beta1/{parent}/idpCredentials`: Returns a list of IdpCredentials in an InboundSamlSsoProfile.
- `cloudidentity.inboundSamlSsoProfiles.idpCredentials.add` — `POST /v1beta1/{parent}/idpCredentials:add`: Adds an IdpCredential.

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi/`.
