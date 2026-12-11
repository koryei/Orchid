import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckAvailabilityParameters,
  type DebugSendParameters,
  type NamespaceCreateOrUpdateParameters,
  type NamespacePatchParameters,
  type NotificationHubCreateOrUpdateParameters,
  type NotificationHubPatchParameters,
  type PolicykeyResource,
  type SharedAccessAuthorizationRuleCreateOrUpdateParameters,
} from "./client";
import { hasControlChars, jsonBudgetIssue, redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the NotificationHubs API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-notificationhubs-2017-04-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Longest accepted path-parameter string. */
const MAX_SEGMENT_CHARS = 256;
/** Longest accepted free-form body string. */
const MAX_BODY_TEXT = 65_536;
/** Longest error message echoed back through a tool result. */
const MAX_ERROR_TEXT = 500;
/** Node budget for a single MCP tool input. */
const MAX_INPUT_NODES = 5_000;

const NS_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces";
const NS_ONE = `${NS_BASE}/{namespaceName}`;
const NS_RULE = `${NS_ONE}/AuthorizationRules/{authorizationRuleName}`;
const HUB_BASE = `${NS_ONE}/notificationHubs`;
const HUB_ONE = `${HUB_BASE}/{notificationHubName}`;
const HUB_RULE = `${HUB_ONE}/AuthorizationRules/{authorizationRuleName}`;

/** A bounded, control-character-free path parameter. */
function segment(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_SEGMENT_CHARS)
    .refine((value: string) => !hasControlChars(value), {
      message: "control characters are not allowed",
    })
    .describe(description);
}

const subscriptionId = segment("Azure subscription id; falls back to the client default").optional();
const resourceGroupName = segment("Resource group name");
const namespaceName = segment("NotificationHubs namespace name");
const notificationHubName = segment("Notification hub name");
const authorizationRuleName = segment("Authorization rule name");

const subscriptionParams = { subscriptionId };
const resourceGroupParams = { resourceGroupName, subscriptionId };
const namespaceParams = { resourceGroupName, namespaceName, subscriptionId };
const namespaceRuleParams = { ...namespaceParams, authorizationRuleName };
const hubParams = { ...namespaceParams, notificationHubName };
const hubRuleParams = { ...hubParams, authorizationRuleName };

const skuSchema = z
  .object({
    capacity: z.number().int().optional(),
    family: z.string().max(MAX_SEGMENT_CHARS).optional(),
    name: z.enum(["Free", "Basic", "Standard"]),
    size: z.string().max(MAX_SEGMENT_CHARS).optional(),
    tier: z.string().max(MAX_SEGMENT_CHARS).optional(),
  })
  .strict()
  .describe("The Sku description for a namespace");

const tagsSchema = z
  .record(z.string().max(MAX_BODY_TEXT))
  .refine((tags: Record<string, string>) => Object.keys(tags).length <= 100, {
    message: "at most 100 tags are accepted",
  })
  .describe("Resource tags");

