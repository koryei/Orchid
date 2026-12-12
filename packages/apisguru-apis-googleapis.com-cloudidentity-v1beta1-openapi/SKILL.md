---
name: apisguru-apis-googleapis-com-cloudidentity-v1beta1-openapi
description: Call the Cloud Identity API (version v1beta1, 35 operations) from TypeScript or through MCP tools using the zero-dependency Orchid package apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi. Use when a task mentions Cloud Identity API, groups, memberships, devices or SSO assignments, or operations such as cloudidentity.groups.list, cloudidentity.groups.memberships.searchTransitiveGroups, cloudidentity.devices.deviceUsers.wipe.
---

# Cloud Identity API

<!-- orchid-docs: polished -->

## When to use this

Use this package when you need to read or change Google Cloud Identity data and want a typed, dependency-free client, or ready-made MCP tools, instead of writing HTTP calls by hand.

Concrete requests that should trigger it:

- "List the groups of customer `C046psxkn`." → `groupsList` / tool `groups_list` (`GET /v1beta1/groups`).
- "Find a group's resource name from an email address." → `groupsLookup` / `groups_lookup` (`GET /v1beta1/groups:lookup`).
- "Search groups whose display name starts with `dev`." → `groupsSearch` / `groups_search` (`GET /v1beta1/groups:search`).
- "Create a group." → `groupsCreate` / `groups_create` (`POST /v1beta1/groups`).
- "Add member `a@b.com` to group `groups/123`." → `membershipsCreate` / `memberships_create` (`POST /v1beta1/{parent}/memberships`).
- "Is `a@b.com` a member of this group, directly or indirectly?" → `membershipsCheckTransitiveMembership` / `memberships_check_transitive_membership`.
- "Which groups is this user transitively in?" → `membershipsSearchTransitiveGroups` / `memberships_search_transitive_groups`.
- "Who is transitively inside this group?" → `membershipsSearchTransitiveMemberships` / `memberships_search_transitive_memberships`.
- "Show the membership path between a member and a group." → `membershipsGetMembershipGraph` / `memberships_get_membership_graph`.
- "Give this member the OWNER role." → `membershipsModifyMembershipRoles` / `memberships_modify_membership_roles`.
- "List the devices of a customer." → `devicesList` / `devices_list` (`GET /v1beta1/devices`).
- "List the users of device `devices/1`." → `deviceUsersList` / `device_users_list` (`GET /v1beta1/{parent}/deviceUsers`).
- "Approve, block, wipe or cancel a wipe for a device user." → `deviceUsersApprove`, `deviceUsersBlock`, `deviceUsersWipe`, `deviceUsersCancelWipe` (`POST /v1beta1/{name}:approve`, `:block`, `:wipe`, `:cancelWipe`).
- "List or change inbound SSO assignments." → `inboundSsoAssignmentsList`, `inboundSsoAssignmentsGet`, `inboundSsoAssignmentsCreate`, `inboundSsoAssignmentsPatch`, `inboundSsoAssignmentsDelete`.
- "List the SAML SSO profiles or their IdP credentials." → `inboundSamlSsoProfilesList`, `idpCredentialsList`, `idpCredentialsAdd`.
- "Invite a user to the organization." → `userInvitationsIsInvitableUser`, `userInvitationsSend`, `userInvitationsCancel`, `userInvitationsList`.
- "Move an org membership to another org unit." → `orgMembershipsMove` / `org_memberships_move`.

Do not use it for other Google APIs. It talks only to `https://cloudidentity.googleapis.com/`.

## How to use it

