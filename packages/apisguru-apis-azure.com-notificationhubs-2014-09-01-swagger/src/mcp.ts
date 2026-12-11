import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AccessRights,
  type CheckAvailabilityParameters,
  type ClientOptions,
  type JsonObject,
  type NamespaceCreateOrUpdateParameters,
  type NamespaceProperties,
  type NotificationHubCreateOrUpdateParameters,
  type NotificationHubProperties,
  type SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  type SharedAccessAuthorizationRuleProperties,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Azure NotificationHubs RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-notificationhubs-2014-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_NAME = 512;
const MAX_TEXT = 4_096;
const MAX_TAGS = 64;
const MAX_RULES = 32;
const MAX_INPUT_DEPTH = 16;
const MAX_INPUT_NODES = 4_096;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

const NS_COLLECTION =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}";
const HUB_COLLECTION = `${NS_COLLECTION}/notificationHubs/{notificationHubName}`;

/**
 * Reject oversized, deeply nested, or prototype-polluting MCP inputs before
 * any schema work happens, so hostile payloads cannot drive ReDoS or stack
 * exhaustion in the Zod validators.
 */
function assertSafeInput(value: unknown): void {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_INPUT_NODES || current.depth > MAX_INPUT_DEPTH) {
      throw new Error("Input exceeds maximum size or nesting depth");
    }
    const node = current.node;
    if (typeof node === "string" && node.length > MAX_TEXT) {
      throw new Error("Input string exceeds maximum length");
    }
    if (Array.isArray(node)) {
      for (const child of node) {
        stack.push({ node: child, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          throw new Error("Input contains a forbidden object key");
        }
        stack.push({ node: child, depth: current.depth + 1 });
      }
    }
  }
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Client API version query parameter, e.g. 2014-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).max(MAX_NAME).describe("The name of the resource group");

const namespaceNameSchema = z.string().min(1).max(MAX_NAME).describe("The namespace name");

const notificationHubNameSchema = z.string().min(1).max(MAX_NAME).describe("The notification hub name");

const authorizationRuleNameSchema = z
  .string()
  .min(1)
  .max(MAX_NAME)
  .describe("The authorization rule name");

const operationStatusLinkSchema = z
  .string()
  .min(1)
  .max(2_048)
  .describe("Location value returned by the begin operation");

const tagsSchema = z
  .record(z.string().max(MAX_NAME), z.string().max(MAX_TEXT))
  .refine((tags) => Object.keys(tags).length <= MAX_TAGS, "Too many tags")
  .optional()
  .describe("Resource tags as a string map");

const checkAvailabilityParametersSchema = z
  .object({
    name: z.string().min(1).max(MAX_NAME).describe("The namespace or notification hub name to check"),
    location: z.string().max(MAX_NAME).optional().describe("The datacenter location"),
    isAvailiable: z.boolean().optional().describe("True when the name is available"),
    tags: tagsSchema,
  })
  .strict()
  .describe("Parameters supplied to the check availability operations");

const namespacePropertiesSchema = z
  .object({
    name: z.string().max(MAX_NAME).optional(),
    region: z.string().max(MAX_NAME).optional().describe("Targeted region for the namespace"),
    status: z.string().max(MAX_NAME).optional(),
    createdAt: z.string().max(MAX_NAME).optional(),
    critical: z.boolean().optional(),
    enabled: z.boolean().optional(),
    namespaceType: z.enum(["Messaging", "NotificationHub"]).optional(),
    provisioningState: z.string().max(MAX_NAME).optional(),
    scaleUnit: z.string().max(MAX_NAME).optional(),
    serviceBusEndpoint: z.string().max(MAX_TEXT).optional(),
    subscriptionId: z.string().max(MAX_NAME).optional(),
  })
  .strict()
  .describe("Namespace properties");

const namespaceCreateOrUpdateSchema = z
  .object({
    location: z.string().min(1).max(MAX_NAME).describe("Namespace data center location"),
    properties: namespacePropertiesSchema,
    tags: tagsSchema,
  })
  .strict()
  .describe("Parameters supplied to the create or update namespace operation");

const accessRightsSchema = z.enum(["Manage", "Send", "Listen"]);

