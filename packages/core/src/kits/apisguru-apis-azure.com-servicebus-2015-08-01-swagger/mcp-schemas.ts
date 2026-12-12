/**
 * Zod input schemas and result helpers of the Azure Service Bus MCP server.
 */
import { z } from "zod";
import { ApiError } from "./client";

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

export const SERVER_NAME = "apisguru-apis-azure.com-servicebus-2015-08-01-swagger";
export const SERVER_VERSION = "0.0.1";

export const ROOT = "/providers/Microsoft.ServiceBus";
export const SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.ServiceBus";
export const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceBus";
export const NS = `${RG}/namespaces/{namespaceName}`;
export const NS_RULES = `${NS}/AuthorizationRules`;
export const NS_RULE = `${NS_RULES}/{authorizationRuleName}`;
export const QUEUES = `${NS}/queues`;
export const QUEUE = `${QUEUES}/{queueName}`;
export const QUEUE_RULES = `${QUEUE}/authorizationRules`;
export const QUEUE_RULE = `${QUEUE_RULES}/{authorizationRuleName}`;
export const TOPICS = `${NS}/topics`;
export const TOPIC = `${TOPICS}/{topicName}`;
export const TOPIC_RULES = `${TOPIC}/authorizationRules`;
export const TOPIC_RULE = `${TOPIC_RULES}/{authorizationRuleName}`;
export const SUBSCRIPTIONS = `${TOPIC}/subscriptions`;
export const SUBSCRIPTION = `${SUBSCRIPTIONS}/{subscriptionName}`;

export const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Subscription credentials that uniquely identify a Microsoft Azure subscription");

export const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-08-01)");

export const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group within the Azure subscription");

export const namespaceNameSchema = z
  .string()
  .min(6)
  .max(50)
  .describe("The Service Bus namespace name");

export const authorizationRuleNameSchema = z
  .string()
  .min(1)
  .max(50)
  .describe("The authorization rule name");

export const queueNameSchema = z.string().min(1).max(50).describe("The queue name");

export const topicNameSchema = z.string().min(1).max(50).describe("The topic name");

export const subscriptionNameSchema = z.string().min(1).max(50).describe("The subscription name");

const rightsSchema = z
  .array(z.enum(["Manage", "Send", "Listen"]))
  .describe("The rights associated with the rule");

const rulePropertiesSchema = z
  .object({ rights: rightsSchema })
  .strict()
  .describe("SharedAccessAuthorizationRule properties");

export const ruleBodySchema = z
  .object({
    location: z.string().min(1).optional().describe("Data center location"),
    name: z.string().min(1).optional().describe("Name of the authorization rule"),
    properties: rulePropertiesSchema.optional(),
  })
  .strict()
  .describe("The shared access authorization rule to create or update");

export const regenerateKeysBodySchema = z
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

export const namespaceBodySchema = z
  .object({
    location: z.string().min(1).describe("Namespace location"),
    properties: namespacePropertiesSchema.optional(),
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional().describe("Namespace tags"),
  })
  .strict()
  .describe("Parameters supplied to the create or update namespace operation");

export const namespaceUpdateBodySchema = z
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

export const subscriptionScopeSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

export const resourceGroupScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const namespaceScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const namespaceRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const queueScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    queueName: queueNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const queueRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    queueName: queueNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const topicScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    topicName: topicNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const topicRuleScopeSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    topicName: topicNameSchema,
    authorizationRuleName: authorizationRuleNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const subscriptionScopeOfTopicSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    namespaceName: namespaceNameSchema,
    topicName: topicNameSchema,
    subscriptionName: subscriptionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

export const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();

export const nameAvailabilitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: z.string().min(6).max(50).describe("The namespace name to check for availability"),
    apiVersion: apiVersionSchema,
  })
  .strict();

export const namespaceWithBodySchema = namespaceScopeSchema
  .extend({ namespace: namespaceBodySchema })
  .strict();

export const namespaceUpdateInputSchema = namespaceScopeSchema
  .extend({ parameters: namespaceUpdateBodySchema })
  .strict();

export const namespaceRuleWithBodySchema = namespaceRuleScopeSchema
  .extend({ parameters: ruleBodySchema })
  .strict();

export const namespaceRuleRegenerateSchema = namespaceRuleScopeSchema
  .extend({ parameters: regenerateKeysBodySchema })
  .strict();

export const queueWithBodySchema = queueScopeSchema.extend({ queue: queueBodySchema }).strict();

export const queueRuleWithBodySchema = queueRuleScopeSchema.extend({ parameters: ruleBodySchema }).strict();

export const queueRuleRegenerateSchema = queueRuleScopeSchema
  .extend({ parameters: regenerateKeysBodySchema })
  .strict();

export const topicWithBodySchema = topicScopeSchema.extend({ topic: topicBodySchema }).strict();

export const topicRuleWithBodySchema = topicRuleScopeSchema.extend({ parameters: ruleBodySchema }).strict();

export const topicRuleRegenerateSchema = topicRuleScopeSchema
  .extend({ parameters: regenerateKeysBodySchema })
  .strict();

export const subscriptionWithBodySchema = subscriptionScopeOfTopicSchema
  .extend({ parameters: subscriptionBodySchema })
  .strict();

/** Wrap a successful tool payload as JSON text content. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Wrap a validation or transport failure as an error tool result. */
export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Validate `input` against `schema`, then execute and wrap the outcome. */
export async function run<Schema extends z.ZodTypeAny, Out>(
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

/** Namespace path parameters of a parsed scope input. */
export function nsOf(parsed: z.infer<typeof namespaceScopeSchema>): {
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

/** Queue path parameters of a parsed scope input. */
export function queueOf(parsed: z.infer<typeof queueScopeSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  namespaceName: string;
  queueName: string;
} {
  return { ...nsOf(parsed), queueName: parsed.queueName };
}

/** Topic path parameters of a parsed scope input. */
export function topicOf(parsed: z.infer<typeof topicScopeSchema>): {
  subscriptionId: string;
  resourceGroupName: string;
  namespaceName: string;
  topicName: string;
} {
  return { ...nsOf(parsed), topicName: parsed.topicName };
}