1. SDK: the client lives in `packages/apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi/src/client.ts`. `CloudIdentityClient` has one method per operation; `SDK_ENDPOINTS` lists them all (method, path, operation id). `createClient(options)` is a shortcut for `new CloudIdentityClient(options)`.
2. MCP: the tools live in `packages/apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi/src/mcp.ts`. `MCP_TOOLS` has one tool per operation with a strict input schema, and `createMcpServer(client)` binds them to a client you pass in.
3. Base URL: `https://cloudidentity.googleapis.com/`. You can override it with the `baseUrl` option.
4. Authentication: OAuth 2.0, with two flows declared in the document: implicit (`Oauth2`) and authorization code (`Oauth2c`). Pass `getAccessToken` to the client; `createTokenProvider` from `src/auth.ts` shares one refresh between concurrent calls.

Method arguments follow a simple order:

- Collection reads such as `groupsList` take query parameters: `client.groupsList({ parent, pageSize })`.
- Operations with a `{name}` or `{parent}` path take that value inside the same parameter object: `client.deviceUsersWipe({ name: "devices/1/deviceUsers/2" })`.
- Operations with a request body take it as the next argument: `client.groupsCreate({ displayName: "Ops", parent: "customers/C1" }, { initialGroupConfig: "WITH_INITIAL_OWNER" })`.

Errors are thrown as `ApiError`, which carries `status` and `body`. Responses with status 429 or 502–504 are retried automatically.

## Operations (35)

