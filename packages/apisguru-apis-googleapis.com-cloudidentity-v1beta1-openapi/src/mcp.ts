import { z } from "zod";
import { ApiError, CloudIdentityClient, type CallOptions, type JsonObject } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Cloud Identity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-cloudidentity-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

const options: CallOptions = {};

/** A path parameter: a resource name such as `groups/123` or `devices/-/deviceUsers`. */
const resourceName = z
  .string()
  .min(1)
  .max(512)
  .describe("Resource name, e.g. groups/123abc or devices/-/deviceUsers/-");

/** Free-text query parameter. */
const text = (description: string): z.ZodString => z.string().describe(description);

/** Optional non-negative integer query parameter. */
const count = (description: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(0).describe(description).optional();

/** Caller-supplied Google API query parameters shared by every endpoint. */
const apiQueryShape = {
  access_token: text("OAuth access token.").optional(),
  alt: z.enum(["json", "media", "proto"]).describe("Data format for response.").optional(),
  callback: text("JSONP callback.").optional(),
  fields: text("Selector specifying which fields to include in a partial response.").optional(),
  key: text("API key.").optional(),
  oauth_token: text("OAuth 2.0 token for the current user.").optional(),
  prettyPrint: z.boolean().describe("Returns response with indentations and line breaks.").optional(),
  quotaUser: text("Quota identifier for server-side applications.").optional(),
  uploadType: text("Legacy upload protocol for media.").optional(),
  upload_protocol: text("Upload protocol for media.").optional(),
  "$.xgafv": z.enum(["1", "2"]).describe("V1 error format.").optional(),
} as const;

/** JSON request body. */
const jsonBody = z.record(z.string(), z.unknown()).describe("JSON request body.");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Declarative definition of one MCP tool. */
interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

/** Bind a declarative definition to a validated, executable tool. */
function tool<Schema extends z.ZodTypeAny>(definition: ToolDefinition<Schema>): McpTool<Schema> {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: (input: unknown) => run(definition.inputSchema, input, definition.execute),
  };
}

