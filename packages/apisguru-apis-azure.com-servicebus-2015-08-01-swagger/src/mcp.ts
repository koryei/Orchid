import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckNameAvailability,
  type CheckNameAvailabilityResult,
  type ClientOptions,
  type NamespaceCreateOrUpdateParameters,
  type NamespaceListResult,
  type NamespaceResource,
  type NamespaceUpdateParameters,
  type OperationListResult,
  type QueueCreateOrUpdateParameters,
  type QueueListResult,
  type QueueResource,
  type RegenerateKeysParameters,
  type ResourceListKeys,
  type SharedAccessAuthorizationRuleCreateOrUpdateParameters,
  type SharedAccessAuthorizationRuleListResult,
  type SharedAccessAuthorizationRuleResource,
  type SubscriptionCreateOrUpdateParameters,
  type SubscriptionListResult,
  type SubscriptionResource,
  type TopicCreateOrUpdateParameters,
  type TopicListResult,
  type TopicResource,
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

/** Semantic MCP server exposing every operation of the Azure Service Bus API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicebus-2015-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const ROOT = "/providers/Microsoft.ServiceBus";
const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus";
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus";
const NS = `${RG}/namespaces/{namespaceName}`;
const NS_RULES = `${NS}/AuthorizationRules`;
const NS_RULE = `${NS_RULES}/{authorizationRuleName}`;
const QUEUES = `${NS}/queues`;
const QUEUE = `${QUEUES}/{queueName}`;
const QUEUE_RULES = `${QUEUE}/authorizationRules`;
const QUEUE_RULE = `${QUEUE_RULES}/{authorizationRuleName}`;
const TOPICS = `${NS}/topics`;
const TOPIC = `${TOPICS}/{topicName}`;
const TOPIC_RULES = `${TOPIC}/authorizationRules`;
const TOPIC_RULE = `${TOPIC_RULES}/{authorizationRuleName}`;
const SUBSCRIPTIONS = `${TOPIC}/subscriptions`;
const SUBSCRIPTION = `${SUBSCRIPTIONS}/{subscriptionName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials that uniquely identify a Microsoft Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-08-01)");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group within the Azure subscription");

const namespaceNameSchema = z
  .string()
  .min(6)
  .max(50)
  .describe("The Service Bus namespace name");

const authorizationRuleNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The authorization rule name");

const queueNameSchema = z.string().min(1).max(50).describe("The queue name");

const topicNameSchema = z.string().min(1).max(50).describe("The topic name");

const subscriptionNameSchema = z.string().min(1).max(50).describe("The subscription name");

const rightsSchema = z
  .array(z.enum(["Manage", "Send", "Listen"]))
  .describe("The rights associated with the rule");

const rulePropertiesSchema = z
  .object({ rights: rightsSchema })
  .strict()
  .describe("SharedAccessAuthorizationRule properties");

const ruleBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("Data center location"),
    name: z.string().min(1).optional().describe("Name of the authorization rule"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict()
  .describe("The shared access authorization rule to create or update");

const regenerateKeysBodySchema = z
  .object({
    Policykey: z.enum(["PrimaryKey", "SecondaryKey"]).optional().describe("Key that needs to be regenerated"),
  })
  .strict()
  .describe("Parameters supplied to regenerate the authorization rule");

const skuSchema = z
  .object({
    capacity: z.number().int().optional().describe("The specified messaging units for the tier"),
    name: z.enum(["Basic", "Standard", "Premium"]).optional().describe("Name of this SKU"),
    tier: z.enum(["Basic", "Standard", "Premium"]).describe("The billing tier of this particular SKU"),
  })
  .strict();

const namespacePropertiesSchema = z
  .object({
    createACSNamespace: z.boolean().optional().describe("Whether to create an ACS namespace"),
    enabled: z.boolean().optional().describe("Whether this instance is enabled"),
  })
  .strict()
  .describe("Mutable namespace properties");

const messageCountDetailsSchema = z
  .object({
    activeMessageCount: z.number().int().optional(),
    deadLetterMessageCount: z.number().int().optional(),
    scheduledMessageCount: z.number().int().optional(),
    transferDeadLetterMessageCount: z.number().int().optional(),
    transferMessageCount: z.number().int().optional(),
  })
  .strict();

const entityPropertiesSchema = z
  .object({
    autoDeleteOnIdle: z.string().min(1).optional().describe("ISO 8601 idle interval before auto deletion"),
    countDetails: messageCountDetailsSchema.optional(),
    deadLetteringOnFilterEvaluationExceptions: z.boolean().optional(),
    deadLetteringOnMessageExpiration: z.boolean().optional(),
    defaultMessageTimeToLive: z.string().min(1).optional(),
    duplicateDetectionHistoryTimeWindow: z.string().min(1).optional(),
    enableBatchedOperations: z.boolean().optional(),
    enableExpress: z.boolean().optional(),
    enablePartitioning: z.boolean().optional(),
    filteringMessagesBeforePublishing: z.boolean().optional(),
    isAnonymousAccessible: z.boolean().optional(),
    isExpress: z.boolean().optional(),
    isReadOnly: z.boolean().optional(),
    lockDuration: z.string().min(1).optional(),
    maxDeliveryCount: z.number().int().optional(),
    maxSizeInMegabytes: z.number().int().optional(),
    requiresDuplicateDetection: z.boolean().optional(),
    requiresSession: z.boolean().optional(),
    status: z
      .enum([
        "Active",
        "Creating",
        "Deleting",
        "Disabled",
        "ReceiveDisabled",
        "Renaming",
        "Restoring",
        "SendDisabled",
        "Unknown",
      ])
      .optional(),
    supportOrdering: z.boolean().optional(),
  })
  .strict();

const namespaceBodySchema = z
  .object({
    location: z.string().min(1).describe("Namespace location"),
    properties: namespacePropertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional().describe("Namespace tags"),
  })
  .strict()
  .describe("Parameters supplied to the create or update namespace operation");

const namespaceUpdateBodySchema = z
  .object({
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional().describe("Resource tags"),
  })
  .strict()
  .describe("Parameters supplied to the patch namespace operation");

const queueBodySchema = z
  .object({
    location: z.string().min(1).describe("Location of the resource"),
    name: z.string().min(1).optional().describe("Queue name"),
    properties: entityPropertiesSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update queue operation");

const topicBodySchema = z
  .object({
    location: z.string().min(1).describe("Location of the resource"),
    name: z.string().min(1).optional().describe("Topic name"),
    properties: entityPropertiesSchema.optional(),
  })
  .strict()
  .describe("Parameters supplied to the create or update topic operation");

const subscriptionBodySchema = z
  .object({
    location: z.string().min(1).describe("Subscription data center location"),
    properties: entityPropertiesSchema.optional(),
    type: z.string().min(1).optional().describe("Resource manager type of the resource"),
  })
  .strict()
  .describe("Parameters supplied to the create or update subscription operation");

const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const queueScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    queueName: queueNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const queueRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    queueName: queueNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const topicScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    topicName: topicNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const topicRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    topicName: topicNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionScopeOfTopicSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    topicName: topicNameSchema,
    subscriptionName: subscriptionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

const nameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(6).max(50).describe("The namespace name to check for availability"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const namespaceWithBodySchema = namespaceScopeSchema
  .extend({ namespace: namespaceBodySchema })
  .strict();

const namespaceUpdateInputSchema = namespaceScopeSchema
  .extend({ parameters: namespaceUpdateBodySchema })
  .strict();

const namespaceRuleWithBodySchema = namespaceRuleScopeSchema
  .extend({ parameters: ruleBodySchema })
  .strict();

const namespaceRuleRegenerateSchema = namespaceRuleScopeSchema
  .extend({ parameters: regenerateKeysBodySchema })
  .strict();

const queueWithBodySchema = queueScopeSchema.extend({ queue: queueBodySchema }).strict();

const queueRuleWithBodySchema = queueRuleScopeSchema.extend({ parameters: ruleBodySchema }).strict();

const queueRuleRegenerateSchema = queueRuleScopeSchema
  .extend({ parameters: regenerateKeysBodySchema })
  .strict();

const topicWithBodySchema = topicScopeSchema.extend({ topic: topicBodySchema }).strict();

const topicRuleWithBodySchema = topicRuleScopeSchema.extend({ parameters: ruleBodySchema }).strict();

const topicRuleRegenerateSchema = topicRuleScopeSchema
  .extend({ parameters: regenerateKeysBodySchema })
  .strict();

const subscriptionWithBodySchema = subscriptionScopeOfTopicSchema
  .extend({ parameters: subscriptionBodySchema })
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

function nsOf(parsed: z.infer<typeof namespaceScopeSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  namespaceName: string;
} {
  return {
    subscriptionId: parsed.subscriptionId,
    resourceGroupName: parsed.resourceGroupName,
    namespaceName: parsed.namespaceName,
  };
}

function queueOf(parsed: z.infer<typeof queueScopeSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  namespaceName: string;
  queueName: string;
} {
  return { ...nsOf(parsed), queueName: parsed.queueName };
}

function topicOf(parsed: z.infer<typeof topicScopeSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  namespaceName: string;
  topicName: string;
} {
  return { ...nsOf(parsed), topicName: parsed.topicName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description: "Lists all of the available ServiceBus REST API operations.",
      method: "GET",
      path: `${ROOT}/operations`,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<OperationListResult> =>
          client.listOperations({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_check_name_availability",
      description: "Check the given namespace name availability.",
      method: "POST",
      path: `${SUB}/CheckNameAvailability`,
      operationId: "Namespaces_CheckNameAvailability",
      inputSchema: nameAvailabilitySchema,
      handler: (input) =>
        run(nameAvailabilitySchema, input, async (parsed): Promise<CheckNameAvailabilityResult> => {
          const body: CheckNameAvailability = { name: parsed.name };
          return client.checkNameAvailability({ subscriptionId: parsed.subscriptionId }, body, {
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "namespaces_list_by_subscription",
      description: "Gets all the available namespaces within the subscription.",
      method: "GET",
      path: `${SUB}/namespaces`,
      operationId: "Namespaces_ListBySubscription",
      inputSchema: subscriptionScopeSchema,
      handler: (input) =>
        run(subscriptionScopeSchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listNamespacesBySubscription({ subscriptionId: parsed.subscriptionId }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_list_by_resource_group",
      description: "Gets the available namespaces within a resource group.",
      method: "GET",
      path: `${RG}/namespaces`,
      operationId: "Namespaces_ListByResourceGroup",
      inputSchema: resourceGroupScopeSchema,
      handler: (input) =>
        run(resourceGroupScopeSchema, input, async (parsed): Promise<NamespaceListResult> =>
          client.listNamespacesByResourceGroup(parsed, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_delete",
      description: "Deletes an existing namespace and all associated resources under it.",
      method: "DELETE",
      path: NS,
      operationId: "Namespaces_Delete",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespace(nsOf(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "namespaces_get",
      description: "Gets a description for the specified namespace.",
      method: "GET",
      path: NS,
      operationId: "Namespaces_Get",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<NamespaceResource> =>
          client.getNamespace(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_update",
      description: "Updates a service namespace resource manifest.",
      method: "PATCH",
      path: NS,
      operationId: "Namespaces_Update",
      inputSchema: namespaceUpdateInputSchema,
      handler: (input) =>
        run(namespaceUpdateInputSchema, input, async (parsed): Promise<NamespaceResource> => {
          const body: NamespaceUpdateParameters = parsed.parameters;
          return client.updateNamespace(nsOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_create_or_update",
      description: "Creates or updates a service namespace.",
      method: "PUT",
      path: NS,
      operationId: "Namespaces_CreateOrUpdate",
      inputSchema: namespaceWithBodySchema,
      handler: (input) =>
        run(namespaceWithBodySchema, input, async (parsed): Promise<NamespaceResource> => {
          const body: NamespaceCreateOrUpdateParameters = parsed.namespace;
          return client.createOrUpdateNamespace(nsOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "namespaces_list_authorization_rules",
      description: "Gets the authorization rules for a namespace.",
      method: "GET",
      path: NS_RULES,
      operationId: "Namespaces_ListAuthorizationRules",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listNamespaceAuthorizationRules(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "namespaces_delete_authorization_rule",
      description: "Deletes a namespace authorization rule.",
      method: "DELETE",
      path: NS_RULE,
      operationId: "Namespaces_DeleteAuthorizationRule",
      inputSchema: namespaceRuleScopeSchema,
      handler: (input) =>
        run(namespaceRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteNamespaceAuthorizationRule(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "namespaces_get_authorization_rule",
      description: "Gets an authorization rule for a namespace by rule name.",
      method: "GET",
      path: NS_RULE,
      operationId: "Namespaces_GetAuthorizationRule",
      inputSchema: namespaceRuleScopeSchema,
      handler: (input) =>
        run(namespaceRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getNamespaceAuthorizationRule(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_create_or_update_authorization_rule",
      description: "Creates or updates an authorization rule for a namespace.",
      method: "PUT",
      path: NS_RULE,
      operationId: "Namespaces_CreateOrUpdateAuthorizationRule",
      inputSchema: namespaceRuleWithBodySchema,
      handler: (input) =>
        run(namespaceRuleWithBodySchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateNamespaceAuthorizationRule(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "namespaces_list_keys",
      description: "Gets the primary and secondary connection strings for the namespace.",
      method: "POST",
      path: `${NS_RULE}/listKeys`,
      operationId: "Namespaces_ListKeys",
      inputSchema: namespaceRuleScopeSchema,
      handler: (input) =>
        run(namespaceRuleScopeSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listNamespaceKeys(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "namespaces_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings for the namespace.",
      method: "POST",
      path: `${NS_RULE}/regenerateKeys`,
      operationId: "Namespaces_RegenerateKeys",
      inputSchema: namespaceRuleRegenerateSchema,
      handler: (input) =>
        run(namespaceRuleRegenerateSchema, input, async (parsed): Promise<ResourceListKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateNamespaceKeys(
            { ...nsOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "queues_list_all",
      description: "Gets the queues within a namespace.",
      method: "GET",
      path: QUEUES,
      operationId: "Queues_ListAll",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<QueueListResult> =>
          client.listQueues(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "queues_delete",
      description: "Deletes a queue from the specified namespace in a resource group.",
      method: "DELETE",
      path: QUEUE,
      operationId: "Queues_Delete",
      inputSchema: queueScopeSchema,
      handler: (input) =>
        run(queueScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteQueue(queueOf(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "queues_get",
      description: "Returns a description for the specified queue.",
      method: "GET",
      path: QUEUE,
      operationId: "Queues_Get",
      inputSchema: queueScopeSchema,
      handler: (input) =>
        run(queueScopeSchema, input, async (parsed): Promise<QueueResource> =>
          client.getQueue(queueOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "queues_create_or_update",
      description: "Creates or updates a Service Bus queue.",
      method: "PUT",
      path: QUEUE,
      operationId: "Queues_CreateOrUpdate",
      inputSchema: queueWithBodySchema,
      handler: (input) =>
        run(queueWithBodySchema, input, async (parsed): Promise<QueueResource> => {
          const body: QueueCreateOrUpdateParameters = parsed.queue;
          return client.createOrUpdateQueue(queueOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "queues_list_authorization_rules",
      description: "Gets all authorization rules for a queue.",
      method: "GET",
      path: QUEUE_RULES,
      operationId: "Queues_ListAuthorizationRules",
      inputSchema: queueScopeSchema,
      handler: (input) =>
        run(queueScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listQueueAuthorizationRules(queueOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "queues_delete_authorization_rule",
      description: "Deletes a queue authorization rule.",
      method: "DELETE",
      path: QUEUE_RULE,
      operationId: "Queues_DeleteAuthorizationRule",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "queues_get_authorization_rule",
      description: "Gets an authorization rule for a queue by rule name.",
      method: "GET",
      path: QUEUE_RULE,
      operationId: "Queues_GetAuthorizationRule",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "queues_post_authorization_rule",
      description: "Gets an authorization rule for a queue by rule name using POST.",
      method: "POST",
      path: QUEUE_RULE,
      operationId: "Queues_PostAuthorizationRule",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.postQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "queues_create_or_update_authorization_rule",
      description: "Creates an authorization rule for a queue.",
      method: "PUT",
      path: QUEUE_RULE,
      operationId: "Queues_CreateOrUpdateAuthorizationRule",
      inputSchema: queueRuleWithBodySchema,
      handler: (input) =>
        run(queueRuleWithBodySchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateQueueAuthorizationRule(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "queues_list_keys",
      description: "Primary and secondary connection strings to the queue.",
      method: "POST",
      path: `${QUEUE_RULE}/ListKeys`,
      operationId: "Queues_ListKeys",
      inputSchema: queueRuleScopeSchema,
      handler: (input) =>
        run(queueRuleScopeSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listQueueKeys(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "queues_regenerate_keys",
      description: "Regenerates the primary or secondary connection strings to the queue.",
      method: "POST",
      path: `${QUEUE_RULE}/regenerateKeys`,
      operationId: "Queues_RegenerateKeys",
      inputSchema: queueRuleRegenerateSchema,
      handler: (input) =>
        run(queueRuleRegenerateSchema, input, async (parsed): Promise<ResourceListKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateQueueKeys(
            { ...queueOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "topics_list_all",
      description: "Gets all the topics in a namespace.",
      method: "GET",
      path: TOPICS,
      operationId: "Topics_ListAll",
      inputSchema: namespaceScopeSchema,
      handler: (input) =>
        run(namespaceScopeSchema, input, async (parsed): Promise<TopicListResult> =>
          client.listTopics(nsOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topics_delete",
      description: "Deletes a topic from the specified namespace and resource group.",
      method: "DELETE",
      path: TOPIC,
      operationId: "Topics_Delete",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteTopic(topicOf(parsed), { apiVersion: parsed.apiVersion });
          return null;
        }),
    },
    {
      name: "topics_get",
      description: "Returns a description for the specified topic.",
      method: "GET",
      path: TOPIC,
      operationId: "Topics_Get",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<TopicResource> =>
          client.getTopic(topicOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topics_create_or_update",
      description: "Creates a topic in the specified namespace.",
      method: "PUT",
      path: TOPIC,
      operationId: "Topics_CreateOrUpdate",
      inputSchema: topicWithBodySchema,
      handler: (input) =>
        run(topicWithBodySchema, input, async (parsed): Promise<TopicResource> => {
          const body: TopicCreateOrUpdateParameters = parsed.topic;
          return client.createOrUpdateTopic(topicOf(parsed), body, { apiVersion: parsed.apiVersion });
        }),
    },
    {
      name: "topics_list_authorization_rules",
      description: "Gets authorization rules for a topic.",
      method: "GET",
      path: TOPIC_RULES,
      operationId: "Topics_ListAuthorizationRules",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleListResult> =>
          client.listTopicAuthorizationRules(topicOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topics_delete_authorization_rule",
      description: "Deletes a topic authorization rule.",
      method: "DELETE",
      path: TOPIC_RULE,
      operationId: "Topics_DeleteAuthorizationRule",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<null> => {
          await client.deleteTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "topics_get_authorization_rule",
      description: "Returns the specified authorization rule.",
      method: "GET",
      path: TOPIC_RULE,
      operationId: "Topics_GetAuthorizationRule",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.getTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "topics_post_authorization_rule",
      description: "Returns the specified authorization rule using POST.",
      method: "POST",
      path: TOPIC_RULE,
      operationId: "Topics_PostAuthorizationRule",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> =>
          client.postTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "topics_create_or_update_authorization_rule",
      description: "Creates an authorization rule for the specified topic.",
      method: "PUT",
      path: TOPIC_RULE,
      operationId: "Topics_CreateOrUpdateAuthorizationRule",
      inputSchema: topicRuleWithBodySchema,
      handler: (input) =>
        run(topicRuleWithBodySchema, input, async (parsed): Promise<SharedAccessAuthorizationRuleResource> => {
          const body: SharedAccessAuthorizationRuleCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateTopicAuthorizationRule(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "topics_list_keys",
      description: "Gets the primary and secondary connection strings for the topic.",
      method: "POST",
      path: `${TOPIC_RULE}/ListKeys`,
      operationId: "Topics_ListKeys",
      inputSchema: topicRuleScopeSchema,
      handler: (input) =>
        run(topicRuleScopeSchema, input, async (parsed): Promise<ResourceListKeys> =>
          client.listTopicKeys(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "topics_regenerate_keys",
      description: "Regenerates primary or secondary connection strings for the topic.",
      method: "POST",
      path: `${TOPIC_RULE}/regenerateKeys`,
      operationId: "Topics_RegenerateKeys",
      inputSchema: topicRuleRegenerateSchema,
      handler: (input) =>
        run(topicRuleRegenerateSchema, input, async (parsed): Promise<ResourceListKeys> => {
          const body: RegenerateKeysParameters = parsed.parameters;
          return client.regenerateTopicKeys(
            { ...topicOf(parsed), authorizationRuleName: parsed.authorizationRuleName },
            body,
            { apiVersion: parsed.apiVersion }
          );
        }),
    },
    {
      name: "subscriptions_list_all",
      description: "List all the subscriptions under a specified topic.",
      method: "GET",
      path: SUBSCRIPTIONS,
      operationId: "Subscriptions_ListAll",
      inputSchema: topicScopeSchema,
      handler: (input) =>
        run(topicScopeSchema, input, async (parsed): Promise<SubscriptionListResult> =>
          client.listSubscriptions(topicOf(parsed), { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "subscriptions_delete",
      description: "Deletes a subscription from the specified topic.",
      method: "DELETE",
      path: SUBSCRIPTION,
      operationId: "Subscriptions_Delete",
      inputSchema: subscriptionScopeOfTopicSchema,
      handler: (input) =>
        run(subscriptionScopeOfTopicSchema, input, async (parsed): Promise<null> => {
          await client.deleteSubscription(
            { ...topicOf(parsed), subscriptionName: parsed.subscriptionName },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "subscriptions_get",
      description: "Returns a subscription description for the specified topic.",
      method: "GET",
      path: SUBSCRIPTION,
      operationId: "Subscriptions_Get",
      inputSchema: subscriptionScopeOfTopicSchema,
      handler: (input) =>
        run(subscriptionScopeOfTopicSchema, input, async (parsed): Promise<SubscriptionResource> =>
          client.getSubscription(
            { ...topicOf(parsed), subscriptionName: parsed.subscriptionName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "subscriptions_create_or_update",
      description: "Creates a topic subscription.",
      method: "PUT",
      path: SUBSCRIPTION,
      operationId: "Subscriptions_CreateOrUpdate",
      inputSchema: subscriptionWithBodySchema,
      handler: (input) =>
        run(subscriptionWithBodySchema, input, async (parsed): Promise<SubscriptionResource> => {
          const body: SubscriptionCreateOrUpdateParameters = parsed.parameters;
          return client.createOrUpdateSubscription(
            { ...topicOf(parsed), subscriptionName: parsed.subscriptionName },
            body,
            { apiVersion: parsed.apiVersion }
          );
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
