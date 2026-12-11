import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { MAX_QUERY_VALUE_LENGTH, isBoundedJson } from "./security";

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

/** Semantic MCP server exposing every operation of the Event Grid Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const FORBIDDEN_KEY = /^(?:__proto__|constructor|prototype)$/;
const BRACES = /[{}]/;
const MAX_MESSAGE_LENGTH = 512;

function noControlChars(value: string): boolean {
  return !CONTROL_CHARS.test(value);
}

function noBraces(value: string): boolean {
  return !BRACES.test(value);
}

function notForbiddenKey(value: string): boolean {
  return !FORBIDDEN_KEY.test(value);
}

/** Arbitrary JSON object bounded in depth, node count and string length. */
const boundedJson = z
  .record(z.string(), z.unknown())
  .superRefine((value, ctx) => {
    if (!isBoundedJson(value)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "payload too large, too deeply nested or contains unsafe keys",
      });
    }
  })
  .describe("Arbitrary JSON object (bounded depth, size and key set)");

type SafePath = z.ZodType<string, z.ZodTypeDef, string>;

/** Path-parameter string: no template braces, no CRLF or other control characters. */
function safePath(base: z.ZodString): SafePath {
  return base
    .refine(noBraces, { message: "braces are not allowed in path parameters" })
    .refine(noControlChars, { message: "control characters are not allowed in path parameters" });
}

const subscriptionId = safePath(z.string().min(1).max(256).describe("Azure subscription id"));
const resourceGroupName = safePath(z.string().min(1).max(90).describe("Resource group name"));
const location = safePath(z.string().min(1).max(64).describe("Azure location, e.g. westus2"));
const topicTypeName = safePath(
  z.string().min(1).max(256).describe("Topic type name, e.g. Microsoft.Storage.StorageAccounts")
);
const topicName = safePath(z.string().min(1).max(256).describe("Event Grid topic name"));
const eventSubscriptionName = safePath(
  z.string().min(3).max(64).describe("Event subscription name (3-64 alphanumeric characters)")
);
const providerNamespace = safePath(
  z.string().min(1).max(256).describe("Provider namespace of the topic, e.g. Microsoft.EventGrid")
);
const resourceTypeName = safePath(z.string().min(1).max(256).describe("Resource type name, e.g. topics"));
const resourceName = safePath(z.string().min(1).max(256).describe("Resource name, e.g. mytopic"));
const scope = safePath(
  z
    .string()
    .min(1)
    .max(1024)
    .describe(
      "Scope of the event subscription, e.g. subscriptions/{id}, subscriptions/{id}/resourceGroups/{rg}, or subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.EventGrid/topics/{topic}"
    )
);

const queryKey = z
  .string()
  .min(1)
  .max(256)
  .refine(notForbiddenKey, { message: "unsafe query parameter name" })
  .refine(noControlChars, { message: "control characters are not allowed in query parameter names" });

const queryValue = z.union([
  z.string().max(MAX_QUERY_VALUE_LENGTH).refine(noControlChars, { message: "control characters are not allowed" }),
  z.number().finite(),
  z.boolean(),
]);

const query = z
  .record(queryKey, queryValue)
  .refine((value) => isBoundedJson(value, 4, 256), { message: "query parameters are too large or unsafe" })
  .optional()
  .describe("Extra query parameters");

const tagKey = z
  .string()
  .min(1)
  .max(256)
  .refine(notForbiddenKey, { message: "unsafe tag name" })
  .refine(noControlChars, { message: "control characters are not allowed in tag names" });

const tagValue = z.string().max(256).refine(noControlChars, { message: "control characters are not allowed" });

const destinationSchema = z
  .object({
    endpointType: z.string().min(1).describe("WebHook, EventHub, StorageQueue or HybridConnection"),
    properties: boundedJson.optional(),
  })
  .describe("Destination of the event subscription");

const filterSchema = z
  .object({
    includedEventTypes: z.array(z.string().max(256)).optional(),
    isSubjectCaseSensitive: z.boolean().optional(),
    subjectBeginsWith: z.string().max(1024).optional(),
    subjectEndsWith: z.string().max(1024).optional(),
  })
  .describe("Filter for the event subscription");

const retryPolicySchema = z
  .object({
    maxDeliveryAttempts: z.number().int().optional(),
    eventTimeToLiveInMinutes: z.number().int().optional(),
  })
  .describe("Retry policy for the event subscription");

