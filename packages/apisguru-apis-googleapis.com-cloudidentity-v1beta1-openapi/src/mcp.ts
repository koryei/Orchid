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

/** Longest free-text or path value a single MCP argument may carry. */
const MAX_TEXT = 2048;
/** Longest resource name accepted for a path parameter. */
const MAX_NAME = 512;
/** Longest single JSON string leaf. */
const MAX_JSON_STRING = 4096;
/** Keys allowed in one JSON object. */
const MAX_JSON_KEYS = 64;
/** Entries allowed in one JSON array. */
const MAX_JSON_ITEMS = 64;
/** Nesting levels a JSON body may use. */
const JSON_DEPTH = 4;

/** Control characters (including CR and LF) that must never reach a header. */
const CONTROL = /[\u0000-\u001f\u007f]/;
/** Keys that would poison a prototype if they were merged into an object. */
const POISON_KEY = /^(?:__proto__|constructor|prototype)$/;
/** A resource name is a slash-separated path of safe segments. */
const SAFE_NAME = /^[A-Za-z0-9_.:@+-]+(?:\/[A-Za-z0-9_.:@+-]+)*$/;

/** A JSON object key: bounded, printable and never a prototype key. */
const SAFE_KEY: z.ZodType<string> = z
  .string()
  .min(1)
  .max(128)
  .refine((key) => !POISON_KEY.test(key) && !CONTROL.test(key), "Unsafe object key");

/** A path parameter: a resource name such as `groups/123` or `devices/-/deviceUsers`. */
const resourceName = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .regex(SAFE_NAME, "Resource name must be slash-separated safe segments")
  .refine(
    (value) => !value.split("/").some((segment) => segment === "." || segment === ".."),
    "Path traversal is not allowed"
  )
  .describe("Resource name, e.g. groups/123abc or devices/-/deviceUsers/-");

/** Free-text query parameter, bounded and free of control characters. */
const text = (description: string): z.ZodType<string> =>
  z
    .string()
    .max(MAX_TEXT)
    .refine((value) => !CONTROL.test(value), "Control characters are not allowed")
    .describe(description);

/** Optional non-negative integer query parameter. */
const count = (description: string): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(0).max(1000).describe(description).optional();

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

/** Scalar leaf of a JSON payload. */
const scalarJson = z.union([z.string().max(MAX_JSON_STRING), z.number().finite(), z.boolean(), z.null()]);

/**
 * Depth-bounded JSON value schema.
 *
 * Recursion stops at construction time (`depth` counts down to zero), so a
 * hostile deeply nested payload is rejected by the schema instead of blowing
 * the stack, and every object key is checked against prototype pollution.
 */
function jsonAt(depth: number): z.ZodType<unknown> {
  if (depth <= 0) {
    return scalarJson;
  }
  const nested = jsonAt(depth - 1);
  const record = z
    .record(SAFE_KEY, nested)
    .refine((value) => Object.keys(value).length <= MAX_JSON_KEYS, "Too many object keys");
  const list = z.array(nested).max(MAX_JSON_ITEMS);
  return z.union([scalarJson, record, list]);
}

/** JSON request body: bounded depth, bounded size, no prototype keys. */
const jsonBody = z
  .record(SAFE_KEY, jsonAt(JSON_DEPTH))
  .refine((value) => Object.keys(value).length <= MAX_JSON_KEYS, "Too many object keys")
  .describe("JSON request body.");

/** A body-only tool: the operation takes nothing but the JSON payload. */
const bodyOnlySchema = z.object({ body: jsonBody }).strict();

/** A named action: `{name}` path parameter plus an optional body. */
const namedActionSchema = z.object({ name: resourceName, body: jsonBody.optional() }).strict();

/** A parented action: `{parent}` path parameter plus an optional body. */
const parentedActionSchema = z.object({ parent: resourceName, body: jsonBody.optional() }).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Secret shapes that must never be echoed back in an MCP error result. */
const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[^\s"',]+/gi,
  /\b(?:access_token|oauth_token|id_token|refresh_token|api_key|key|token)=[^&\s"',]+/gi,
];

/**
 * Redact credentials from an error message before it leaves the server.
 *
 * Zod echoes the offending value for some issue codes and a transport error
 * may embed the request URL, so both are scrubbed here rather than trusted.
 */
export function redactMessage(message: string): string {
  let out = message.replace(/,?\s*received\s+.*$/is, "");
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, (match) => {
      const separator = match.indexOf("=");
      return separator > 0 ? `${match.slice(0, separator)}=[redacted]` : "Bearer [redacted]";
    });
  }
  return out.slice(0, 300);
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactMessage(raw);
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

