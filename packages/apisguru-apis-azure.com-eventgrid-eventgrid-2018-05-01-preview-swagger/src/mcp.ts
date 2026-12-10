import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EventSubscription,
  type EventSubscriptionFullUrl,
  type EventSubscriptionUpdateParameters,
  type EventType,
  type ListResult,
  type Operation,
  type RequestOptions,
  type Topic,
  type TopicRegenerateKeyRequest,
  type TopicSharedAccessKeys,
  type TopicTypeInfo,
  type TopicUpdateParameters,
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

/** Semantic MCP server exposing every operation of the Event Grid API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2018-05-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const id = (label: string): z.ZodString => z.string().min(1).describe(label);

const emptySchema = z.object({}).strict();

const subscriptionId = id("Azure subscription identifier");
const resourceGroupName = id("Resource group name");
const topicName = id("Topic name");
const topicTypeName = id("Topic type name, e.g. Microsoft.Storage.StorageAccounts");
const location = id("Azure region, e.g. westus2");
const scope = id("Resource scope, e.g. subscriptions/{id}/resourceGroups/{name}");
const eventSubscriptionName = id("Event subscription name");

const providerNamespace = id("Provider namespace, e.g. Microsoft.EventGrid");
const resourceTypeName = id("Resource type name, e.g. topics");
const resourceName = id("Resource name");

const destinationSchema = z
  .object({
    endpointType: z.enum(["WebHook", "EventHub", "StorageQueue", "HybridConnection"]),
    properties: z.record(z.unknown()).optional().describe("Destination specific properties"),
  })
  .strict();

const deadLetterSchema = z
  .object({
    endpointType: z.literal("StorageBlob"),
    properties: z.record(z.unknown()).optional().describe("Dead letter destination properties"),
  })
  .strict();

const filterSchema = z
  .object({
    includedEventTypes: z.array(z.string()).optional(),
    isSubjectCaseSensitive: z.boolean().optional(),
    subjectBeginsWith: z.string().optional(),
    subjectEndsWith: z.string().optional(),
  })
  .strict();

const retryPolicySchema = z
  .object({
    maxDeliveryAttempts: z.number().int().optional(),
    eventTimeToLiveInMinutes: z.number().int().optional(),
  })
  .strict();

const eventSubscriptionPropertiesSchema = z
  .object({
    deadLetterDestination: deadLetterSchema.optional(),
    destination: destinationSchema.optional(),
    eventDeliverySchema: z.enum(["EventGridSchema", "InputEventSchema", "CloudEventV01Schema"]).optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string()).optional(),
    retryPolicy: retryPolicySchema.optional(),
    topic: z.string().optional(),
  })
  .strict();

const eventSubscriptionSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: eventSubscriptionPropertiesSchema.optional(),
  })
  .strict();

const eventSubscriptionUpdateSchema = z
  .object({
    deadLetterDestination: deadLetterSchema.optional(),
    destination: destinationSchema.optional(),
    eventDeliverySchema: z.enum(["EventGridSchema", "InputEventSchema", "CloudEventV01Schema"]).optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string()).optional(),
    retryPolicy: retryPolicySchema.optional(),
  })
  .strict();

const inputSchemaMappingSchema = z
  .object({
    inputSchemaMappingType: z.literal("Json").optional(),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const topicSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().min(1).describe("Azure region of the topic"),
    tags: z.record(z.string()).optional(),
    properties: z
      .object({
        inputSchema: z.enum(["EventGridSchema", "CustomEventSchema", "CloudEventV01Schema"]).optional(),
        inputSchemaMapping: inputSchemaMappingSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const topicUpdateSchema = z
  .object({
    tags: z.record(z.string()).optional().describe("Tags of the resource"),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    keyName: z.string().min(1).describe("Key name to regenerate: key1 or key2"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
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
    parsed = schema.parse(input ?? {});
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny, Out>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  schema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): McpTool<Schema> {
  return {
    name: meta.name,
    description: meta.description,
    method: meta.method,
    path: meta.path,
    operationId: meta.operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "operations_list",
        description: "List the available operations supported by the Microsoft.EventGrid resource provider.",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/operations",
        operationId: "Operations_List",
      },
      emptySchema,
      (): Promise<ListResult<Operation>> => client.operationsList()
    ),
    defineTool(
      {
        name: "topic_types_list",
        description: "List all registered Event Grid topic types.",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/topicTypes",
        operationId: "TopicTypes_List",
      },
      emptySchema,
      (): Promise<ListResult<TopicTypeInfo>> => client.topicTypesList()
    ),
    defineTool(
      {
        name: "topic_types_get",
        description: "Get information about a single Event Grid topic type.",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}",
        operationId: "TopicTypes_Get",
      },
      z.object({ topicTypeName }).strict(),
      (parsed): Promise<TopicTypeInfo> => client.topicTypesGet(parsed.topicTypeName)
    ),
    defineTool(
      {
        name: "topic_types_list_event_types",
        description: "List the event types published by a topic type.",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
        operationId: "TopicTypes_ListEventTypes",
      },
      z.object({ topicTypeName }).strict(),
      (parsed): Promise<ListResult<EventType>> => client.topicTypesListEventTypes(parsed.topicTypeName)
    ),
    defineTool(
      {
        name: "event_subscriptions_list_global_by_subscription",
        description: "List all aggregated global event subscriptions under an Azure subscription.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalBySubscription",
      },
      z.object({ subscriptionId }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalBySubscription(parsed.subscriptionId)
    ),
    defineTool(
      {
        name: "event_subscriptions_list_regional_by_subscription",
        description: "List all event subscriptions from a location under an Azure subscription.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalBySubscription",
      },
      z.object({ subscriptionId, location }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalBySubscription(parsed.subscriptionId, parsed.location)
    ),
    defineTool(
      {
        name: "event_subscriptions_list_regional_by_subscription_for_topic_type",
        description: "List regional event subscriptions under a subscription for a topic type.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
      },
      z.object({ subscriptionId, location, topicTypeName }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalBySubscriptionForTopicType(
          parsed.subscriptionId,
          parsed.location,
          parsed.topicTypeName
        )
    ),
    defineTool(
      {
        name: "event_subscriptions_list_global_by_subscription_for_topic_type",
        description: "List global event subscriptions under a subscription for a topic type.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
      },
      z.object({ subscriptionId, topicTypeName }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalBySubscriptionForTopicType(parsed.subscriptionId, parsed.topicTypeName)
    ),
    defineTool(
      {
        name: "topics_list_by_subscription",
        description: "List all Event Grid topics under an Azure subscription.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
        operationId: "Topics_ListBySubscription",
      },
      z.object({ subscriptionId }).strict(),
      (parsed): Promise<ListResult<Topic>> => client.topicsListBySubscription(parsed.subscriptionId)
    ),
    defineTool(
      {
        name: "event_subscriptions_list_global_by_resource_group",
        description: "List global event subscriptions under a subscription and resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
    ),
    defineTool(
      {
        name: "event_subscriptions_list_regional_by_resource_group",
        description: "List regional event subscriptions under a subscription and resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName, location }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalByResourceGroup(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.location
        )
    ),
    defineTool(
      {
        name: "event_subscriptions_list_regional_by_resource_group_for_topic_type",
        description: "List regional event subscriptions for a topic type under a resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
      },
      z.object({ subscriptionId, resourceGroupName, location, topicTypeName }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalByResourceGroupForTopicType(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.location,
          parsed.topicTypeName
        )
    ),
    defineTool(
      {
        name: "event_subscriptions_list_global_by_resource_group_for_topic_type",
        description: "List global event subscriptions for a topic type under a resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
      },
      z.object({ subscriptionId, resourceGroupName, topicTypeName }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalByResourceGroupForTopicType(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.topicTypeName
        )
    ),
    defineTool(
      {
        name: "topics_list_by_resource_group",
        description: "List all Event Grid topics under a resource group.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
        operationId: "Topics_ListByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName }).strict(),
      (parsed): Promise<ListResult<Topic>> =>
        client.topicsListByResourceGroup(parsed.subscriptionId, parsed.resourceGroupName)
    ),
    defineTool(
      {
        name: "topics_delete",
        description: "Delete an existing Event Grid topic.",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_Delete",
      },
      z.object({ subscriptionId, resourceGroupName, topicName }).strict(),
      async (parsed): Promise<string> => {
        await client.topicsDelete(parsed.subscriptionId, parsed.resourceGroupName, parsed.topicName);
        return "deleted";
      }
    ),
    defineTool(
      {
        name: "topics_get",
        description: "Get the properties of an Event Grid topic.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_Get",
      },
      z.object({ subscriptionId, resourceGroupName, topicName }).strict(),
      (parsed): Promise<Topic> => client.topicsGet(parsed.subscriptionId, parsed.resourceGroupName, parsed.topicName)
    ),
    defineTool(
      {
        name: "topics_update",
        description: "Asynchronously update an Event Grid topic with the specified parameters.",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_Update",
      },
      z.object({ subscriptionId, resourceGroupName, topicName, body: topicUpdateSchema }).strict(),
      (parsed): Promise<Topic> =>
        client.topicsUpdate(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.topicName,
          parsed.body as TopicUpdateParameters
        )
    ),
    defineTool(
      {
        name: "topics_create_or_update",
        description: "Asynchronously create a new Event Grid topic or update an existing one.",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, topicName, body: topicSchema }).strict(),
      (parsed): Promise<Topic> =>
        client.topicsCreateOrUpdate(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.topicName,
          parsed.body as Topic
        )
    ),
    defineTool(
      {
        name: "topics_list_shared_access_keys",
        description: "List the two shared access keys used to publish to a topic.",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
        operationId: "Topics_ListSharedAccessKeys",
      },
      z.object({ subscriptionId, resourceGroupName, topicName }).strict(),
      (parsed): Promise<TopicSharedAccessKeys> =>
        client.topicsListSharedAccessKeys(parsed.subscriptionId, parsed.resourceGroupName, parsed.topicName)
    ),
    defineTool(
      {
        name: "topics_regenerate_key",
        description: "Regenerate a shared access key for an Event Grid topic.",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
        operationId: "Topics_RegenerateKey",
      },
      z.object({ subscriptionId, resourceGroupName, topicName, body: regenerateKeySchema }).strict(),
      (parsed): Promise<TopicSharedAccessKeys> =>
        client.topicsRegenerateKey(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.topicName,
          parsed.body as TopicRegenerateKeyRequest
        )
    ),
    defineTool(
      {
        name: "event_subscriptions_list_by_resource",
        description: "List all event subscriptions created for a specific resource.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
        operationId: "EventSubscriptions_ListByResource",
      },
      z.object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName }).strict(),
      (parsed): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListByResource(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.providerNamespace,
          parsed.resourceTypeName,
          parsed.resourceName
        )
    ),
    defineTool(
      {
        name: "topics_list_event_types",
        description: "List the event types for a topic.",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
        operationId: "Topics_ListEventTypes",
      },
      z.object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName }).strict(),
      (parsed): Promise<ListResult<EventType>> =>
        client.topicsListEventTypes(
          parsed.subscriptionId,
          parsed.resourceGroupName,
          parsed.providerNamespace,
          parsed.resourceTypeName,
          parsed.resourceName
        )
    ),
    defineTool(
      {
        name: "event_subscriptions_delete",
        description: "Delete an existing event subscription for a scope.",
        method: "DELETE",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_Delete",
      },
      z.object({ scope, eventSubscriptionName }).strict(),
      async (parsed): Promise<string> => {
        await client.eventSubscriptionsDelete(parsed.scope, parsed.eventSubscriptionName);
        return "deleted";
      }
    ),
    defineTool(
      {
        name: "event_subscriptions_get",
        description: "Get the properties of an event subscription.",
        method: "GET",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_Get",
      },
      z.object({ scope, eventSubscriptionName }).strict(),
      (parsed): Promise<EventSubscription> =>
        client.eventSubscriptionsGet(parsed.scope, parsed.eventSubscriptionName)
    ),
    defineTool(
      {
        name: "event_subscriptions_update",
        description: "Asynchronously update an existing event subscription.",
        method: "PATCH",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_Update",
      },
      z.object({ scope, eventSubscriptionName, body: eventSubscriptionUpdateSchema }).strict(),
      (parsed): Promise<EventSubscription> =>
        client.eventSubscriptionsUpdate(
          parsed.scope,
          parsed.eventSubscriptionName,
          parsed.body as EventSubscriptionUpdateParameters
        )
    ),
    defineTool(
      {
        name: "event_subscriptions_create_or_update",
        description: "Asynchronously create or update an event subscription for a scope.",
        method: "PUT",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_CreateOrUpdate",
      },
      z.object({ scope, eventSubscriptionName, body: eventSubscriptionSchema }).strict(),
      (parsed): Promise<EventSubscription> =>
        client.eventSubscriptionsCreateOrUpdate(
          parsed.scope,
          parsed.eventSubscriptionName,
          parsed.body as EventSubscription
        )
    ),
    defineTool(
      {
        name: "event_subscriptions_get_full_url",
        description: "Get the full endpoint URL of an event subscription.",
        method: "POST",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
        operationId: "EventSubscriptions_GetFullUrl",
      },
      z.object({ scope, eventSubscriptionName }).strict(),
      (parsed): Promise<EventSubscriptionFullUrl> =>
        client.eventSubscriptionsGetFullUrl(parsed.scope, parsed.eventSubscriptionName)
    ),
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

export type { ClientOptions, RequestOptions };