const rulePropertiesSchema = z
  .object({
    claimType: z.string().max(MAX_NAME).optional(),
    claimValue: z.string().max(MAX_TEXT).optional(),
    createdTime: z.string().max(MAX_NAME).optional(),
    keyName: z.string().max(MAX_NAME).optional(),
    modifiedTime: z.string().max(MAX_NAME).optional(),
    primaryKey: z.string().max(MAX_TEXT).optional(),
    secondaryKey: z.string().max(MAX_TEXT).optional(),
    revision: z.number().int().optional(),
    rights: z.array(accessRightsSchema).max(3).optional(),
  })
  .strict()
  .describe("Shared access authorization rule properties");

const ruleCreateOrUpdateSchema = z
  .object({
    properties: rulePropertiesSchema,
    location: z.string().max(MAX_NAME).optional(),
    name: z.string().max(MAX_NAME).optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update authorization rule operations");

const credentialSchema = z
  .object({
    properties: z
      .record(z.string().max(64), z.string().max(MAX_TEXT))
      .refine((entries) => Object.keys(entries).length <= MAX_TAGS, "Too many credential entries")
      .optional(),
  })
  .strict()
  .describe("Notification hub credential payload");

const notificationHubPropertiesSchema = z
  .object({
    name: z.string().max(MAX_NAME).optional(),
    registrationTtl: z.string().max(MAX_NAME).optional(),
    authorizationRules: z.array(rulePropertiesSchema).max(MAX_RULES).optional(),
    apnsCredential: credentialSchema.optional(),
    wnsCredential: credentialSchema.optional(),
    gcmCredential: credentialSchema.optional(),
    mpnsCredential: credentialSchema.optional(),
    admCredential: credentialSchema.optional(),
    baiduCredential: credentialSchema.optional(),
  })
  .strict()
  .describe("Notification hub properties");

const notificationHubCreateOrUpdateSchema = z
  .object({
    location: z.string().min(1).max(MAX_NAME).describe("Notification hub data center location"),
    properties: notificationHubPropertiesSchema,
    tags: tagsSchema,
  })
  .strict()
  .describe("Parameters supplied to the create or update notification hub operation");

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
  try {
    assertSafeInput(input);
  } catch (error) {
    return errorResult(error);
  }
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

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const namespaceParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceNameParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    notificationHubName: notificationHubNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const hubRuleParamsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    notificationHubName: notificationHubNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceCheckAvailabilitySchema = subscriptionSchema
  .extend({ body: checkAvailabilityParametersSchema })
  .strict();

const namespaceCreateSchema = namespaceNameParamsSchema
  .extend({ body: namespaceCreateOrUpdateSchema })
  .strict();

const hubCheckAvailabilitySchema = namespaceNameParamsSchema
  .extend({ body: checkAvailabilityParametersSchema })
  .strict();

const hubCreateSchema = hubParamsSchema.extend({ body: notificationHubCreateOrUpdateSchema }).strict();

const namespaceRuleCreateSchema = namespaceRuleParamsSchema
  .extend({ body: ruleCreateOrUpdateSchema })
  .strict();

const hubRuleCreateSchema = hubRuleParamsSchema.extend({ body: ruleCreateOrUpdateSchema }).strict();

const operationStatusSchema = z
  .object({ operationStatusLink: operationStatusLinkSchema })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "namespaces_check_availability",
      description:
        "Checks the availability of the given service namespace across all Azure subscriptions from POST " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability",
      operationId: "Namespaces_CheckAvailability",
      inputSchema: namespaceCheckAvailabilitySchema,
      handler: (input) =>
        run(namespaceCheckAvailabilitySchema, input, async (parsed) =>
          client.namespacesCheckAvailability({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
            body: parsed.body as CheckAvailabilityParameters,
          })
        ),
    },
    {
      name: "namespaces_list_all",
      description:
        "Lists all the available namespaces within the subscription irrespective of resource groups from GET " +
        "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces",
      operationId: "Namespaces_ListAll",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed) =>
          client.namespacesListAll({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_list",
      description:
        "Lists the available namespaces within a resource group from GET " +
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces",
      operationId: "Namespaces_List",
      inputSchema: namespaceParamsSchema,
      handler: (input) =>
        run(namespaceParamsSchema, input, async (parsed) =>
          client.namespacesList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_get",
      description: `Returns the description for the specified namespace from GET ${NS_COLLECTION}.`,
      method: "GET",
      path: NS_COLLECTION,
      operationId: "Namespaces_Get",
      inputSchema: namespaceNameParamsSchema,
      handler: (input) =>
        run(namespaceNameParamsSchema, input, async (parsed) =>
          client.namespacesGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_create_or_update",
      description: `Creates or updates a service namespace from PUT ${NS_COLLECTION}.`,
      method: "PUT",
      path: NS_COLLECTION,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceCreateSchema,
      handler: (input) =>
        run(namespaceCreateSchema, input, async (parsed) =>
          client.namespacesCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as NamespaceCreateOrUpdateParameters,
          })
        ),
    },
    {
      name: "namespaces_delete",
      description: `Deletes an existing namespace and all its notification hubs from DELETE ${NS_COLLECTION}.`,
      method: "DELETE",
      path: NS_COLLECTION,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceNameParamsSchema,
      handler: (input) =>
        run(namespaceNameParamsSchema, input, async (parsed) =>
          client.namespacesDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: `Gets the authorization rules for a namespace from POST ${NS_COLLECTION}/AuthorizationRules.`,
      method: "POST",
      path: `${NS_COLLECTION}/AuthorizationRules`,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceNameParamsSchema,
      handler: (input) =>
        run(namespaceNameParamsSchema, input, async (parsed) =>
          client.namespacesListAuthorizationRules({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: `Gets an authorization rule for a namespace by name from POST ${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}.`,
      method: "POST",
      path: `${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleParamsSchema,
      handler: (input) =>
        run(namespaceRuleParamsSchema, input, async (parsed) =>
          client.namespacesGetAuthorizationRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: `Creates an authorization rule for a namespace from PUT ${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}.`,
      method: "PUT",
      path: `${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: namespaceRuleCreateSchema,
      handler: (input) =>
        run(namespaceRuleCreateSchema, input, async (parsed) =>
          client.namespacesCreateOrUpdateAuthorizationRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as SharedAccessAuthorizationRuleCreateOrUpdateParameters,
          })
        ),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: `Deletes a namespace authorization rule from DELETE ${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}.`,
      method: "DELETE",
      path: `${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleParamsSchema,
      handler: (input) =>
        run(namespaceRuleParamsSchema, input, async (parsed) =>
          client.namespacesDeleteAuthorizationRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_list_keys",
      description: `Gets the primary and secondary connection strings to the namespace from POST ${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}/listKeys.`,
      method: "POST",
      path: `${NS_COLLECTION}/AuthorizationRules/{authorizationRuleName}/listKeys`,
      operationId: "Namespaces_ListKeys",
      inputSchema: namespaceRuleParamsSchema,
      handler: (input) =>
        run(namespaceRuleParamsSchema, input, async (parsed) =>
          client.namespacesListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_check_availability",
      description: `Checks the availability of the given notification hub in a namespace from POST ${NS_COLLECTION}/checkNotificationHubAvailability.`,
      method: "POST",
      path: `${NS_COLLECTION}/checkNotificationHubAvailability`,
      operationId: "NotificationHubs_CheckAvailability",
      inputSchema: hubCheckAvailabilitySchema,
      handler: (input) =>
        run(hubCheckAvailabilitySchema, input, async (parsed) =>
          client.notificationHubsCheckAvailability({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as CheckAvailabilityParameters,
          })
        ),
    },
    {
      name: "notification_hubs_list",
      description: `Lists the notification hubs associated with a namespace from GET ${NS_COLLECTION}/notificationHubs.`,
      method: "GET",
      path: `${NS_COLLECTION}/notificationHubs`,
      operationId: "NotificationHubs_List",
      inputSchema: namespaceNameParamsSchema,
      handler: (input) =>
        run(namespaceNameParamsSchema, input, async (parsed) =>
          client.notificationHubsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_get",
      description: `Returns the notification hub description from GET ${HUB_COLLECTION}.`,
      method: "GET",
      path: HUB_COLLECTION,
      operationId: "NotificationHubs_Get",
      inputSchema: hubParamsSchema,
      handler: (input) =>
        run(hubParamsSchema, input, async (parsed) =>
          client.notificationHubsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_create_or_update",
      description: `Creates or updates a notification hub in a namespace from PUT ${HUB_COLLECTION}.`,
      method: "PUT",
      path: HUB_COLLECTION,
      operationId: "NotificationHubs_CreateOrUpdate",
      inputSchema: hubCreateSchema,
      handler: (input) =>
        run(hubCreateSchema, input, async (parsed) =>
          client.notificationHubsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as NotificationHubCreateOrUpdateParameters,
          })
        ),
    },
    {
      name: "notification_hubs_delete",
      description: `Deletes a notification hub associated with a namespace from DELETE ${HUB_COLLECTION}.`,
      method: "DELETE",
      path: HUB_COLLECTION,
      operationId: "NotificationHubs_Delete",
      inputSchema: hubParamsSchema,
      handler: (input) =>
        run(hubParamsSchema, input, async (parsed) =>
          client.notificationHubsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_list_authorization_rules",
      description: `Gets the authorization rules for a notification hub from POST ${HUB_COLLECTION}/AuthorizationRules.`,
      method: "POST",
      path: `${HUB_COLLECTION}/AuthorizationRules`,
      operationId: "NotificationHubs_ListAuthorizationRules",
      inputSchema: hubParamsSchema,
      handler: (input) =>
        run(hubParamsSchema, input, async (parsed) =>
          client.notificationHubsListAuthorizationRules({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_get_authorization_rule",
      description: `Gets an authorization rule for a notification hub by name from POST ${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}.`,
      method: "POST",
      path: `${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "NotificationHubs_GetAuthorizationRule",
      inputSchema: hubRuleParamsSchema,
      handler: (input) =>
        run(hubRuleParamsSchema, input, async (parsed) =>
          client.notificationHubsGetAuthorizationRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_create_or_update_authorization_rule",
      description: `Creates an authorization rule for a notification hub from PUT ${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}.`,
      method: "PUT",
      path: `${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "NotificationHubs_CreateOrUpdateAuthorizationRule",
      inputSchema: hubRuleCreateSchema,
      handler: (input) =>
        run(hubRuleCreateSchema, input, async (parsed) =>
          client.notificationHubsCreateOrUpdateAuthorizationRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
            body: parsed.body as SharedAccessAuthorizationRuleCreateOrUpdateParameters,
          })
        ),
    },
    {
      name: "notification_hubs_delete_authorization_rule",
      description: `Deletes a notification hub authorization rule from DELETE ${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}.`,
      method: "DELETE",
      path: `${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}`,
      operationId: "NotificationHubs_DeleteAuthorizationRule",
      inputSchema: hubRuleParamsSchema,
      handler: (input) =>
        run(hubRuleParamsSchema, input, async (parsed) =>
          client.notificationHubsDeleteAuthorizationRule({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_list_keys",
      description: `Gets the primary and secondary connection strings to the notification hub from POST ${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}/listKeys.`,
      method: "POST",
      path: `${HUB_COLLECTION}/AuthorizationRules/{authorizationRuleName}/listKeys`,
      operationId: "NotificationHubs_ListKeys",
      inputSchema: hubRuleParamsSchema,
      handler: (input) =>
        run(hubRuleParamsSchema, input, async (parsed) =>
          client.notificationHubsListKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            authorizationRuleName: parsed.authorizationRuleName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "notification_hubs_get_pns_credentials",
      description: `Lists the PNS credentials associated with a notification hub from POST ${HUB_COLLECTION}/pnsCredentials.`,
      method: "POST",
      path: `${HUB_COLLECTION}/pnsCredentials`,
      operationId: "NotificationHubs_GetPnsCredentials",
      inputSchema: hubParamsSchema,
      handler: (input) =>
        run(hubParamsSchema, input, async (parsed) =>
          client.notificationHubsGetPnsCredentials({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            namespaceName: parsed.namespaceName,
            notificationHubName: parsed.notificationHubName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "namespaces_get_long_running_operation_status",
      description:
        "Returns the status of the specified asynchronous operation from GET /{operationStatusLink}.",
      method: "GET",
      path: "/{operationStatusLink}",
      operationId: "Namespaces_GetLongRunningOperationStatus",
      inputSchema: operationStatusSchema,
      handler: (input) =>
        run(operationStatusSchema, input, async (parsed) =>
          client.namespacesGetLongRunningOperationStatus({
            operationStatusLink: parsed.operationStatusLink,
          })
        ),
    },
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

export type {
  AccessRights,
  ClientOptions,
  JsonObject,
  NamespaceProperties,
  NotificationHubProperties,
  SharedAccessAuthorizationRuleProperties,
};

export { OrchidClient, ApiError };