/**
 * Per-operation argument schemas, keyed by the SDK method they serve.
 *
 * Every schema is strict, bounded and built from the shared primitives above,
 * so a hostile argument is rejected before it can reach the transport.
 */
function schemas(): Record<string, z.ZodTypeAny> {
  return {
    devicesList: z
      .object({
        ...apiQueryShape,
        customer: text("Resource name of the customer.").optional(),
        filter: text("Additional restrictions when fetching devices.").optional(),
        orderBy: text("Order specification for devices.").optional(),
        pageSize: count("Maximum number of devices to return."),
        pageToken: text("Page token from a previous call.").optional(),
        view: z.enum(["VIEW_UNSPECIFIED", "COMPANY_INVENTORY", "USER_ASSIGNED_DEVICES"]).optional(),
      })
      .strict(),
    devicesCreate: bodyOnlySchema,
    groupsList: z
      .object({
        ...apiQueryShape,
        parent: text("Parent resource, e.g. customers/C046psxkn.").optional(),
        pageSize: count("Maximum number of results."),
        pageToken: text("Page token from a previous call.").optional(),
        view: z.enum(["VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional(),
      })
      .strict(),
    groupsCreate: z
      .object({
        initialGroupConfig: z
          .enum(["INITIAL_GROUP_CONFIG_UNSPECIFIED", "WITH_INITIAL_OWNER", "EMPTY"])
          .describe("Initial configuration option for the Group.")
          .optional(),
        body: jsonBody,
      })
      .strict(),
    groupsLookup: z
      .object({
        ...apiQueryShape,
        "groupKey.id": text("ID of the entity.").optional(),
        "groupKey.namespace": text("Namespace of the entity.").optional(),
      })
      .strict(),
    groupsSearch: z
      .object({
        ...apiQueryShape,
        orderBy: text("Ordering of groups.").optional(),
        pageSize: count("Maximum number of results."),
        pageToken: text("Page token from a previous call.").optional(),
        query: text("CEL search query.").optional(),
        view: z.enum(["BASIC", "FULL"]).optional(),
      })
      .strict(),
    inboundSamlSsoProfilesList: z
      .object({
        ...apiQueryShape,
        filter: text("CEL filter expression.").optional(),
        pageSize: count("Maximum number of profiles."),
        pageToken: text("Page token from a previous call.").optional(),
      })
      .strict(),
    inboundSamlSsoProfilesCreate: bodyOnlySchema,
    inboundSsoAssignmentsList: z
      .object({
        ...apiQueryShape,
        filter: text("CEL filter expression.").optional(),
        pageSize: count("Maximum number of assignments."),
        pageToken: text("Page token from a previous call.").optional(),
      })
      .strict(),
    inboundSsoAssignmentsCreate: bodyOnlySchema,
    inboundSsoAssignmentsDelete: z
      .object({
        ...apiQueryShape,
        name: resourceName,
        customer: text("Resource name of the customer.").optional(),
      })
      .strict(),
    inboundSsoAssignmentsGet: z
      .object({
        ...apiQueryShape,
        name: resourceName,
        readMask: text("Field-level read mask.").optional(),
      })
      .strict(),
    inboundSsoAssignmentsPatch: z
      .object({
        ...apiQueryShape,
        name: resourceName,
        updateMask: text("Fields to be updated.").optional(),
        body: jsonBody,
      })
      .strict(),
    deviceUsersApprove: namedActionSchema,
    deviceUsersBlock: namedActionSchema,
    userInvitationsCancel: namedActionSchema,
    deviceUsersCancelWipe: namedActionSchema,
    userInvitationsIsInvitableUser: z.object({ ...apiQueryShape, name: resourceName }).strict(),
    membershipsModifyMembershipRoles: namedActionSchema,
    orgMembershipsMove: namedActionSchema,
    userInvitationsSend: namedActionSchema,
    deviceUsersWipe: namedActionSchema,
    deviceUsersList: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        customer: text("Resource name of the customer.").optional(),
        filter: text("Additional restrictions when fetching devices.").optional(),
        orderBy: text("Order specification for devices.").optional(),
        pageSize: count("Maximum number of DeviceUsers."),
        pageToken: text("Page token from a previous call.").optional(),
      })
      .strict(),
    idpCredentialsList: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        pageSize: count("Maximum number of IdpCredentials."),
        pageToken: text("Page token from a previous call.").optional(),
      })
      .strict(),
    idpCredentialsAdd: parentedActionSchema,
    orgMembershipsList: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        customer: text("Customer that this OrgMembership belongs to.").optional(),
        filter: text("CEL search query.").optional(),
        pageSize: count("Maximum number of results."),
        pageToken: text("Page token from a previous call.").optional(),
      })
      .strict(),
    membershipsCreate: parentedActionSchema,
    membershipsCheckTransitiveMembership: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        query: text("CEL member query.").optional(),
      })
      .strict(),
    membershipsGetMembershipGraph: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        query: text("CEL member query.").optional(),
      })
      .strict(),
    membershipsLookup: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        "memberKey.id": text("ID of the entity.").optional(),
        "memberKey.namespace": text("Namespace of the entity.").optional(),
      })
      .strict(),
    membershipsSearchDirectGroups: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        orderBy: text("Ordering of membership relations.").optional(),
        pageSize: count("Default page size is 200 (max 1000)."),
        pageToken: text("Page token from a previous call.").optional(),
        query: text("CEL member query.").optional(),
      })
      .strict(),
    membershipsSearchTransitiveGroups: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        pageSize: count("Default page size is 200 (max 1000)."),
        pageToken: text("Page token from a previous call.").optional(),
        query: text("CEL member query.").optional(),
      })
      .strict(),
    membershipsSearchTransitiveMemberships: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        pageSize: count("Default page size is 200 (max 1000)."),
        pageToken: text("Page token from a previous call.").optional(),
      })
      .strict(),
    userInvitationsList: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        filter: text("Filter on the invitation state.").optional(),
        orderBy: text("Sort order of the results.").optional(),
        pageSize: count("Maximum number of invitations."),
        pageToken: text("Page token from a previous call.").optional(),
      })
      .strict(),
    deviceUsersLookupSelf: z
      .object({
        ...apiQueryShape,
        parent: resourceName,
        androidId: text("Android ID of the device.").optional(),
        pageSize: count("Maximum number of DeviceUsers."),
        pageToken: text("Page token from a previous call.").optional(),
        rawResourceId: text("Raw resource id used by Google Endpoint Verification.").optional(),
        userId: text("The user whose DeviceUser is fetched; must be 'me'.").optional(),
      })
      .strict(),
  };
}