/** Body of an operation that accepts an optional JSON payload. */
function bodyOf(parsed: { body?: JsonObject }): JsonObject {
  return parsed.body ?? {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudIdentityClient): readonly McpTool[] {
  const devicesListSchema = z
    .object({
      ...apiQueryShape,
      customer: text("Resource name of the customer.").optional(),
      filter: text("Additional restrictions when fetching devices.").optional(),
      orderBy: text("Order specification for devices.").optional(),
      pageSize: count("Maximum number of devices to return."),
      pageToken: text("Page token from a previous call.").optional(),
      view: z.enum(["VIEW_UNSPECIFIED", "COMPANY_INVENTORY", "USER_ASSIGNED_DEVICES"]).optional(),
    })
    .strict();

  const groupsListSchema = z
    .object({
      ...apiQueryShape,
      parent: text("Parent resource, e.g. customers/C046psxkn.").optional(),
      pageSize: count("Maximum number of results."),
      pageToken: text("Page token from a previous call.").optional(),
      view: z.enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional(),
    })
    .strict();

  const groupsCreateSchema = z
    .object({
      initialGroupConfig: z
        .enum(["INITIAL_GROUP_CONFIG_UNSPECIFIED", "WITH_INITIAL_OWNER", "EMPTY"])
        .describe("Initial configuration option for the Group.")
        .optional(),
      body: jsonBody,
    })
    .strict();

  const groupsLookupSchema = z
    .object({
      ...apiQueryShape,
      "groupKey.id": text("ID of the entity.").optional(),
      "groupKey.namespace": text("Namespace of the entity.").optional(),
    })
    .strict();

  const groupsSearchSchema = z
    .object({
      ...apiQueryShape,
      orderBy: text("Ordering of groups.").optional(),
      pageSize: count("Maximum number of results."),
      pageToken: text("Page token from a previous call.").optional(),
      query: text("CEL search query.").optional(),
      view: z.enum(["BASIC", "FULL"]).optional(),
    })
    .strict();

  const samlProfilesListSchema = z
    .object({
      ...apiQueryShape,
      filter: text("CEL filter expression.").optional(),
      pageSize: count("Maximum number of profiles."),
      pageToken: text("Page token from a previous call.").optional(),
    })
    .strict();

  const ssoAssignmentsListSchema = z
    .object({
      ...apiQueryShape,
      filter: text("CEL filter expression.").optional(),
      pageSize: count("Maximum number of assignments."),
      pageToken: text("Page token from a previous call.").optional(),
    })
    .strict();

  const assignmentDeleteSchema = z
    .object({
      ...apiQueryShape,
      name: resourceName,
      customer: text("Resource name of the customer.").optional(),
    })
    .strict();

  const assignmentGetSchema = z
    .object({
      ...apiQueryShape,
      name: resourceName,
      readMask: text("Field-level read mask.").optional(),
    })
    .strict();

  const assignmentPatchSchema = z
    .object({
      ...apiQueryShape,
      name: resourceName,
      updateMask: text("Fields to be updated.").optional(),
      body: jsonBody,
    })
    .strict();

  const namedActionSchema = z.object({ name: resourceName, body: jsonBody.optional() }).strict();
  const parentedActionSchema = z.object({ parent: resourceName, body: jsonBody.optional() }).strict();

  const deviceUsersListSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      customer: text("Resource name of the customer.").optional(),
      filter: text("Additional restrictions when fetching devices.").optional(),
      orderBy: text("Order specification for devices.").optional(),
      pageSize: count("Maximum number of DeviceUsers."),
      pageToken: text("Page token from a previous call.").optional(),
    })
    .strict();

  const idpCredentialsListSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      pageSize: count("Maximum number of IdpCredentials."),
      pageToken: text("Page token from a previous call.").optional(),
    })
    .strict();

  const orgMembershipsListSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      customer: text("Customer that this OrgMembership belongs to.").optional(),
      filter: text("CEL search query.").optional(),
      pageSize: count("Maximum number of results."),
      pageToken: text("Page token from a previous call.").optional(),
    })
    .strict();

  const membershipsQuerySchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      query: text("CEL member query.").optional(),
    })
    .strict();

  const membershipsLookupSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      "memberKey.id": text("ID of the entity.").optional(),
      "memberKey.namespace": text("Namespace of the entity.").optional(),
    })
    .strict();

  const membershipsSearchDirectSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      orderBy: text("Ordering of membership relations.").optional(),
      pageSize: count("Default page size is 200 (max 1000)."),
      pageToken: text("Page token from a previous call.").optional(),
      query: text("CEL member query.").optional(),
    })
    .strict();

  const membershipsSearchTransitiveGroupsSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      pageSize: count("Default page size is 200 (max 1000)."),
      pageToken: text("Page token from a previous call.").optional(),
      query: text("CEL member query.").optional(),
    })
    .strict();

  const membershipsSearchTransitiveMembershipsSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      pageSize: count("Default page size is 200 (max 1000)."),
      pageToken: text("Page token from a previous call.").optional(),
    })
    .strict();

  const userInvitationsListSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      filter: text("Filter on the invitation state.").optional(),
      orderBy: text("Sort order of the results.").optional(),
      pageSize: count("Maximum number of invitations."),
      pageToken: text("Page token from a previous call.").optional(),
    })
    .strict();

  const deviceUsersLookupSchema = z
    .object({
      ...apiQueryShape,
      parent: resourceName,
      androidId: text("Android ID of the device.").optional(),
      pageSize: count("Maximum number of DeviceUsers."),
      pageToken: text("Page token from a previous call.").optional(),
      rawResourceId: text("Raw resource id used by Google Endpoint Verification.").optional(),
      userId: text("The user whose DeviceUser is fetched; must be 'me'.").optional(),
    })
    .strict();

  const invitableUserSchema = z.object({ ...apiQueryShape, name: resourceName }).strict();

  return [
    tool({
      name: "devices_list",
      description: "Lists or searches the devices of a customer (GET /v1beta1/devices).",
      method: "GET",
      path: "/v1beta1/devices",
      operationId: "cloudidentity.devices.list",
      inputSchema: devicesListSchema,
      execute: (parsed) => client.devicesList(parsed, options),
    }),
    tool({
      name: "devices_create",
      description: "Creates a company-owned device (POST /v1beta1/devices).",
      method: "POST",
      path: "/v1beta1/devices",
      operationId: "cloudidentity.devices.create",
      inputSchema: z.object({ body: jsonBody }).strict(),
      execute: (parsed) => client.devicesCreate(parsed.body, {}, options),
    }),
    tool({
      name: "groups_list",
      description: "Lists the Group resources under a customer or namespace (GET /v1beta1/groups).",
      method: "GET",
      path: "/v1beta1/groups",
      operationId: "cloudidentity.groups.list",
      inputSchema: groupsListSchema,
      execute: (parsed) => client.groupsList(parsed, options),
    }),
    tool({
      name: "groups_create",
      description: "Creates a Group (POST /v1beta1/groups).",
      method: "POST",
      path: "/v1beta1/groups",
      operationId: "cloudidentity.groups.create",
      inputSchema: groupsCreateSchema,
      execute: (parsed) =>
        client.groupsCreate(
          parsed.body,
          parsed.initialGroupConfig ? { initialGroupConfig: parsed.initialGroupConfig } : {},
          options
        ),
    }),
    tool({
      name: "groups_lookup",
      description: "Looks up the resource name of a Group by its EntityKey (GET /v1beta1/groups:lookup).",
      method: "GET",
      path: "/v1beta1/groups:lookup",
      operationId: "cloudidentity.groups.lookup",
      inputSchema: groupsLookupSchema,
      execute: (parsed) => client.groupsLookup(parsed, options),
    }),
    tool({
      name: "groups_search",
      description: "Searches Group resources matching a CEL query (GET /v1beta1/groups:search).",
      method: "GET",
      path: "/v1beta1/groups:search",
      operationId: "cloudidentity.groups.search",
      inputSchema: groupsSearchSchema,
      execute: (parsed) => client.groupsSearch(parsed, options),
    }),
    tool({
      name: "inbound_saml_sso_profiles_list",
      description: "Lists InboundSamlSsoProfiles for a customer (GET /v1beta1/inboundSamlSsoProfiles).",
      method: "GET",
      path: "/v1beta1/inboundSamlSsoProfiles",
      operationId: "cloudidentity.inboundSamlSsoProfiles.list",
      inputSchema: samlProfilesListSchema,
      execute: (parsed) => client.inboundSamlSsoProfilesList(parsed, options),
    }),
    tool({
      name: "inbound_saml_sso_profiles_create",
      description: "Creates an InboundSamlSsoProfile for a customer (POST /v1beta1/inboundSamlSsoProfiles).",
      method: "POST",
      path: "/v1beta1/inboundSamlSsoProfiles",
      operationId: "cloudidentity.inboundSamlSsoProfiles.create",
      inputSchema: z.object({ body: jsonBody }).strict(),
      execute: (parsed) => client.inboundSamlSsoProfilesCreate(parsed.body, {}, options),
    }),
    tool({
      name: "inbound_sso_assignments_list",
      description: "Lists the InboundSsoAssignments for a customer (GET /v1beta1/inboundSsoAssignments).",
      method: "GET",
      path: "/v1beta1/inboundSsoAssignments",
      operationId: "cloudidentity.inboundSsoAssignments.list",
      inputSchema: ssoAssignmentsListSchema,
      execute: (parsed) => client.inboundSsoAssignmentsList(parsed, options),
    }),
    tool({
      name: "inbound_sso_assignments_create",
      description: "Creates an InboundSsoAssignment (POST /v1beta1/inboundSsoAssignments).",
      method: "POST",
      path: "/v1beta1/inboundSsoAssignments",
      operationId: "cloudidentity.inboundSsoAssignments.create",
      inputSchema: z.object({ body: jsonBody }).strict(),
      execute: (parsed) => client.inboundSsoAssignmentsCreate(parsed.body, {}, options),
    }),
    tool({
      name: "inbound_sso_assignments_delete",
      description: "Deletes an InboundSsoAssignment (DELETE /v1beta1/{name}).",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "cloudidentity.inboundSsoAssignments.delete",
      inputSchema: assignmentDeleteSchema,
      execute: (parsed) => client.inboundSsoAssignmentsDelete(parsed, options),
    }),
    tool({
      name: "inbound_sso_assignments_get",
      description: "Gets an InboundSsoAssignment (GET /v1beta1/{name}).",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "cloudidentity.inboundSsoAssignments.get",
      inputSchema: assignmentGetSchema,
      execute: (parsed) => client.inboundSsoAssignmentsGet(parsed, options),
    }),
    tool({
      name: "inbound_sso_assignments_patch",
      description: "Updates an InboundSsoAssignment (PATCH /v1beta1/{name}).",
      method: "PATCH",
      path: "/v1beta1/{name}",
      operationId: "cloudidentity.inboundSsoAssignments.patch",
      inputSchema: assignmentPatchSchema,
      execute: (parsed) =>
        client.inboundSsoAssignmentsPatch(
          { name: parsed.name, updateMask: parsed.updateMask },
          parsed.body,
          options
        ),
    }),
    tool({
      name: "device_users_approve",
      description: "Approves a device to access user data (POST /v1beta1/{name}:approve).",
      method: "POST",
      path: "/v1beta1/{name}:approve",
      operationId: "cloudidentity.devices.deviceUsers.approve",
      inputSchema: namedActionSchema,
      execute: (parsed) => client.deviceUsersApprove({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "device_users_block",
      description: "Blocks a device from accessing user data (POST /v1beta1/{name}:block).",
      method: "POST",
      path: "/v1beta1/{name}:block",
      operationId: "cloudidentity.devices.deviceUsers.block",
      inputSchema: namedActionSchema,
      execute: (parsed) => client.deviceUsersBlock({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "user_invitations_cancel",
      description: "Cancels a UserInvitation that was already sent (POST /v1beta1/{name}:cancel).",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "cloudidentity.customers.userinvitations.cancel",
      inputSchema: namedActionSchema,
      execute: (parsed) => client.userInvitationsCancel({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "device_users_cancel_wipe",
      description: "Cancels an unfinished user account wipe (POST /v1beta1/{name}:cancelWipe).",
      method: "POST",
      path: "/v1beta1/{name}:cancelWipe",
      operationId: "cloudidentity.devices.deviceUsers.cancelWipe",
      inputSchema: namedActionSchema,
      execute: (parsed) => client.deviceUsersCancelWipe({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "user_invitations_is_invitable_user",
      description:
        "Verifies whether a user account is eligible for a UserInvitation (GET /v1beta1/{name}:isInvitableUser).",
      method: "GET",
      path: "/v1beta1/{name}:isInvitableUser",
      operationId: "cloudidentity.customers.userinvitations.isInvitableUser",
      inputSchema: invitableUserSchema,
      execute: (parsed) => client.userInvitationsIsInvitableUser(parsed, options),
    }),
    tool({
      name: "memberships_modify_membership_roles",
      description:
        "Modifies the MembershipRoles of a Membership (POST /v1beta1/{name}:modifyMembershipRoles).",
      method: "POST",
      path: "/v1beta1/{name}:modifyMembershipRoles",
      operationId: "cloudidentity.groups.memberships.modifyMembershipRoles",
      inputSchema: namedActionSchema,
      execute: (parsed) =>
        client.membershipsModifyMembershipRoles({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "org_memberships_move",
      description: "Moves an OrgMembership to a new OrgUnit (POST /v1beta1/{name}:move).",
      method: "POST",
      path: "/v1beta1/{name}:move",
      operationId: "cloudidentity.orgUnits.memberships.move",
      inputSchema: namedActionSchema,
      execute: (parsed) => client.orgMembershipsMove({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "user_invitations_send",
      description: "Sends a UserInvitation to email (POST /v1beta1/{name}:send).",
      method: "POST",
      path: "/v1beta1/{name}:send",
      operationId: "cloudidentity.customers.userinvitations.send",
      inputSchema: namedActionSchema,
      execute: (parsed) => client.userInvitationsSend({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "device_users_wipe",
      description: "Wipes the user's account on a device (POST /v1beta1/{name}:wipe).",
      method: "POST",
      path: "/v1beta1/{name}:wipe",
      operationId: "cloudidentity.devices.deviceUsers.wipe",
      inputSchema: namedActionSchema,
      execute: (parsed) => client.deviceUsersWipe({ name: parsed.name }, bodyOf(parsed), options),
    }),
    tool({
      name: "device_users_list",
      description: "Lists or searches DeviceUsers (GET /v1beta1/{parent}/deviceUsers).",
      method: "GET",
      path: "/v1beta1/{parent}/deviceUsers",
      operationId: "cloudidentity.devices.deviceUsers.list",
      inputSchema: deviceUsersListSchema,
      execute: (parsed) => client.deviceUsersList(parsed, options),
    }),
    tool({
      name: "idp_credentials_list",
      description:
        "Returns a list of IdpCredentials in an InboundSamlSsoProfile (GET /v1beta1/{parent}/idpCredentials).",
      method: "GET",
      path: "/v1beta1/{parent}/idpCredentials",
      operationId: "cloudidentity.inboundSamlSsoProfiles.idpCredentials.list",
      inputSchema: idpCredentialsListSchema,
      execute: (parsed) => client.idpCredentialsList(parsed, options),
    }),
    tool({
      name: "idp_credentials_add",
      description:
        "Adds an IdpCredential to an InboundSamlSsoProfile (POST /v1beta1/{parent}/idpCredentials:add).",
      method: "POST",
      path: "/v1beta1/{parent}/idpCredentials:add",
      operationId: "cloudidentity.inboundSamlSsoProfiles.idpCredentials.add",
      inputSchema: parentedActionSchema,
      execute: (parsed) => client.idpCredentialsAdd({ parent: parsed.parent }, bodyOf(parsed), options),
    }),
    tool({
      name: "org_memberships_list",
      description: "Lists OrgMembership resources in an OrgUnit (GET /v1beta1/{parent}/memberships).",
      method: "GET",
      path: "/v1beta1/{parent}/memberships",
      operationId: "cloudidentity.orgUnits.memberships.list",
      inputSchema: orgMembershipsListSchema,
      execute: (parsed) => client.orgMembershipsList(parsed, options),
    }),
    tool({
      name: "memberships_create",
      description: "Creates a Membership (POST /v1beta1/{parent}/memberships).",
      method: "POST",
      path: "/v1beta1/{parent}/memberships",
      operationId: "cloudidentity.groups.memberships.create",
      inputSchema: parentedActionSchema,
      execute: (parsed) => client.membershipsCreate({ parent: parsed.parent }, bodyOf(parsed), options),
    }),
    tool({
      name: "memberships_check_transitive_membership",
      description:
        "Checks a potential member for membership in a group (GET /v1beta1/{parent}/memberships:checkTransitiveMembership).",
      method: "GET",
      path: "/v1beta1/{parent}/memberships:checkTransitiveMembership",
      operationId: "cloudidentity.groups.memberships.checkTransitiveMembership",
      inputSchema: membershipsQuerySchema,
      execute: (parsed) => client.membershipsCheckTransitiveMembership(parsed, options),
    }),
    tool({
      name: "memberships_get_membership_graph",
      description:
        "Gets a membership graph of a member and optionally a group (GET /v1beta1/{parent}/memberships:getMembershipGraph).",
      method: "GET",
      path: "/v1beta1/{parent}/memberships:getMembershipGraph",
      operationId: "cloudidentity.groups.memberships.getMembershipGraph",
      inputSchema: membershipsQuerySchema,
      execute: (parsed) => client.membershipsGetMembershipGraph(parsed, options),
    }),
    tool({
      name: "memberships_lookup",
      description:
        "Looks up the resource name of a Membership by its EntityKey (GET /v1beta1/{parent}/memberships:lookup).",
      method: "GET",
      path: "/v1beta1/{parent}/memberships:lookup",
      operationId: "cloudidentity.groups.memberships.lookup",
      inputSchema: membershipsLookupSchema,
      execute: (parsed) => client.membershipsLookup(parsed, options),
    }),
    tool({
      name: "memberships_search_direct_groups",
      description: "Searches direct groups of a member (GET /v1beta1/{parent}/memberships:searchDirectGroups).",
      method: "GET",
      path: "/v1beta1/{parent}/memberships:searchDirectGroups",
      operationId: "cloudidentity.groups.memberships.searchDirectGroups",
      inputSchema: membershipsSearchDirectSchema,
      execute: (parsed) => client.membershipsSearchDirectGroups(parsed, options),
    }),
    tool({
      name: "memberships_search_transitive_groups",
      description:
        "Searches transitive groups of a member (GET /v1beta1/{parent}/memberships:searchTransitiveGroups).",
      method: "GET",
      path: "/v1beta1/{parent}/memberships:searchTransitiveGroups",
      operationId: "cloudidentity.groups.memberships.searchTransitiveGroups",
      inputSchema: membershipsSearchTransitiveGroupsSchema,
      execute: (parsed) => client.membershipsSearchTransitiveGroups(parsed, options),
    }),
    tool({
      name: "memberships_search_transitive_memberships",
      description:
        "Searches transitive memberships of a group (GET /v1beta1/{parent}/memberships:searchTransitiveMemberships).",
      method: "GET",
      path: "/v1beta1/{parent}/memberships:searchTransitiveMemberships",
      operationId: "cloudidentity.groups.memberships.searchTransitiveMemberships",
      inputSchema: membershipsSearchTransitiveMembershipsSchema,
      execute: (parsed) => client.membershipsSearchTransitiveMemberships(parsed, options),
    }),
    tool({
      name: "user_invitations_list",
      description: "Retrieves a list of UserInvitation resources (GET /v1beta1/{parent}/userinvitations).",
      method: "GET",
      path: "/v1beta1/{parent}/userinvitations",
      operationId: "cloudidentity.customers.userinvitations.list",
      inputSchema: userInvitationsListSchema,
      execute: (parsed) => client.userInvitationsList(parsed, options),
    }),
    tool({
      name: "device_users_lookup_self",
      description:
        "Looks up resource names of DeviceUsers associated with the caller's credentials (GET /v1beta1/{parent}:lookup).",
      method: "GET",
      path: "/v1beta1/{parent}:lookup",
      operationId: "cloudidentity.devices.deviceUsers.lookup",
      inputSchema: deviceUsersLookupSchema,
      execute: (parsed) => client.deviceUsersLookupSelf(parsed, options),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CloudIdentityClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudIdentityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudIdentityClient());