const eventSubscriptionBody = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({
        topic: z.string().optional(),
        destination: destinationSchema.optional(),
        filter: filterSchema.optional(),
        labels: z.array(z.string().max(256)).optional(),
        provisioningState: z.string().optional(),
        retryPolicy: retryPolicySchema.optional(),
        deadLetterDestination: destinationSchema.optional(),
      })
      .optional(),
  })
  .refine((value) => isBoundedJson(value), { message: "event subscription payload is too large or unsafe" })
  .describe("Event subscription properties containing destination and filter information");

const eventSubscriptionUpdateBody = z
  .object({
    destination: destinationSchema.optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string().max(256)).optional(),
    retryPolicy: retryPolicySchema.optional(),
    deadLetterDestination: destinationSchema.optional(),
  })
  .refine((value) => isBoundedJson(value), { message: "event subscription payload is too large or unsafe" })
  .describe("Updated event subscription information");

const topicUpdateBody = z
  .object({ tags: z.record(tagKey, tagValue).optional() })
  .describe("Topic update information");

const topicBody = z
  .object({
    location: z.string().min(1).max(64),
    tags: z.record(tagKey, tagValue).optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: z
      .object({ endpoint: z.string().optional(), provisioningState: z.string().optional() })
      .optional(),
  })
  .refine((value) => isBoundedJson(value), { message: "topic payload is too large or unsafe" })
  .describe("Topic information");

const regenerateKeyBody = z.object({ keyName: z.string().min(1) }).describe("Request body to regenerate key");