const checkAvailabilityBody = z
  .object({
    name: z.string().min(1).max(MAX_SEGMENT_CHARS).describe("Resource name to check"),
    location: z.string().min(1).max(MAX_SEGMENT_CHARS).optional(),
    isAvailiable: z.boolean().optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to the Check Name Availability operation");

const namespacePatchBody = z
  .object({ sku: skuSchema.optional(), tags: tagsSchema.optional() })
  .strict()
  .describe("Parameters supplied to patch a Namespace Resource");

const propertiesSchema = z
  .record(z.unknown())
  .superRefine((value: Record<string, unknown>, ctx: z.RefinementCtx) => {
    const issue = jsonBudgetIssue(value, { maxNodes: MAX_INPUT_NODES });
    if (issue !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  });

const namespaceCreateBody = z
  .object({
    location: z.string().min(1).max(MAX_SEGMENT_CHARS).describe("Resource location"),
    properties: propertiesSchema.optional().describe("Namespace properties"),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to create a Namespace Resource");

const authorizationRuleBody = z
  .object({
    properties: z
      .object({
        rights: z.array(z.enum(["Manage", "Send", "Listen"])).max(3).optional(),
      })
      .strict(),
  })
  .strict()
  .describe("The shared access authorization rule");

const policyKeyBody = z
  .object({
    policyKey: z
      .string()
      .min(1)
      .max(MAX_SEGMENT_CHARS)
      .optional()
      .describe("Primary Key or Secondary Key"),
  })
  .strict()
  .describe("Name of the key that has to be regenerated");

const hubCreateBody = z
  .object({
    location: z.string().min(1).max(MAX_SEGMENT_CHARS).optional(),
    properties: propertiesSchema.describe("NotificationHub properties"),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to create or update a NotificationHub");

const hubPatchBody = z
  .object({
    location: z.string().min(1).max(MAX_SEGMENT_CHARS).optional(),
    properties: propertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to patch a NotificationHub");

const debugSendBody = z
  .record(z.unknown())
  .superRefine((value: Record<string, unknown>, ctx: z.RefinementCtx) => {
    const issue = jsonBudgetIssue(value, { maxNodes: MAX_INPUT_NODES });
    if (issue !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  })
  .describe("Debug send payload forwarded to the NotificationHub");

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, MAX_ERROR_TEXT);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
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

interface ToolSpec<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly call: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(
  client: OrchidClient,
  spec: ToolSpec<Schema>
): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, (parsed) => spec.call(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "operations_list",
      description: "Lists all of the available NotificationHubs REST API operations.",
      method: "GET",
      path: "/providers/Microsoft.NotificationHubs/operations",
      operationId: "Operations_List",
      schema: z.object({}).strict(),
      call: async () => client.operationsList(),
    }),
    defineTool(client, {
      name: "namespaces_check_availability",
      description:
        "Checks the availability of the given service namespace across all Azure subscriptions.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability",
      operationId: "Namespaces_CheckAvailability",
      schema: z.object({ ...subscriptionParams, body: checkAvailabilityBody }).strict(),
      call: async (c, input) =>
        c.namespacesCheckAvailability(input.body as CheckAvailabilityParameters, input),
    }),
    defineTool(client, {
      name: "namespaces_list_all",
      description: "Lists all the available namespaces within the subscription.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces",
      operationId: "Namespaces_ListAll",
      schema: z.object({ ...subscriptionParams }).strict(),
      call: async (c, input) => c.namespacesListAll(input),
    }),
    defineTool(client, {
      name: "namespaces_list",
      description: "Lists the available namespaces within a resource group.",
      method: "GET",
      path: NS_BASE,
      operationId: "Namespaces_List",
      schema: z.object({ ...resourceGroupParams }).strict(),
      call: async (c, input) => c.namespacesList(input),
    }),
    defineTool(client, {
      name: "namespaces_delete",
      description: "Deletes an existing namespace and all associated notification hubs.",
      method: "DELETE",
      path: NS_ONE,
      operationId: "Namespaces_Delete",
      schema: z.object({ ...namespaceParams }).strict(),
      call: async (c, input) => c.namespacesDelete(input),
    }),
    defineTool(client, {
      name: "namespaces_get",
      description: "Returns the description for the specified namespace.",
      method: "GET",
      path: NS_ONE,
      operationId: "Namespaces_Get",
      schema: z.object({ ...namespaceParams }).strict(),
      call: async (c, input) => c.namespacesGet(input),
    }),
    defineTool(client, {
      name: "namespaces_patch",
      description: "Patches the existing namespace.",
      method: "PATCH",
      path: NS_ONE,
      operationId: "Namespaces_Patch",
      schema: z.object({ ...namespaceParams, body: namespacePatchBody }).strict(),
      call: async (c, input) => c.namespacesPatch(input.body as NamespacePatchParameters, input),
    }),
    defineTool(client, {
      name: "namespaces_create_or_update",
      description: "Creates or updates a service namespace (idempotent).",
      method: "PUT",
      path: NS_ONE,
      operationId: "Namespaces_CreateOrUpdate",
      schema: z.object({ ...namespaceParams, body: namespaceCreateBody }).strict(),
      call: async (c, input) =>
        c.namespacesCreateOrUpdate(input.body as NamespaceCreateOrUpdateParameters, input),
    }),
    defineTool(client, {
      name: "namespaces_list_authorization_rules",
      description: "Gets the authorization rules for a namespace.",
      method: "GET",
      path: `${NS_ONE}/AuthorizationRules`,
      operationId: "Namespaces_ListAuthorizationRules",
      schema: z.object({ ...namespaceParams }).strict(),
      call: async (c, input) => c.namespacesListAuthorizationRules(input),
    }),
    defineTool(client, {
      name: "namespaces_delete_authorization_rule",
      description: "Deletes a namespace authorization rule.",
      method: "DELETE",
      path: NS_RULE,
      operationId: "Namespaces_DeleteAuthorizationRule",
      schema: z.object({ ...namespaceRuleParams }).strict(),
      call: async (c, input) => c.namespacesDeleteAuthorizationRule(input),
    }),
    defineTool(client, {
      name: "namespaces_get_authorization_rule",
      description: "Gets an authorization rule for a namespace by name.",
      method: "GET",
      path: NS_RULE,
      operationId: "Namespaces_GetAuthorizationRule",
      schema: z.object({ ...namespaceRuleParams }).strict(),
      call: async (c, input) => c.namespacesGetAuthorizationRule(input),
    }),
    defineTool(client, {
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates an authorization rule for a namespace.",
      method: "PUT",
      path: NS_RULE,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      schema: z.object({ ...namespaceRuleParams, body: authorizationRuleBody }).strict(),
      call: async (c, input) =>
        c.namespacesCreateOrUpdateAuthorizationRule(
          input.body as SharedAccessAuthorizationRuleCreateOrUpdateParameters,
          input
        ),
    }),
    defineTool(client, {
      name: "namespaces_list_keys",
      description: "Gets the primary and secondary connection strings to the namespace.",
      method: "POST",
      path: `${NS_RULE}/listKeys`,
      operationId: "Namespaces_ListKeys",
      schema: z.object({ ...namespaceRuleParams }).strict(),
      call: async (c, input) => c.namespacesListKeys(input),
    }),
    defineTool(client, {
      name: "namespaces_regenerate_keys",
      description: "Regenerates the primary/secondary keys of the namespace authorization rule.",
      method: "POST",
      path: `${NS_RULE}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      schema: z.object({ ...namespaceRuleParams, body: policyKeyBody }).strict(),
      call: async (c, input) => c.namespacesRegenerateKeys(input.body as PolicykeyResource, input),
    }),
    defineTool(client, {
      name: "notification_hubs_check_availability",
      description: "Checks the availability of the given notification hub in a namespace.",
      method: "POST",
      path: `${NS_ONE}/checkNotificationHubAvailability`,
      operationId: "NotificationHubs_CheckNotificationHubAvailability",
      schema: z.object({ ...namespaceParams, body: checkAvailabilityBody }).strict(),
      call: async (c, input) =>
        c.notificationHubsCheckNotificationHubAvailability(
          input.body as CheckAvailabilityParameters,
          input
        ),
    }),
    defineTool(client, {
      name: "notification_hubs_list",
      description: "Lists the notification hubs associated with a namespace.",
      method: "GET",
      path: HUB_BASE,
      operationId: "NotificationHubs_List",
      schema: z.object({ ...namespaceParams }).strict(),
      call: async (c, input) => c.notificationHubsList(input),
    }),
    defineTool(client, {
      name: "notification_hubs_delete",
      description: "Deletes a notification hub associated with a namespace.",
      method: "DELETE",
      path: HUB_ONE,
      operationId: "NotificationHubs_Delete",
      schema: z.object({ ...hubParams }).strict(),
      call: async (c, input) => c.notificationHubsDelete(input),
    }),
    defineTool(client, {
      name: "notification_hubs_get",
      description: "Gets the notification hub associated with a namespace.",
      method: "GET",
      path: HUB_ONE,
      operationId: "NotificationHubs_Get",
      schema: z.object({ ...hubParams }).strict(),
      call: async (c, input) => c.notificationHubsGet(input),
    }),
    defineTool(client, {
      name: "notification_hubs_patch",
      description: "Patches a notification hub in a namespace.",
      method: "PATCH",
      path: HUB_ONE,
      operationId: "NotificationHubs_Patch",
      schema: z.object({ ...hubParams, body: hubPatchBody.optional() }).strict(),
      call: async (c, input) =>
        c.notificationHubsPatch((input.body ?? {}) as NotificationHubPatchParameters, input),
    }),
    defineTool(client, {
      name: "notification_hubs_create_or_update",
      description: "Creates or updates a notification hub in a namespace.",
      method: "PUT",
      path: HUB_ONE,
      operationId: "NotificationHubs_CreateOrUpdate",
      schema: z.object({ ...hubParams, body: hubCreateBody }).strict(),
      call: async (c, input) =>
        c.notificationHubsCreateOrUpdate(
          input.body as NotificationHubCreateOrUpdateParameters,
          input
        ),
    }),
    defineTool(client, {
      name: "notification_hubs_list_authorization_rules",
      description: "Gets the authorization rules for a notification hub.",
      method: "GET",
      path: `${HUB_ONE}/AuthorizationRules`,
      operationId: "NotificationHubs_ListAuthorizationRules",
      schema: z.object({ ...hubParams }).strict(),
      call: async (c, input) => c.notificationHubsListAuthorizationRules(input),
    }),
    defineTool(client, {
      name: "notification_hubs_delete_authorization_rule",
      description: "Deletes a notification hub authorization rule.",
      method: "DELETE",
      path: HUB_RULE,
      operationId: "NotificationHubs_DeleteAuthorizationRule",
      schema: z.object({ ...hubRuleParams }).strict(),
      call: async (c, input) => c.notificationHubsDeleteAuthorizationRule(input),
    }),
    defineTool(client, {
      name: "notification_hubs_get_authorization_rule",
      description: "Gets an authorization rule for a notification hub by name.",
      method: "GET",
      path: HUB_RULE,
      operationId: "NotificationHubs_GetAuthorizationRule",
      schema: z.object({ ...hubRuleParams }).strict(),
      call: async (c, input) => c.notificationHubsGetAuthorizationRule(input),
    }),
    defineTool(client, {
      name: "notification_hubs_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a notification hub.",
      method: "PUT",
      path: HUB_RULE,
      operationId: "NotificationHubs_CreateOrUpdateAuthorizationRule",
      schema: z.object({ ...hubRuleParams, body: authorizationRuleBody }).strict(),
      call: async (c, input) =>
        c.notificationHubsCreateOrUpdateAuthorizationRule(
          input.body as SharedAccessAuthorizationRuleCreateOrUpdateParameters,
          input
        ),
    }),
    defineTool(client, {
      name: "notification_hubs_list_keys",
      description: "Gets the primary and secondary connection strings to the notification hub.",
      method: "POST",
      path: `${HUB_RULE}/listKeys`,
      operationId: "NotificationHubs_ListKeys",
      schema: z.object({ ...hubRuleParams }).strict(),
      call: async (c, input) => c.notificationHubsListKeys(input),
    }),
    defineTool(client, {
      name: "notification_hubs_regenerate_keys",
      description:
        "Regenerates the primary/secondary keys of the notification hub authorization rule.",
      method: "POST",
      path: `${HUB_RULE}/regenerateKeys`,
      operationId: "NotificationHubs_RegenerateKeys",
      schema: z.object({ ...hubRuleParams, body: policyKeyBody }).strict(),
      call: async (c, input) =>
        c.notificationHubsRegenerateKeys(input.body as PolicykeyResource, input),
    }),
    defineTool(client, {
      name: "notification_hubs_debug_send",
      description: "Sends a test push notification through the notification hub.",
      method: "POST",
      path: `${HUB_ONE}/debugsend`,
      operationId: "NotificationHubs_DebugSend",
      schema: z.object({ ...hubParams, body: debugSendBody.optional() }).strict(),
      call: async (c, input) =>
        c.notificationHubsDebugSend((input.body ?? {}) as DebugSendParameters, input),
    }),
    defineTool(client, {
      name: "notification_hubs_get_pns_credentials",
      description: "Lists the PNS credentials associated with a notification hub.",
      method: "POST",
      path: `${HUB_ONE}/pnsCredentials`,
      operationId: "NotificationHubs_GetPnsCredentials",
      schema: z.object({ ...hubParams }).strict(),
      call: async (c, input) => c.notificationHubsGetPnsCredentials(input),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