| Method | Path | Operation | SDK method | MCP tool |
|---|---|---|---|---|
| `GET` | `/v1beta1/devices` | `cloudidentity.devices.list` | `devicesList` | `devices_list` |
| `POST` | `/v1beta1/devices` | `cloudidentity.devices.create` | `devicesCreate` | `devices_create` |
| `GET` | `/v1beta1/groups` | `cloudidentity.groups.list` | `groupsList` | `groups_list` |
| `POST` | `/v1beta1/groups` | `cloudidentity.groups.create` | `groupsCreate` | `groups_create` |
| `GET` | `/v1beta1/groups:lookup` | `cloudidentity.groups.lookup` | `groupsLookup` | `groups_lookup` |
| `GET` | `/v1beta1/groups:search` | `cloudidentity.groups.search` | `groupsSearch` | `groups_search` |
| `GET` | `/v1beta1/inboundSamlSsoProfiles` | `cloudidentity.inboundSamlSsoProfiles.list` | `inboundSamlSsoProfilesList` | `inbound_saml_sso_profiles_list` |
| `POST` | `/v1beta1/inboundSamlSsoProfiles` | `cloudidentity.inboundSamlSsoProfiles.create` | `inboundSamlSsoProfilesCreate` | `inbound_saml_sso_profiles_create` |
| `GET` | `/v1beta1/inboundSsoAssignments` | `cloudidentity.inboundSsoAssignments.list` | `inboundSsoAssignmentsList` | `inbound_sso_assignments_list` |
| `POST` | `/v1beta1/inboundSsoAssignments` | `cloudidentity.inboundSsoAssignments.create` | `inboundSsoAssignmentsCreate` | `inbound_sso_assignments_create` |
| `GET` | `/v1beta1/{name}` | `cloudidentity.inboundSsoAssignments.get` | `inboundSsoAssignmentsGet` | `inbound_sso_assignments_get` |
| `DELETE` | `/v1beta1/{name}` | `cloudidentity.inboundSsoAssignments.delete` | `inboundSsoAssignmentsDelete` | `inbound_sso_assignments_delete` |
| `PATCH` | `/v1beta1/{name}` | `cloudidentity.inboundSsoAssignments.patch` | `inboundSsoAssignmentsPatch` | `inbound_sso_assignments_patch` |
| `POST` | `/v1beta1/{name}:approve` | `cloudidentity.devices.deviceUsers.approve` | `deviceUsersApprove` | `device_users_approve` |
| `POST` | `/v1beta1/{name}:block` | `cloudidentity.devices.deviceUsers.block` | `deviceUsersBlock` | `device_users_block` |
| `POST` | `/v1beta1/{name}:cancel` | `cloudidentity.customers.userinvitations.cancel` | `userInvitationsCancel` | `user_invitations_cancel` |
| `POST` | `/v1beta1/{name}:cancelWipe` | `cloudidentity.devices.deviceUsers.cancelWipe` | `deviceUsersCancelWipe` | `device_users_cancel_wipe` |
| `GET` | `/v1beta1/{name}:isInvitableUser` | `cloudidentity.customers.userinvitations.isInvitableUser` | `userInvitationsIsInvitableUser` | `user_invitations_is_invitable_user` |
| `POST` | `/v1beta1/{name}:modifyMembershipRoles` | `cloudidentity.groups.memberships.modifyMembershipRoles` | `membershipsModifyMembershipRoles` | `memberships_modify_membership_roles` |
| `POST` | `/v1beta1/{name}:move` | `cloudidentity.orgUnits.memberships.move` | `orgMembershipsMove` | `org_memberships_move` |
| `POST` | `/v1beta1/{name}:send` | `cloudidentity.customers.userinvitations.send` | `userInvitationsSend` | `user_invitations_send` |
| `POST` | `/v1beta1/{name}:wipe` | `cloudidentity.devices.deviceUsers.wipe` | `deviceUsersWipe` | `device_users_wipe` |
| `GET` | `/v1beta1/{parent}/deviceUsers` | `cloudidentity.devices.deviceUsers.list` | `deviceUsersList` | `device_users_list` |
| `GET` | `/v1beta1/{parent}/idpCredentials` | `cloudidentity.inboundSamlSsoProfiles.idpCredentials.list` | `idpCredentialsList` | `idp_credentials_list` |
| `POST` | `/v1beta1/{parent}/idpCredentials:add` | `cloudidentity.inboundSamlSsoProfiles.idpCredentials.add` | `idpCredentialsAdd` | `idp_credentials_add` |
| `GET` | `/v1beta1/{parent}/memberships` | `cloudidentity.orgUnits.memberships.list` | `orgMembershipsList` | `org_memberships_list` |
| `POST` | `/v1beta1/{parent}/memberships` | `cloudidentity.groups.memberships.create` | `membershipsCreate` | `memberships_create` |
| `GET` | `/v1beta1/{parent}/memberships:checkTransitiveMembership` | `cloudidentity.groups.memberships.checkTransitiveMembership` | `membershipsCheckTransitiveMembership` | `memberships_check_transitive_membership` |
| `GET` | `/v1beta1/{parent}/memberships:getMembershipGraph` | `cloudidentity.groups.memberships.getMembershipGraph` | `membershipsGetMembershipGraph` | `memberships_get_membership_graph` |
| `GET` | `/v1beta1/{parent}/memberships:lookup` | `cloudidentity.groups.memberships.lookup` | `membershipsLookup` | `memberships_lookup` |
| `GET` | `/v1beta1/{parent}/memberships:searchDirectGroups` | `cloudidentity.groups.memberships.searchDirectGroups` | `membershipsSearchDirectGroups` | `memberships_search_direct_groups` |
| `GET` | `/v1beta1/{parent}/memberships:searchTransitiveGroups` | `cloudidentity.groups.memberships.searchTransitiveGroups` | `membershipsSearchTransitiveGroups` | `memberships_search_transitive_groups` |
| `GET` | `/v1beta1/{parent}/memberships:searchTransitiveMemberships` | `cloudidentity.groups.memberships.searchTransitiveMemberships` | `membershipsSearchTransitiveMemberships` | `memberships_search_transitive_memberships` |
| `GET` | `/v1beta1/{parent}/userinvitations` | `cloudidentity.customers.userinvitations.list` | `userInvitationsList` | `user_invitations_list` |
| `GET` | `/v1beta1/{parent}:lookup` | `cloudidentity.devices.deviceUsers.lookup` | `deviceUsersLookupSelf` | `device_users_lookup_self` |

## Verify

Run `bun test` inside `packages/apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi/`.