const SECRET_PATTERNS: readonly RegExp[] = [
  /Bearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g,
  /(?:key[12]|access_token|api[_-]?key|token|password|secret)["']?\s*[:=]\s*["']?[A-Za-z0-9+/=._-]{8,}/gi,
];

/** Strip bearer tokens, JWTs and key material out of free-form error text. */
function redactSecrets(text: string): string {
  let out = text;
  for (const pattern of SECRET_PATTERNS) {
    out = out.replace(pattern, "[REDACTED]");
  }
  return out.length > MAX_MESSAGE_LENGTH ? `${out.slice(0, MAX_MESSAGE_LENGTH)}[truncated]` : out;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function bodyMessage(body: unknown): string | undefined {
  if (typeof body === "string") {
    return body;
  }
  if (body !== null && typeof body === "object" && "message" in body) {
    const raw = (body as { message?: unknown }).message;
    if (typeof raw === "string") {
      return raw;
    }
  }
  return undefined;
}

function errorResult(error: unknown): McpToolResult {
  const parts: string[] = [];
  if (error instanceof Error && error.message.length > 0) {
    parts.push(error.message);
  }
  if (error instanceof ApiError) {
    const detail = bodyMessage(error.body);
    if (detail !== undefined) {
      parts.push(detail);
    }
  }
  const message = redactSecrets(parts.length > 0 ? parts.join(": ") : "Unknown error");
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

interface ToolSpec<Schema extends z.ZodObject<z.ZodRawShape>> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly call: (client: OrchidClient, input: z.infer<Schema>) => Promise<unknown>;
}

function tool<Schema extends z.ZodObject<z.ZodRawShape>>(
  spec: ToolSpec<Schema>
): (client: OrchidClient) => McpTool<Schema> {
  return (client) => ({
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.schema,
    handler: (input) => run(spec.schema, input, (parsed) => spec.call(client, parsed)),
  });
}

const TOOL_FACTORIES: readonly ((client: OrchidClient) => McpTool)[] = [
  tool({
    name: "operations_list",
    description: "List the operations supported by the Microsoft.EventGrid resource provider.",
    method: "GET",
    path: "/providers/Microsoft.EventGrid/operations",
    operationId: "Operations_List",
    schema: z.object({ query }).strict(),
    call: (client, input) => client.operationsList({ query: input.query }),
  }),
  tool({
    name: "topic_types_list",
    description: "List all registered Event Grid topic types.",
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes",
    operationId: "TopicTypes_List",
    schema: z.object({ query }).strict(),
    call: (client, input) => client.topicTypesList({ query: input.query }),
  }),
  tool({
    name: "topic_types_get",
    description: "Get information about a single topic type.",
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}",
    operationId: "TopicTypes_Get",
    schema: z.object({ topicTypeName, query }).strict(),
    call: (client, input) => client.topicTypesGet(input.topicTypeName, { query: input.query }),
  }),
  tool({
    name: "topic_types_list_event_types",
    description: "List the event types published by a topic type.",
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
    operationId: "TopicTypes_ListEventTypes",
    schema: z.object({ topicTypeName, query }).strict(),
    call: (client, input) => client.topicTypesListEventTypes(input.topicTypeName, { query: input.query }),
  }),
  tool({
    name: "event_subscriptions_list_global_by_subscription",
    description: "List all global event subscriptions under an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalBySubscription",
    schema: z.object({ subscriptionId, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListGlobalBySubscription(input.subscriptionId, { query: input.query }),
  }),
  tool({
    name: "event_subscriptions_list_regional_by_subscription",
    description: "List all event subscriptions in a location under an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalBySubscription",
    schema: z.object({ subscriptionId, location, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListRegionalBySubscription(input.subscriptionId, input.location, {
        query: input.query,
      }),
  }),
  tool({
    name: "event_subscriptions_list_regional_by_subscription_for_topic_type",
    description: "List all event subscriptions in a location under a subscription for a topic type.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
    schema: z.object({ subscriptionId, location, topicTypeName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListRegionalBySubscriptionForTopicType(
        input.subscriptionId,
        input.location,
        input.topicTypeName,
        { query: input.query }
      ),
  }),
  tool({
    name: "event_subscriptions_list_global_by_subscription_for_topic_type",
    description: "List all global event subscriptions under an Azure subscription for a topic type.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
    schema: z.object({ subscriptionId, topicTypeName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListGlobalBySubscriptionForTopicType(input.subscriptionId, input.topicTypeName, {
        query: input.query,
      }),
  }),
  tool({
    name: "topics_list_by_subscription",
    description: "List all Event Grid topics under an Azure subscription.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
    operationId: "Topics_ListBySubscription",
    schema: z.object({ subscriptionId, query }).strict(),
    call: (client, input) => client.topicsListBySubscription(input.subscriptionId, { query: input.query }),
  }),
  tool({
    name: "event_subscriptions_list_global_by_resource_group",
    description: "List all global event subscriptions under a subscription and resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalByResourceGroup",
    schema: z.object({ subscriptionId, resourceGroupName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListGlobalByResourceGroup(input.subscriptionId, input.resourceGroupName, {
        query: input.query,
      }),
  }),
  tool({
    name: "event_subscriptions_list_regional_by_resource_group",
    description: "List all event subscriptions in a location under a subscription and resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalByResourceGroup",
    schema: z.object({ subscriptionId, resourceGroupName, location, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListRegionalByResourceGroup(
        input.subscriptionId,
        input.resourceGroupName,
        input.location,
        { query: input.query }
      ),
  }),
  tool({
    name: "event_subscriptions_list_regional_by_resource_group_for_topic_type",
    description: "List all event subscriptions in a location under a subscription, resource group and topic type.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
    schema: z.object({ subscriptionId, resourceGroupName, location, topicTypeName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListRegionalByResourceGroupForTopicType(
        input.subscriptionId,
        input.resourceGroupName,
        input.location,
        input.topicTypeName,
        { query: input.query }
      ),
  }),
  tool({
    name: "event_subscriptions_list_global_by_resource_group_for_topic_type",
    description: "List all global event subscriptions under a resource group for a topic type.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
    schema: z.object({ subscriptionId, resourceGroupName, topicTypeName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsListGlobalByResourceGroupForTopicType(
        input.subscriptionId,
        input.resourceGroupName,
        input.topicTypeName,
        { query: input.query }
      ),
  }),
  tool({
    name: "topics_list_by_resource_group",
    description: "List all Event Grid topics inside a resource group.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
    operationId: "Topics_ListByResourceGroup",
    schema: z.object({ subscriptionId, resourceGroupName, query }).strict(),
    call: (client, input) =>
      client.topicsListByResourceGroup(input.subscriptionId, input.resourceGroupName, { query: input.query }),
  }),
  tool({
    name: "topics_delete",
    description: "Delete an existing Event Grid topic (long-running operation).",
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Delete",
    schema: z.object({ subscriptionId, resourceGroupName, topicName, query }).strict(),
    call: (client, input) =>
      client.topicsDelete(input.subscriptionId, input.resourceGroupName, input.topicName, {
        query: input.query,
      }),
  }),
  tool({
    name: "topics_get",
    description: "Get the properties of an Event Grid topic.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Get",
    schema: z.object({ subscriptionId, resourceGroupName, topicName, query }).strict(),
    call: (client, input) =>
      client.topicsGet(input.subscriptionId, input.resourceGroupName, input.topicName, { query: input.query }),
  }),
  tool({
    name: "topics_update",
    description: "Asynchronously update an Event Grid topic with the given tags.",
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Update",
    schema: z.object({ subscriptionId, resourceGroupName, topicName, body: topicUpdateBody, query }).strict(),
    call: (client, input) =>
      client.topicsUpdate(input.subscriptionId, input.resourceGroupName, input.topicName, input.body, {
        query: input.query,
      }),
  }),
  tool({
    name: "topics_create_or_update",
    description: "Asynchronously create a new Event Grid topic or update an existing one.",
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_CreateOrUpdate",
    schema: z.object({ subscriptionId, resourceGroupName, topicName, body: topicBody, query }).strict(),
    call: (client, input) =>
      client.topicsCreateOrUpdate(input.subscriptionId, input.resourceGroupName, input.topicName, input.body, {
        query: input.query,
      }),
  }),
  tool({
    name: "topics_list_shared_access_keys",
    description: "List the two shared access keys used to publish to a topic.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
    operationId: "Topics_ListSharedAccessKeys",
    schema: z.object({ subscriptionId, resourceGroupName, topicName, query }).strict(),
    call: (client, input) =>
      client.topicsListSharedAccessKeys(input.subscriptionId, input.resourceGroupName, input.topicName, {
        query: input.query,
      }),
  }),
  tool({
    name: "topics_regenerate_key",
    description: "Regenerate key1 or key2 of an Event Grid topic.",
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
    operationId: "Topics_RegenerateKey",
    schema: z.object({ subscriptionId, resourceGroupName, topicName, body: regenerateKeyBody, query }).strict(),
    call: (client, input) =>
      client.topicsRegenerateKey(input.subscriptionId, input.resourceGroupName, input.topicName, input.body, {
        query: input.query,
      }),
  }),
  tool({
    name: "event_subscriptions_list_by_resource",
    description: "List all event subscriptions created for a specific resource.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListByResource",
    schema: z
      .object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName, query })
      .strict(),
    call: (client, input) =>
      client.eventSubscriptionsListByResource(
        input.subscriptionId,
        input.resourceGroupName,
        input.providerNamespace,
        input.resourceTypeName,
        input.resourceName,
        { query: input.query }
      ),
  }),
  tool({
    name: "topics_list_event_types",
    description: "List the event types published by a specific topic resource.",
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
    operationId: "Topics_ListEventTypes",
    schema: z
      .object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName, query })
      .strict(),
    call: (client, input) =>
      client.topicsListEventTypes(
        input.subscriptionId,
        input.resourceGroupName,
        input.providerNamespace,
        input.resourceTypeName,
        input.resourceName,
        { query: input.query }
      ),
  }),
  tool({
    name: "event_subscriptions_delete",
    description: "Delete an existing event subscription at the given scope.",
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Delete",
    schema: z.object({ scope, eventSubscriptionName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsDelete(input.scope, input.eventSubscriptionName, { query: input.query }),
  }),
  tool({
    name: "event_subscriptions_get",
    description: "Get the properties of an event subscription at the given scope.",
    method: "GET",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Get",
    schema: z.object({ scope, eventSubscriptionName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsGet(input.scope, input.eventSubscriptionName, { query: input.query }),
  }),
  tool({
    name: "event_subscriptions_update",
    description: "Asynchronously update an existing event subscription.",
    method: "PATCH",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Update",
    schema: z.object({ scope, eventSubscriptionName, body: eventSubscriptionUpdateBody, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsUpdate(input.scope, input.eventSubscriptionName, input.body, {
        query: input.query,
      }),
  }),
  tool({
    name: "event_subscriptions_create_or_update",
    description: "Create a new event subscription or update an existing one based on the specified scope.",
    method: "PUT",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_CreateOrUpdate",
    schema: z.object({ scope, eventSubscriptionName, body: eventSubscriptionBody, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsCreateOrUpdate(input.scope, input.eventSubscriptionName, input.body, {
        query: input.query,
      }),
  }),
  tool({
    name: "event_subscriptions_get_full_url",
    description: "Get the full endpoint URL of an event subscription.",
    method: "POST",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
    operationId: "EventSubscriptions_GetFullUrl",
    schema: z.object({ scope, eventSubscriptionName, query }).strict(),
    call: (client, input) =>
      client.eventSubscriptionsGetFullUrl(input.scope, input.eventSubscriptionName, { query: input.query }),
  }),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_FACTORIES.map((factory) => factory(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Re-export of the SDK client options accepted by the MCP factories. */
export type { ClientOptions };

/** Re-export of the bounded-JSON helper used by the MCP schema refinements. */
export { isBoundedJson };
