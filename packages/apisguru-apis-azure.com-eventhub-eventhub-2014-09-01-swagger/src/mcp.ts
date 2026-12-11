import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailabilityParameter,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type ConsumerGroupCreateOrUpdateParameters,
  type ConsumerGroupListResult,
  type ConsumerGroupResource,
  type EventHubCreateOrUpdateParameters,
  type EventHubListResult,
  type EventHubResource,
  type NamespaceCreateOrUpdateParameters,
  type NamespaceListResult,
  type NamespaceResource,
  type NamespaceUpdateParameter,
  type OperationListResult,
  type SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  type SharedAccessAuthorizationRuleListResult,
  type SharedAccessAuthorizationRulePostResource,
  type SharedAccessAuthorizationRuleResource,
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

/** Semantic MCP server exposing every operation of the Azure Event Hub management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.EventHub/operations";
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.EventHub";
const NS_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces/{namespaceName}";
const NS_RULE_BASE = `${NS_BASE}/AuthorizationRules/{authorizationRuleName}`;
const HUB_BASE = `${NS_BASE}/eventhubs/{eventHubName}`;
const HUB_RULE_BASE = `${HUB_BASE}/authorizationRules/{authorizationRuleName}`;
const GROUP_BASE = `${HUB_BASE}/consumergroups/{consumerGroupName}`;

const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const SAFE_SEGMENT_PATTERN = /^(?!.*\.\.)(?!\.$)[0-9A-Za-z._:-]+$/;
const MAX_INPUT_DEPTH = 24;
const MAX_INPUT_NODES = 2_000;
const MAX_INPUT_CHARS = 262_144;

function isUnsafeKey(key: string): boolean {
  return UNSAFE_KEYS.has(key);
}

function isSafeQueryValue(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x20 || code === 0x7f) {
      return false;
    }
  }
  return true;
}

function pathSegment(schema: z.ZodString, label: string): z.ZodString {
  return schema.regex(SAFE_SEGMENT_PATTERN, {
    message: `${label} must be a single path segment without traversal sequences`,
  });
}

function inspectInput(input: unknown): string | null {
  const stack: { value: unknown; depth: number }[] = [{ value: input, depth: 0 }];
  let nodes = 0;
  let chars = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) {
      break;
    }
    const { value, depth } = entry;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      return "Input rejected: too many values";
    }
    if (depth > MAX_INPUT_DEPTH) {
      return "Input rejected: nesting too deep";
    }
    if (typeof value === "string") {
      chars += value.length;
      if (chars > MAX_INPUT_CHARS) {
        return "Input rejected: payload too large";
      }
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      for (const key of Object.keys(value)) {
        if (isUnsafeKey(key)) {
          return `Input rejected: unsafe key ${key}`;
        }
        chars += key.length;
        stack.push({ value: (value as Record<string, unknown>)[key], depth: depth + 1 });
      }
    }
  }
  if (chars > MAX_INPUT_CHARS) {
    return "Input rejected: payload too large";
  }
  return null;
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .refine(isSafeQueryValue, { message: "apiVersion must not contain control characters" })
  .optional()
  .describe("Client API version override (defaults to 2014-09-01)");

const subscriptionIdSchema = pathSegment(
  z
    .string()
    .min(1)
    .max(256),
  "subscriptionId"
).describe("Subscription credentials which uniquely identify a Microsoft Azure subscription");

const resourceGroupNameSchema = pathSegment(z.string().min(1).max(90), "resourceGroupName").describe(
  "Name of the resource group within the azure subscription"
);

const namespaceNameSchema = pathSegment(z.string().min(6).max(50), "namespaceName").describe(
  "The Namespace name"
);

const authorizationRuleNameSchema = pathSegment(
  z.string().min(1).max(50),
  "authorizationRuleName"
).describe("The authorization rule name");

const eventHubNameSchema = pathSegment(z.string().min(1).max(50), "eventHubName").describe(
  "The Event Hub name"
);

const consumerGroupNameSchema = pathSegment(
  z.string().min(1).max(50),
  "consumerGroupName"
).describe("The consumer group name");

const nameToCheckSchema = pathSegment(z.string().min(1).max(50), "name").describe(
  "Name to check the namespace name availability"
);

const rightsSchema = z
  .array(z.enum(["Manage", "Send", "Listen"]))
  .min(1)
  .max(3)
  .describe("The rights associated with the rule");

const tagsSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).every((key) => !isUnsafeKey(key) && key.length <= 128), {
    message: "Tag keys must be safe identifiers",
  })
  .describe("Resource tags");

const skuSchema = z
  .object({
    capacity: z.number().int().min(0).max(20).optional().describe("The Event Hubs throughput units"),
    name: z.enum(["Basic", "Standard"]).optional().describe("Name of this SKU"),
    tier: z.enum(["Basic", "Standard", "Premium"]).describe("The billing tier of this particular SKU"),
  })
  .strict();

const namespacePropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("The time the Namespace was created"),
    enabled: z.boolean().optional().describe("Specifies whether this instance is enabled"),
    metricId: z.string().max(256).optional().describe("Identifier for Azure Insights metrics"),
    provisioningState: z.string().max(64).optional().describe("Provisioning state of the Namespace"),
    serviceBusEndpoint: z
      .string()
      .max(256)
      .optional()
      .describe("Endpoint used to perform Service Bus operations"),
    status: z
      .enum([
        "Unknown",
        "Creating",
        "Created",
        "Activating",
        "Enabling",
        "Active",
        "Disabling",
        "Disabled",
        "SoftDeleting",
        "SoftDeleted",
        "Removing",
        "Removed",
        "Failed",
      ])
      .optional()
      .describe("State of the Namespace"),
    updatedAt: z.string().max(64).optional().describe("The time the Namespace was updated"),
  })
  .strict();

const namespaceCreateSchema = z
  .object({
    location: z.string().min(1).max(64).describe("Namespace location"),
    properties: namespacePropertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const namespaceUpdateSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: tagsSchema.optional().describe("Resource tags"),
  })
  .strict();

const rulePropertiesSchema = z.object({ rights: rightsSchema }).strict();

const ruleCreateSchema = z
  .object({
    location: z.string().max(64).optional().describe("Data center location"),
    name: z.string().max(50).optional().describe("Name of the AuthorizationRule"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict();

const eventHubPropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("Exact time the Event Hub was created"),
    messageRetentionInDays: z
      .number()
      .int()
      .min(1)
      .max(7)
      .optional()
      .describe("Number of days to retain the events"),
    partitionCount: z
      .number()
      .int()
      .min(1)
      .max(32)
      .optional()
      .describe("Number of partitions created for the Event Hub"),
    partitionIds: z
      .array(z.string().max(32))
      .max(32)
      .optional()
      .describe("Current number of shards on the Event Hub"),
    status: z
      .enum([
        "Active",
        "Disabled",
        "Restoring",
        "SendDisabled",
        "ReceiveDisabled",
        "Creating",
        "Deleting",
        "Renaming",
        "Unknown",
      ])
      .optional()
      .describe("Enumerates the possible values for the status of the Event Hub"),
    updatedAt: z.string().max(64).optional().describe("The exact time the message was updated"),
  })
  .strict();

const eventHubCreateSchema = z
  .object({
    location: z.string().min(1).max(64).describe("Location of the resource"),
    name: z.string().max(50).optional().describe("Name of the Event Hub"),
    properties: eventHubPropertiesSchema.optional(),
    type: z.string().max(128).optional().describe("ARM type of the Namespace"),
  })
  .strict();

const consumerGroupPropertiesSchema = z
  .object({
    createdAt: z.string().max(64).optional().describe("Exact time the message was created"),
    eventHubPath: z.string().max(512).optional().describe("The path of the Event Hub"),
    updatedAt: z.string().max(64).optional().describe("The exact time the message was updated"),
    userMetadata: z.string().max(1024).optional().describe("The user metadata"),
  })
  .strict();

const consumerGroupCreateSchema = z
  .object({
    location: z.string().min(1).max(64).describe("Location of the resource"),
    name: z.string().max(50).optional().describe("Name of the consumer group"),
    properties: consumerGroupPropertiesSchema.optional(),
    type: z.string().max(128).optional().describe("ARM type of the Namespace"),
  })
  .strict();

const operationsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const nameCheckSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: nameToCheckSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupOnlySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventHubSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    eventHubName: eventHubNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventHubRuleSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    eventHubName: eventHubNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const consumerGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    eventHubName: eventHubNameSchema,
    consumerGroupName: consumerGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceCreateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    parameters: namespaceCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceUpdateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    parameters: namespaceUpdateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleCreateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: ruleCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventHubCreateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    eventHubName: eventHubNameSchema,
    parameters: eventHubCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const eventHubRuleCreateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    eventHubName: eventHubNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    parameters: ruleCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const consumerGroupCreateInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    eventHubName: eventHubNameSchema,
    consumerGroupName: consumerGroupNameSchema,
    parameters: consumerGroupCreateSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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
  const guardMessage = inspectInput(input);
  if (guardMessage !== null) {
    return errorResult(new Error(guardMessage));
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available Event Hub REST API operations.",
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsSchema,
      handler: (input) =>
        run(operationsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_check_name_availability",
      description: "Check the given Namespace name availability.",
      method: "POST",
      path: `${SUB_BASE}/CheckNameAvailability`,
      operationId: "Namespaces_CheckNameAvailability",
      inputSchema: nameCheckSchema,
      handler: (input) =>
        run(nameCheckSchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: CheckNameAvailabilityParameter = { name: parsed.name };
          return client.checkNameAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_check_namespace_availability",
      description: "Check the given Namespace name availability (legacy endpoint).",
      method: "POST",
      path: `${SUB_BASE}/CheckNamespaceAvailability`,
      operationId: "Namespaces_CheckNameSpaceAvailability",
      inputSchema: nameCheckSchema,
      handler: (input) =>
        run(nameCheckSchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: CheckNameAvailabilityParameter = { name: parsed.name };
          return client.checkNamespaceAvailability(body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_list_by_subscription",
      description: "Lists all the available Namespaces within a subscription, irrespective of resource groups.",
      method: "GET",
      path: `${SUB_BASE}/namespaces`,
      operationId: "Namespaces_ListBySubscription",
      inputSchema: subscriptionOnlySchema,
      handler: (input) =>
        run(subscriptionOnlySchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listNamespacesBySubscription({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_list_by_resource_group",
      description: "Lists the available Namespaces within a resource group.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventHub/namespaces",
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: resourceGroupOnlySchema,
      handler: (input) =>
        run(resourceGroupOnlySchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listNamespacesByResourceGroup(parsed.resourceGroupName, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_get",
      description: "Gets the description of the specified namespace.",
      method: "GET",
      path: NS_BASE,
      operationId: "Namespaces_Get",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<NamespaceResource> =>
          client.getNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_create_or_update",
      description: "Creates or updates a namespace (long running operation).",
      method: "PUT",
      path: NS_BASE,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceCreateInputSchema,
      handler: (input) =>
        run(namespaceCreateInputSchema, input, async (parsed): Promise<NamespaceResource> => {
          const body: NamespaceCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "namespaces_update",
      description: "Creates or updates a namespace resource manifest (idempotent update).",
      method: "PATCH",
      path: NS_BASE,
      operationId: "Namespaces_Update",
      inputSchema: namespaceUpdateInputSchema,
      handler: (input) =>
        run(namespaceUpdateInputSchema, input, async (parsed): Promise<NamespaceResource> => {
          const body: NamespaceUpdateParameter = parsed.parameters;
          return client.updateNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "namespaces_delete",
      description: "Deletes an existing namespace and all associated resources (long running operation).",
      method: "DELETE",
      path: NS_BASE,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespace(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: "Gets a list of authorization rules for a Namespace.",
      method: "GET",
      path: `${NS_BASE}/AuthorizationRules`,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listAuthorizationRules(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_list_post_authorization_rules",
      description: "Gets a list of authorization rules for a Namespace using POST.",
      method: "POST",
      path: `${NS_BASE}/AuthorizationRules`,
      operationId: "Namespaces_ListPostAuthorizationRules",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listPostAuthorizationRules(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: "Gets an AuthorizationRule for a Namespace by rule name.",
      method: "GET",
      path: NS_RULE_BASE,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_post_authorization_rule",
      description: "Gets an AuthorizationRule for a Namespace by rule name using POST.",
      method: "POST",
      path: NS_RULE_BASE,
      operationId: "Namespaces_PostAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRulePostResource> =>
          client.postAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates or updates an AuthorizationRule for a Namespace.",
      method: "PUT",
      path: NS_RULE_BASE,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: namespaceRuleCreateInputSchema,
      handler: (input) =>
        run(namespaceRuleCreateInputSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: "Deletes an AuthorizationRule for a Namespace.",
      method: "DELETE",
      path: NS_RULE_BASE,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleSchema,
      handler: (input) =>
        run(namespaceRuleSchema, input, async (parsed): Promise<null> => {
          await client.deleteAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "event_hubs_list_all",
      description: "Gets all the Event Hubs in a Namespace.",
      method: "GET",
      path: `${NS_BASE}/eventhubs`,
      operationId: "EventHubs_ListAll",
      inputSchema: namespaceSchema,
      handler: (input) =>
        run(namespaceSchema, input, async (parsed): Promise<EventHubListResult> =>
          client.listEventHubs(
            { resourceGroupName: parsed.resourceGroupName, namespaceName: parsed.namespaceName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "event_hubs_get",
      description: "Gets an Event Hub description for the specified Event Hub.",
      method: "GET",
      path: HUB_BASE,
      operationId: "EventHubs_Get",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(eventHubSchema, input, async (parsed): Promise<EventHubResource> =>
          client.getEventHub(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "event_hubs_create_or_update",
      description: "Creates or updates a new Event Hub as a nested resource within a Namespace.",
      method: "PUT",
      path: HUB_BASE,
      operationId: "EventHubs_CreateOrUpdate",
      inputSchema: eventHubCreateInputSchema,
      handler: (input) =>
        run(eventHubCreateInputSchema, input, async (parsed): Promise<EventHubResource> => {
          const body: EventHubCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateEventHub(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "event_hubs_delete",
      description: "Deletes an Event Hub from the specified Namespace and resource group.",
      method: "DELETE",
      path: HUB_BASE,
      operationId: "EventHubs_Delete",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(eventHubSchema, input, async (parsed): Promise<null> => {
          await client.deleteEventHub(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "event_hubs_list_authorization_rules",
      description: "Gets the authorization rules for an Event Hub.",
      method: "GET",
      path: `${HUB_BASE}/authorizationRules`,
      operationId: "EventHubs_ListAuthorizationRules",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(eventHubSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listEventHubAuthorizationRules(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "event_hubs_get_authorization_rule",
      description: "Gets an AuthorizationRule for an Event Hub by rule name.",
      method: "GET",
      path: HUB_RULE_BASE,
      operationId: "EventHubs_GetAuthorizationRule",
      inputSchema: eventHubRuleSchema,
      handler: (input) =>
        run(eventHubRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getEventHubAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "event_hubs_post_authorization_rule",
      description: "Gets an AuthorizationRule for an Event Hub by rule name using POST.",
      method: "POST",
      path: HUB_RULE_BASE,
      operationId: "EventHubs_PostAuthorizationRule",
      inputSchema: eventHubRuleSchema,
      handler: (input) =>
        run(eventHubRuleSchema, input, async (parsed): Promise<SharedAccessAuthorizationRulePostResource> =>
          client.postEventHubAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "event_hubs_create_or_update_authorization_rule",
      description: "Creates or updates an AuthorizationRule for the specified Event Hub.",
      method: "PUT",
      path: HUB_RULE_BASE,
      operationId: "EventHubs_CreateOrUpdateAuthorizationRule",
      inputSchema: eventHubRuleCreateInputSchema,
      handler: (input) =>
        run(eventHubRuleCreateInputSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateEventHubAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "event_hubs_delete_authorization_rule",
      description: "Deletes an Event Hub AuthorizationRule.",
      method: "DELETE",
      path: HUB_RULE_BASE,
      operationId: "EventHubs_DeleteAuthorizationRule",
      inputSchema: eventHubRuleSchema,
      handler: (input) =>
        run(eventHubRuleSchema, input, async (parsed): Promise<null> => {
          await client.deleteEventHubAuthorizationRule(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              authorizationRuleName: parsed.authorizationRuleName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "consumer_groups_list_all",
      description: "Gets all the consumer groups in a Namespace for an Event Hub.",
      method: "GET",
      path: `${HUB_BASE}/consumergroups`,
      operationId: "ConsumerGroups_ListAll",
      inputSchema: eventHubSchema,
      handler: (input) =>
        run(eventHubSchema, input, async (parsed): Promise<ConsumerGroupListResult> =>
          client.listConsumerGroups(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "consumer_groups_get",
      description: "Gets a description for the specified consumer group.",
      method: "GET",
      path: GROUP_BASE,
      operationId: "ConsumerGroups_Get",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<ConsumerGroupResource> =>
          client.getConsumerGroup(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              consumerGroupName: parsed.consumerGroupName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "consumer_groups_create_or_update",
      description: "Creates or updates an Event Hubs consumer group as a nested resource within a Namespace.",
      method: "PUT",
      path: GROUP_BASE,
      operationId: "ConsumerGroups_CreateOrUpdate",
      inputSchema: consumerGroupCreateInputSchema,
      handler: (input) =>
        run(consumerGroupCreateInputSchema, input, async (parsed): Promise<ConsumerGroupResource> => {
          const body: ConsumerGroupCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateConsumerGroup(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              consumerGroupName: parsed.consumerGroupName,
            },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "consumer_groups_delete",
      description: "Deletes a consumer group from the specified Event Hub and resource group.",
      method: "DELETE",
      path: GROUP_BASE,
      operationId: "ConsumerGroups_Delete",
      inputSchema: consumerGroupSchema,
      handler: (input) =>
        run(consumerGroupSchema, input, async (parsed): Promise<null> => {
          await client.deleteConsumerGroup(
            {
              resourceGroupName: parsed.resourceGroupName,
              namespaceName: parsed.namespaceName,
              eventHubName: parsed.eventHubName,
              consumerGroupName: parsed.consumerGroupName,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export type { ClientOptions };
