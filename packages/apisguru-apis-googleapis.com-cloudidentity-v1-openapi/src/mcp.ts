/**
 * Semantic MCP (Model Context Protocol) server surface for the Google Cloud
 * Identity API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link CloudIdentityClient}.
 */
import { z } from "zod";
import { CloudIdentityClient } from "./client";
import type {
  AddIdpCredentialRequest,
  ApproveDeviceUserRequest,
  BlockDeviceUserRequest,
  CancelUserInvitationRequest,
  CancelWipeDeviceUserRequest,
  Device,
  Group,
  InboundSamlSsoProfile,
  InboundSsoAssignment,
  Membership,
  ModifyMembershipRolesRequest,
  SendUserInvitationRequest,
  WipeDeviceUserRequest,
} from "./types";

/** A single MCP tool exposing one Cloud Identity operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: CloudIdentityClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: CloudIdentityClient) => Promise<unknown>;
}

/**
 * Bridges a schema-validated body to the SDK's declared resource type.
 *
 * Zod proves the shape at runtime; the declared Google resource interfaces are
 * the compile-time contract, so one documented assertion connects the two.
 */
function asBody<T>(value: unknown): T {
  return value as T;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: CloudIdentityClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

/** Google resource name (`devices/{device}/deviceUsers/{user}`, `groups/{group}`, ...). */
const resourceName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Google resource name, for example devices/{device}/deviceUsers/{user} or groups/{group}");

/** `parent` collection resource name. */
const parentName = z
  .string()
  .min(1)
  .max(1024)
  .describe("Parent resource name, for example groups/{group} or devices/{device}");

/** Customer resource name. */
const customer = z
  .string()
  .min(1)
  .max(256)
  .describe("Customer resource name: customers/my_customer or customers/{customer}")
  .optional();

/** Page size, bounded by the per-endpoint documented maximum. */
const pageSize = z.number().int().positive().max(1000).describe("Maximum number of results to return").optional();

/** Opaque continuation token from a previous response. */
const pageToken = z.string().min(1).describe("next_page_token from a previous response").optional();

/** CEL filter expression. */
const filter = z.string().min(1).describe("Common Expression Language filter expression").optional();

/** Sort order specification. */
const orderBy = z.string().min(1).describe("Ordering specification for the results").optional();

/** Group view level. */
const groupView = z
  .enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"])
  .describe("Level of detail returned for each group")
  .optional();

/** Generic JSON object for open Google resource payloads. */
const jsonObject = z.record(z.string(), z.unknown());

/** Forward-compatible object schema for an open Google resource. */
function openResource<T extends z.ZodRawShape>(shape: T) {
  return z.object(shape).passthrough();
}

/** A long-running operation request body that carries only a customer. */
const customerOnlyRequest = openResource({ customer });

/** Empty request message (for example `SendUserInvitationRequest`). */
const emptyRequest = z.object({}).strict();

const entityKeySchema = openResource({
  id: z.string().min(1).optional().describe("Email address or identity-source specific id"),
  namespace: z.string().min(1).optional().describe("identitysources/{identity_source} for external identities"),
});

const deviceBody = openResource({
  assetTag: z.string().optional(),
  deviceId: z.string().optional(),
  hostname: z.string().optional(),
  serialNumber: z.string().optional(),
  wifiMacAddresses: z.array(z.string()).optional(),
  lastSyncTime: z.string().optional(),
});

const groupBody = openResource({
  displayName: z.string().min(1).optional(),
  description: z.string().optional(),
  parent: z.string().min(1).optional(),
  groupKey: entityKeySchema.optional(),
  labels: z.record(z.string(), z.string()).optional(),
  dynamicGroupMetadata: jsonObject.optional(),
});

const membershipRoleSchema = openResource({
  name: z.enum(["OWNER", "MANAGER", "MEMBER"]).optional(),
  expiryDetail: openResource({ expireTime: z.string().optional() }).optional(),
});

const membershipBody = openResource({
  preferredMemberKey: entityKeySchema,
  roles: z.array(membershipRoleSchema).optional(),
});

const modifyMembershipRolesBody = z
  .object({
    addRoles: z.array(membershipRoleSchema).optional(),
    removeRoles: z.array(z.string().min(1)).optional(),
    updateRolesParams: z
      .array(openResource({ fieldMask: z.string().optional(), membershipRole: membershipRoleSchema.optional() }))
      .optional(),
  })
  .strict();

const inboundSamlSsoProfileBody = openResource({
  customer: z.string().min(1).optional(),
  displayName: z.string().min(1).optional(),
  idpConfig: openResource({
    entityId: z.string().min(1),
    singleSignOnServiceUri: z.string().min(1),
    changePasswordUri: z.string().optional(),
    logoutRedirectUri: z.string().optional(),
  }).optional(),
});

const inboundSsoAssignmentBody = openResource({
  customer: z.string().min(1).optional(),
  rank: z.number().int().nonnegative().optional(),
  ssoMode: z.enum(["SSO_MODE_UNSPECIFIED", "SSO_OFF", "SAML_SSO", "DOMAIN_WIDE_SAML_IF_ENABLED"]).optional(),
  targetGroup: z.string().min(1).optional(),
  targetOrgUnit: z.string().min(1).optional(),
  samlSsoInfo: openResource({ inboundSamlSsoProfile: z.string().min(1) }).optional(),
  signInBehavior: openResource({
    redirectCondition: z.enum(["REDIRECT_CONDITION_UNSPECIFIED", "NEVER"]).optional(),
  }).optional(),
});

const addIdpCredentialBody = z
  .object({ pemData: z.string().min(1).describe("PEM encoded x509 certificate containing the IdP public key") })
  .strict();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "devices_list",
    description: "Lists or searches the devices of a customer, with optional CEL filter, ordering and paging.",
    method: "GET",
    path: "/v1/devices",
    inputSchema: z
      .object({
        customer,
        filter,
        orderBy,
        pageSize,
        pageToken,
        view: z.enum(["VIEW_UNSPECIFIED", "COMPANY_INVENTORY", "USER_ASSIGNED_DEVICES"]).optional(),
      })
      .strict(),
    handler: (input, client) => client.listDevices(input),
  }),
  defineTool({
    name: "devices_create",
    description: "Creates a company-owned device for a customer.",
    method: "POST",
    path: "/v1/devices",
    inputSchema: z.object({ customer, body: deviceBody }).strict(),
    handler: (input, client) => client.createDevice(asBody<Device>(input.body), { customer: input.customer }),
  }),
  defineTool({
    name: "groups_list",
    description: "Lists the group resources under a customer or identity source.",
    method: "GET",
    path: "/v1/groups",
    inputSchema: z.object({ parent: z.string().min(1).optional(), pageSize, pageToken, view: groupView }).strict(),
    handler: (input, client) => client.listGroups(input),
  }),
  defineTool({
    name: "groups_create",
    description: "Creates a group, optionally seeding it with an initial owner.",
    method: "POST",
    path: "/v1/groups",
    inputSchema: z
      .object({
        body: groupBody,
        initialGroupConfig: z.enum(["INITIAL_GROUP_CONFIG_UNSPECIFIED", "WITH_INITIAL_OWNER", "EMPTY"]).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.createGroup(asBody<Group>(input.body), { initialGroupConfig: input.initialGroupConfig }),
  }),
  defineTool({
    name: "groups_lookup",
    description: "Looks up the resource name of a group by its entity key.",
    method: "GET",
    path: "/v1/groups:lookup",
    inputSchema: z
      .object({
        "groupKey.id": z.string().min(1).optional().describe("Email address of an existing group or user"),
        "groupKey.namespace": z.string().min(1).optional().describe("identitysources/{identity_source}"),
      })
      .strict(),
    handler: (input, client) => client.lookupGroup(input),
  }),
  defineTool({
    name: "groups_search",
    description: "Searches for groups matching a CEL query.",
    method: "GET",
    path: "/v1/groups:search",
    inputSchema: z.object({ query: z.string().min(1).optional(), pageSize, pageToken, view: groupView }).strict(),
    handler: (input, client) => client.searchGroups(input),
  }),
  defineTool({
    name: "inbound_saml_sso_profiles_list",
    description: "Lists the inbound SAML SSO profiles of a customer.",
    method: "GET",
    path: "/v1/inboundSamlSsoProfiles",
    inputSchema: z.object({ filter, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listInboundSamlSsoProfiles(input),
  }),
  defineTool({
    name: "inbound_saml_sso_profiles_create",
    description: "Creates an inbound SAML SSO profile for a customer.",
    method: "POST",
    path: "/v1/inboundSamlSsoProfiles",
    inputSchema: z.object({ body: inboundSamlSsoProfileBody }).strict(),
    handler: (input, client) => client.createInboundSamlSsoProfile(asBody<InboundSamlSsoProfile>(input.body)),
  }),
  defineTool({
    name: "inbound_sso_assignments_list",
    description: "Lists the inbound SSO assignments of a customer.",
    method: "GET",
    path: "/v1/inboundSsoAssignments",
    inputSchema: z.object({ filter, pageSize, pageToken }).strict(),
    handler: (input, client) => client.listInboundSsoAssignments(input),
  }),
  defineTool({
    name: "inbound_sso_assignments_create",
    description: "Creates an inbound SSO assignment for a group or org unit.",
    method: "POST",
    path: "/v1/inboundSsoAssignments",
    inputSchema: z.object({ body: inboundSsoAssignmentBody }).strict(),
    handler: (input, client) => client.createInboundSsoAssignment(asBody<InboundSsoAssignment>(input.body)),
  }),
  defineTool({
    name: "inbound_sso_assignments_delete",
    description: "Deletes an inbound SSO assignment; use an SSO_OFF assignment to disable SSO instead.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, customer }).strict(),
    handler: (input, client) => client.deleteInboundSsoAssignment(input.name, { customer: input.customer }),
  }),
  defineTool({
    name: "inbound_sso_assignments_get",
    description: "Fetches one inbound SSO assignment by resource name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, readMask: z.string().min(1).optional() }).strict(),
    handler: (input, client) => client.getInboundSsoAssignment(input.name, { readMask: input.readMask }),
  }),
  defineTool({
    name: "inbound_sso_assignments_patch",
    description: "Updates fields of an inbound SSO assignment selected by the update mask.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z
      .object({ name: resourceName, updateMask: z.string().min(1).optional(), body: inboundSsoAssignmentBody })
      .strict(),
    handler: (input, client) =>
      client.patchInboundSsoAssignment(input.name, asBody<InboundSsoAssignment>(input.body), {
        updateMask: input.updateMask,
      }),
  }),
  defineTool({
    name: "device_users_approve",
    description: "Approves a device user so the user can access their data on the device.",
    method: "POST",
    path: "/v1/{name}:approve",
    inputSchema: z.object({ name: resourceName, body: customerOnlyRequest.optional() }).strict(),
    handler: (input, client) => client.approveDeviceUser(input.name, asBody<ApproveDeviceUserRequest>(input.body)),
  }),
  defineTool({
    name: "device_users_block",
    description: "Blocks a device user from accessing their data on the device.",
    method: "POST",
    path: "/v1/{name}:block",
    inputSchema: z.object({ name: resourceName, body: customerOnlyRequest.optional() }).strict(),
    handler: (input, client) => client.blockDeviceUser(input.name, asBody<BlockDeviceUserRequest>(input.body)),
  }),
  defineTool({
    name: "userinvitations_cancel",
    description: "Cancels a user invitation that was already sent.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ name: resourceName, body: emptyRequest.optional() }).strict(),
    handler: (input, client) =>
      client.cancelUserInvitation(input.name, asBody<CancelUserInvitationRequest>(input.body)),
  }),
  defineTool({
    name: "device_users_cancel_wipe",
    description: "Cancels an unfinished device user account wipe.",
    method: "POST",
    path: "/v1/{name}:cancelWipe",
    inputSchema: z.object({ name: resourceName, body: customerOnlyRequest.optional() }).strict(),
    handler: (input, client) =>
      client.cancelWipeDeviceUser(input.name, asBody<CancelWipeDeviceUserRequest>(input.body)),
  }),
  defineTool({
    name: "userinvitations_is_invitable_user",
    description: "Verifies whether a user account is eligible to receive an invitation.",
    method: "GET",
    path: "/v1/{name}:isInvitableUser",
    inputSchema: z.object({ name: resourceName }).strict(),
    handler: (input, client) => client.isInvitableUser(input.name),
  }),
  defineTool({
    name: "memberships_modify_membership_roles",
    description: "Adds, removes or updates the roles of a membership.",
    method: "POST",
    path: "/v1/{name}:modifyMembershipRoles",
    inputSchema: z.object({ name: resourceName, body: modifyMembershipRolesBody }).strict(),
    handler: (input, client) =>
      client.modifyMembershipRoles(input.name, asBody<ModifyMembershipRolesRequest>(input.body)),
  }),
  defineTool({
    name: "userinvitations_send",
    description: "Sends a user invitation email, creating the invitation when it does not exist yet.",
    method: "POST",
    path: "/v1/{name}:send",
    inputSchema: z.object({ name: resourceName, body: emptyRequest.optional() }).strict(),
    handler: (input, client) => client.sendUserInvitation(input.name, asBody<SendUserInvitationRequest>(input.body)),
  }),
  defineTool({
    name: "device_users_wipe",
    description: "Wipes the user's work account data from a device.",
    method: "POST",
    path: "/v1/{name}:wipe",
    inputSchema: z.object({ name: resourceName, body: customerOnlyRequest.optional() }).strict(),
    handler: (input, client) => client.wipeDeviceUser(input.name, asBody<WipeDeviceUserRequest>(input.body)),
  }),
  defineTool({
    name: "client_states_list",
    description: "Lists the client states stored by API clients for a device user.",
    method: "GET",
    path: "/v1/{parent}/clientStates",
    inputSchema: z.object({ parent: parentName, customer, filter, orderBy, pageToken }).strict(),
    handler: (input, client) =>
      client.listClientStates(input.parent, {
        customer: input.customer,
        filter: input.filter,
        orderBy: input.orderBy,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "device_users_list",
    description: "Lists or searches the device users under a device.",
    method: "GET",
    path: "/v1/{parent}/deviceUsers",
    inputSchema: z.object({ parent: parentName, customer, filter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listDeviceUsers(input.parent, {
        customer: input.customer,
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "idp_credentials_list",
    description: "Lists the IdP credentials of an inbound SAML SSO profile.",
    method: "GET",
    path: "/v1/{parent}/idpCredentials",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listIdpCredentials(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "idp_credentials_add",
    description: "Adds an IdP credential (up to two per SAML SSO profile).",
    method: "POST",
    path: "/v1/{parent}/idpCredentials:add",
    inputSchema: z.object({ parent: parentName, body: addIdpCredentialBody }).strict(),
    handler: (input, client) => client.addIdpCredential(input.parent, asBody<AddIdpCredentialRequest>(input.body)),
  }),
  defineTool({
    name: "memberships_list",
    description: "Lists the memberships within a group.",
    method: "GET",
    path: "/v1/{parent}/memberships",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken, view: groupView }).strict(),
    handler: (input, client) =>
      client.listMemberships(input.parent, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "memberships_create",
    description: "Creates a membership between a group and an entity.",
    method: "POST",
    path: "/v1/{parent}/memberships",
    inputSchema: z.object({ parent: parentName, body: membershipBody }).strict(),
    handler: (input, client) => client.createMembership(input.parent, asBody<Membership>(input.body)),
  }),
  defineTool({
    name: "memberships_check_transitive_membership",
    description: "Checks whether a member has a viewable transitive membership in a group.",
    method: "GET",
    path: "/v1/{parent}/memberships:checkTransitiveMembership",
    inputSchema: z.object({ parent: parentName, query: z.string().min(1).optional() }).strict(),
    handler: (input, client) => client.checkTransitiveMembership(input.parent, { query: input.query }),
  }),
  defineTool({
    name: "memberships_get_membership_graph",
    description: "Returns the membership graph of a member, optionally constrained to a group.",
    method: "GET",
    path: "/v1/{parent}/memberships:getMembershipGraph",
    inputSchema: z.object({ parent: parentName, query: z.string().min(1).optional() }).strict(),
    handler: (input, client) => client.getMembershipGraph(input.parent, { query: input.query }),
  }),
  defineTool({
    name: "memberships_lookup",
    description: "Looks up the resource name of a membership by its member entity key.",
    method: "GET",
    path: "/v1/{parent}/memberships:lookup",
    inputSchema: z
      .object({
        parent: parentName,
        "memberKey.id": z.string().min(1).optional(),
        "memberKey.namespace": z.string().min(1).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.lookupMembership(input.parent, {
        "memberKey.id": input["memberKey.id"],
        "memberKey.namespace": input["memberKey.namespace"],
      }),
  }),
  defineTool({
    name: "memberships_search_direct_groups",
    description: "Searches the direct groups of a member.",
    method: "GET",
    path: "/v1/{parent}/memberships:searchDirectGroups",
    inputSchema: z
      .object({ parent: parentName, query: z.string().min(1).optional(), orderBy, pageSize, pageToken })
      .strict(),
    handler: (input, client) =>
      client.searchDirectGroups(input.parent, {
        query: input.query,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "memberships_search_transitive_groups",
    description: "Searches the transitive groups of a member.",
    method: "GET",
    path: "/v1/{parent}/memberships:searchTransitiveGroups",
    inputSchema: z.object({ parent: parentName, query: z.string().min(1).optional(), pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.searchTransitiveGroups(input.parent, {
        query: input.query,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "memberships_search_transitive_memberships",
    description: "Searches the transitive memberships of a group.",
    method: "GET",
    path: "/v1/{parent}/memberships:searchTransitiveMemberships",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.searchTransitiveMemberships(input.parent, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "userinvitations_list",
    description: "Lists the user invitations of a customer.",
    method: "GET",
    path: "/v1/{parent}/userinvitations",
    inputSchema: z.object({ parent: parentName, filter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listUserInvitations(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "device_users_lookup",
    description: "Looks up the device user resource names associated with the caller's credentials.",
    method: "GET",
    path: "/v1/{parent}:lookup",
    inputSchema: z
      .object({
        parent: parentName,
        androidId: z.string().min(1).optional(),
        pageSize,
        pageToken,
        rawResourceId: z.string().min(1).optional(),
        userId: z.string().min(1).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.lookupDeviceUsers(input.parent, {
        androidId: input.androidId,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        rawResourceId: input.rawResourceId,
        userId: input.userId,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: CloudIdentityClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