/** One MCP tool row: name, description, verb, path, operationId, SDK method. */
type ToolRow = readonly [name: string, description: string, method: string, path: string, operationId: string, fn: string];

/** One row per OpenAPI operation; the schema and the handler are derived from it. */
const TOOL_ROWS: readonly ToolRow[] = [
  ["devices_list", "Lists or searches the devices of a customer.", "GET", "/v1beta1/devices", "cloudidentity.devices.list", "devicesList"],
  ["devices_create", "Creates a company-owned device.", "POST", "/v1beta1/devices", "cloudidentity.devices.create", "devicesCreate"],
  ["groups_list", "Lists the Group resources under a customer or namespace.", "GET", "/v1beta1/groups", "cloudidentity.groups.list", "groupsList"],
  ["groups_create", "Creates a Group.", "POST", "/v1beta1/groups", "cloudidentity.groups.create", "groupsCreate"],
  ["groups_lookup", "Looks up the resource name of a Group by its EntityKey.", "GET", "/v1beta1/groups:lookup", "cloudidentity.groups.lookup", "groupsLookup"],
  ["groups_search", "Searches Group resources matching a CEL query.", "GET", "/v1beta1/groups:search", "cloudidentity.groups.search", "groupsSearch"],
  ["inbound_saml_sso_profiles_list", "Lists InboundSamlSsoProfiles for a customer.", "GET", "/v1beta1/inboundSamlSsoProfiles", "cloudidentity.inboundSamlSsoProfiles.list", "inboundSamlSsoProfilesList"],
  ["inbound_saml_sso_profiles_create", "Creates an InboundSamlSsoProfile for a customer.", "POST", "/v1beta1/inboundSamlSsoProfiles", "cloudidentity.inboundSamlSsoProfiles.create", "inboundSamlSsoProfilesCreate"],
  ["inbound_sso_assignments_list", "Lists the InboundSsoAssignments for a customer.", "GET", "/v1beta1/inboundSsoAssignments", "cloudidentity.inboundSsoAssignments.list", "inboundSsoAssignmentsList"],
  ["inbound_sso_assignments_create", "Creates an InboundSsoAssignment.", "POST", "/v1beta1/inboundSsoAssignments", "cloudidentity.inboundSsoAssignments.create", "inboundSsoAssignmentsCreate"],
  ["inbound_sso_assignments_delete", "Deletes an InboundSsoAssignment.", "DELETE", "/v1beta1/{name}", "cloudidentity.inboundSsoAssignments.delete", "inboundSsoAssignmentsDelete"],
  ["inbound_sso_assignments_get", "Gets an InboundSsoAssignment.", "GET", "/v1beta1/{name}", "cloudidentity.inboundSsoAssignments.get", "inboundSsoAssignmentsGet"],
  ["inbound_sso_assignments_patch", "Updates an InboundSsoAssignment.", "PATCH", "/v1beta1/{name}", "cloudidentity.inboundSsoAssignments.patch", "inboundSsoAssignmentsPatch"],
  ["device_users_approve", "Approves a device to access user data.", "POST", "/v1beta1/{name}:approve", "cloudidentity.devices.deviceUsers.approve", "deviceUsersApprove"],
  ["device_users_block", "Blocks a device from accessing user data.", "POST", "/v1beta1/{name}:block", "cloudidentity.devices.deviceUsers.block", "deviceUsersBlock"],
  ["user_invitations_cancel", "Cancels a UserInvitation that was already sent.", "POST", "/v1beta1/{name}:cancel", "cloudidentity.customers.userinvitations.cancel", "userInvitationsCancel"],
  ["device_users_cancel_wipe", "Cancels an unfinished user account wipe.", "POST", "/v1beta1/{name}:cancelWipe", "cloudidentity.devices.deviceUsers.cancelWipe", "deviceUsersCancelWipe"],
  ["user_invitations_is_invitable_user", "Verifies whether a user account is eligible for a UserInvitation.", "GET", "/v1beta1/{name}:isInvitableUser", "cloudidentity.customers.userinvitations.isInvitableUser", "userInvitationsIsInvitableUser"],
  ["memberships_modify_membership_roles", "Modifies the MembershipRoles of a Membership.", "POST", "/v1beta1/{name}:modifyMembershipRoles", "cloudidentity.groups.memberships.modifyMembershipRoles", "membershipsModifyMembershipRoles"],
  ["org_memberships_move", "Moves an OrgMembership to a new OrgUnit.", "POST", "/v1beta1/{name}:move", "cloudidentity.orgUnits.memberships.move", "orgMembershipsMove"],
  ["user_invitations_send", "Sends a UserInvitation to email.", "POST", "/v1beta1/{name}:send", "cloudidentity.customers.userinvitations.send", "userInvitationsSend"],
  ["device_users_wipe", "Wipes the user's account on a device.", "POST", "/v1beta1/{name}:wipe", "cloudidentity.devices.deviceUsers.wipe", "deviceUsersWipe"],
  ["device_users_list", "Lists or searches DeviceUsers.", "GET", "/v1beta1/{parent}/deviceUsers", "cloudidentity.devices.deviceUsers.list", "deviceUsersList"],
  ["idp_credentials_list", "Returns a list of IdpCredentials in an InboundSamlSsoProfile.", "GET", "/v1beta1/{parent}/idpCredentials", "cloudidentity.inboundSamlSsoProfiles.idpCredentials.list", "idpCredentialsList"],
  ["idp_credentials_add", "Adds an IdpCredential to an InboundSamlSsoProfile.", "POST", "/v1beta1/{parent}/idpCredentials:add", "cloudidentity.inboundSamlSsoProfiles.idpCredentials.add", "idpCredentialsAdd"],
  ["org_memberships_list", "Lists OrgMembership resources in an OrgUnit.", "GET", "/v1beta1/{parent}/memberships", "cloudidentity.orgUnits.memberships.list", "orgMembershipsList"],
  ["memberships_create", "Creates a Membership.", "POST", "/v1beta1/{parent}/memberships", "cloudidentity.groups.memberships.create", "membershipsCreate"],
  ["memberships_check_transitive_membership", "Checks a potential member for membership in a group.", "GET", "/v1beta1/{parent}/memberships:checkTransitiveMembership", "cloudidentity.groups.memberships.checkTransitiveMembership", "membershipsCheckTransitiveMembership"],
  ["memberships_get_membership_graph", "Gets a membership graph of a member and optionally a group.", "GET", "/v1beta1/{parent}/memberships:getMembershipGraph", "cloudidentity.groups.memberships.getMembershipGraph", "membershipsGetMembershipGraph"],
  ["memberships_lookup", "Looks up the resource name of a Membership by its EntityKey.", "GET", "/v1beta1/{parent}/memberships:lookup", "cloudidentity.groups.memberships.lookup", "membershipsLookup"],
  ["memberships_search_direct_groups", "Searches direct groups of a member.", "GET", "/v1beta1/{parent}/memberships:searchDirectGroups", "cloudidentity.groups.memberships.searchDirectGroups", "membershipsSearchDirectGroups"],
  ["memberships_search_transitive_groups", "Searches transitive groups of a member.", "GET", "/v1beta1/{parent}/memberships:searchTransitiveGroups", "cloudidentity.groups.memberships.searchTransitiveGroups", "membershipsSearchTransitiveGroups"],
  ["memberships_search_transitive_memberships", "Searches transitive memberships of a group.", "GET", "/v1beta1/{parent}/memberships:searchTransitiveMemberships", "cloudidentity.groups.memberships.searchTransitiveMemberships", "membershipsSearchTransitiveMemberships"],
  ["user_invitations_list", "Retrieves a list of UserInvitation resources.", "GET", "/v1beta1/{parent}/userinvitations", "cloudidentity.customers.userinvitations.list", "userInvitationsList"],
  ["device_users_lookup_self", "Looks up resource names of DeviceUsers associated with the caller's credentials.", "GET", "/v1beta1/{parent}:lookup", "cloudidentity.devices.deviceUsers.lookup", "deviceUsersLookupSelf"],
];

/** Callable shape of one generated SDK operation. */
type Operation = (...args: unknown[]) => Promise<unknown>;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CloudIdentityClient): readonly McpTool[] {
  const inputs = schemas();
  const dispatch = client as unknown as Record<string, Operation>;
  return TOOL_ROWS.map(([name, description, method, path, operationId, fn]) => {
    const inputSchema = inputs[fn];
    if (!inputSchema) {
      throw new Error(`Missing input schema for operation: ${fn}`);
    }
    const pathKey = path.includes("{name}") ? "name" : path.includes("{parent}") ? "parent" : null;
    const hasBody = method === "POST" || method === "PATCH" || method === "PUT";
    return tool({
      name,
      description: `${description} (${method} ${path})`,
      method,
      path,
      operationId,
      inputSchema,
      execute: async (input) => {
        const parsed = input as Record<string, unknown>;
        const rest: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(parsed)) {
          if (key !== "body") {
            rest[key] = value;
          }
        }
        const target = dispatch[fn];
        if (!target) {
          throw new Error(`Unknown operation: ${fn}`);
        }
        const args: unknown[] = [];
        if (pathKey) {
          args.push(rest);
          if (hasBody) {
            args.push(parsed.body ?? {});
          }
        } else if (hasBody) {
          args.push(parsed.body ?? {});
          args.push(rest);
        } else {
          args.push(rest);
        }
        args.push(options);
        return target.apply(client, args);
      },
    });
  });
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CloudIdentityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CloudIdentityClient());
