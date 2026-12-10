import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EventSubscription,
  type EventSubscriptionFullUrl,
  type EventSubscriptionsListResult,
  type EventTypesListResult,
  type Operation,
  type Topic,
  type TopicSharedAccessKeys,
  type TopicTypeInfo,
  type TopicTypesListResult,
  type TopicsListResult,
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

/** Semantic MCP server exposing every operation of the EventGrid management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2017-06-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-06-15-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group within the user's subscription");

const topicNameSchema = z.string().min(1).describe("Name of the EventGrid topic");

const topicTypeNameSchema = z
  .string()
  .min(1)
  .describe("Name of the topic type, e.g. Microsoft.Storage.StorageAccounts");

const locationSchema = z.string().min(1).describe("Name of the Azure location, e.g. westus2");

const scopeSchema = z
  .string()
  .min(1)
  .describe(
    "The scope of the event subscription: a subscription, resource group, top level resource or EventGrid topic ARM id"
  );

const eventSubscriptionNameSchema = z.string().min(1).describe("Name of the event subscription");

const destinationPropertiesSchema = z
  .object({
    endpointBaseUrl: z.string().optional(),
    endpointUrl: z.string().optional(),
  })
  .strict();

const destinationSchema = z
  .object({
    endpointType: z.enum(["WebHook"]).optional(),
    properties: destinationPropertiesSchema.optional(),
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

const topicPropertiesSchema = z
  .object({
    endpoint: z.string().optional(),
    provisioningState: z
      .enum(["Creating", "Updating", "Deleting", "Succeeded", "Canceled", "Failed"])
      .optional(),
  })
  .strict();

const topicBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string(),
    tags: z.record(z.string()).optional(),
    properties: topicPropertiesSchema.optional(),
  })
  .strict()
  .describe("Topic information");

const eventSubscriptionPropertiesSchema = z
  .object({
    destination: destinationSchema.optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string()).optional(),
    provisioningState: z
      .enum(["Creating", "Updating", "Deleting", "Succeeded", "Canceled", "Failed"])
      .optional(),
    topic: z.string().optional(),
  })
  .strict();

const eventSubscriptionBodySchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: eventSubscriptionPropertiesSchema.optional(),
  })
  .strict()
  .describe("Event subscription properties containing the destination and filter information");

const eventSubscriptionUpdateBodySchema = z
  .object({
    destination: destinationSchema.optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string()).optional(),
  })
  .strict()
  .describe("Updated event subscription information");

const regenerateKeyBodySchema = z
  .object({ keyName: z.string().min(1).describe("Key name to regenerate key1 or key2") })
  .strict()
  .describe("Request body to regenerate key");

const emptySchema = z.object({ apiVersion: apiVersionSchema }).strict();
const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();
const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const topicSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    topicName: topicNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();
const eventSubscriptionSchema = z
  .object({
    scope: scopeSchema,
    eventSubscriptionName: eventSubscriptionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
      description:
        "List the available operations supported by the Microsoft.EventGrid resource provider from GET /providers/Microsoft.EventGrid/operations.",
      method: "GET",
      path: "/providers/Microsoft.EventGrid/operations",
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<{ value?: readonly Operation[] }> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topic_types_list",
      description:
        "List all registered topic types from GET /providers/Microsoft.EventGrid/topicTypes.",
      method: "GET",
      path: "/providers/Microsoft.EventGrid/topicTypes",
      operationId: "TopicTypes_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (parsed): Promise<TopicTypesListResult> =>
          client.topicTypesList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topic_types_get",
      description:
        "Get information about a topic type from GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}.",
      method: "GET",
      path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}",
      operationId: "TopicTypes_Get",
      inputSchema: z
        .object({ topicTypeName: topicTypeNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ topicTypeName: topicTypeNameSchema, apiVersion: apiVersionSchema }).strict(),
          input,
          async (parsed): Promise<TopicTypeInfo> =>
            client.topicTypesGet({
              topicTypeName: parsed.topicTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "topic_types_list_event_types",
      description:
        "List event types for a topic type from GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes.",
      method: "GET",
      path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
      operationId: "TopicTypes_ListEventTypes",
      inputSchema: z
        .object({ topicTypeName: topicTypeNameSchema, apiVersion: apiVersionSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ topicTypeName: topicTypeNameSchema, apiVersion: apiVersionSchema }).strict(),
          input,
          async (parsed): Promise<EventTypesListResult> =>
            client.topicTypesListEventTypes({
              topicTypeName: parsed.topicTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_subscription",
      description:
        "List all aggregated global event subscriptions under a specific Azure subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
      operationId: "EventSubscriptions_ListGlobalBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListGlobalBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_subscription",
      description:
        "List all event subscriptions from the given location under a specific Azure subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      operationId: "EventSubscriptions_ListRegionalBySubscription",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          location: locationSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              location: locationSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscriptionsListResult> =>
            client.eventSubscriptionsListRegionalBySubscription({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_subscription_for_topic_type",
      description:
        "List all event subscriptions from the given location under a specific Azure subscription and topic type from GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          location: locationSchema,
          topicTypeName: topicTypeNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              location: locationSchema,
              topicTypeName: topicTypeNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscriptionsListResult> =>
            client.eventSubscriptionsListRegionalBySubscriptionForTopicType({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              topicTypeName: parsed.topicTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_subscription_for_topic_type",
      description:
        "List all global event subscriptions under an Azure subscription for a topic type from GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          topicTypeName: topicTypeNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              topicTypeName: topicTypeNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscriptionsListResult> =>
            client.eventSubscriptionsListGlobalBySubscriptionForTopicType({
              subscriptionId: parsed.subscriptionId,
              topicTypeName: parsed.topicTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "topics_list_by_subscription",
      description:
        "List all the topics under an Azure subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
      operationId: "Topics_ListBySubscription",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<TopicsListResult> =>
          client.topicsListBySubscription({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_resource_group",
      description:
        "List all global event subscriptions under a specific Azure subscription and resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
      operationId: "EventSubscriptions_ListGlobalByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListGlobalByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_resource_group",
      description:
        "List all event subscriptions from the given location under a specific Azure subscription and resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
      operationId: "EventSubscriptions_ListRegionalByResourceGroup",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          location: locationSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              location: locationSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscriptionsListResult> =>
            client.eventSubscriptionsListRegionalByResourceGroup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_resource_group_for_topic_type",
      description:
        "List all event subscriptions from the given location under a specific Azure subscription, resource group and topic type from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
      operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          location: locationSchema,
          topicTypeName: topicTypeNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              location: locationSchema,
              topicTypeName: topicTypeNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscriptionsListResult> =>
            client.eventSubscriptionsListRegionalByResourceGroupForTopicType({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              topicTypeName: parsed.topicTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_resource_group_for_topic_type",
      description:
        "List all global event subscriptions under a resource group for a specific topic type from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
      operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          topicTypeName: topicTypeNameSchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              topicTypeName: topicTypeNameSchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscriptionsListResult> =>
            client.eventSubscriptionsListGlobalByResourceGroupForTopicType({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              topicTypeName: parsed.topicTypeName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "topics_list_by_resource_group",
      description:
        "List all the topics under a resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
      operationId: "Topics_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<TopicsListResult> =>
          client.topicsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "topics_delete",
      description:
        "Delete an existing topic from DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}.",
      method: "DELETE",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      operationId: "Topics_Delete",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (parsed): Promise<void> =>
          client.topicsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            topicName: parsed.topicName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "topics_get",
      description:
        "Get properties of a topic from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      operationId: "Topics_Get",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (parsed): Promise<Topic> =>
          client.topicsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            topicName: parsed.topicName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "topics_create_or_update",
      description:
        "Asynchronously create a new topic with the specified parameters from PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}.",
      method: "PUT",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
      operationId: "Topics_CreateOrUpdate",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          topicName: topicNameSchema,
          body: topicBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              topicName: topicNameSchema,
              body: topicBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<Topic> =>
            client.topicsCreateOrUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              topicName: parsed.topicName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "topics_list_shared_access_keys",
      description:
        "List the two keys used to publish to a topic from POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
      operationId: "Topics_ListSharedAccessKeys",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (parsed): Promise<TopicSharedAccessKeys> =>
          client.topicsListSharedAccessKeys({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            topicName: parsed.topicName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "topics_regenerate_key",
      description:
        "Regenerate a shared access key for a topic from POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
      operationId: "Topics_RegenerateKey",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          topicName: topicNameSchema,
          body: regenerateKeyBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              topicName: topicNameSchema,
              body: regenerateKeyBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<TopicSharedAccessKeys> =>
            client.topicsRegenerateKey({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              topicName: parsed.topicName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_list_by_resource",
      description:
        "List all event subscriptions created for a specific topic from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
      operationId: "EventSubscriptions_ListByResource",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          providerNamespace: z.string().min(1).describe("Namespace of the provider of the topic"),
          resourceTypeName: z.string().min(1).describe("Name of the resource type"),
          resourceName: z.string().min(1).describe("Name of the resource"),
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              providerNamespace: z.string().min(1).describe("Namespace of the provider of the topic"),
              resourceTypeName: z.string().min(1).describe("Name of the resource type"),
              resourceName: z.string().min(1).describe("Name of the resource"),
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscriptionsListResult> =>
            client.eventSubscriptionsListByResource({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              providerNamespace: parsed.providerNamespace,
              resourceTypeName: parsed.resourceTypeName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "topics_list_event_types",
      description:
        "List event types for a topic from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
      operationId: "Topics_ListEventTypes",
      inputSchema: z
        .object({
          subscriptionId: subscriptionIdSchema,
          resourceGroupName: resourceGroupNameSchema,
          providerNamespace: z.string().min(1).describe("Namespace of the provider of the topic"),
          resourceTypeName: z.string().min(1).describe("Name of the topic type"),
          resourceName: z.string().min(1).describe("Name of the topic"),
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              subscriptionId: subscriptionIdSchema,
              resourceGroupName: resourceGroupNameSchema,
              providerNamespace: z.string().min(1).describe("Namespace of the provider of the topic"),
              resourceTypeName: z.string().min(1).describe("Name of the topic type"),
              resourceName: z.string().min(1).describe("Name of the topic"),
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventTypesListResult> =>
            client.topicsListEventTypes({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              providerNamespace: parsed.providerNamespace,
              resourceTypeName: parsed.resourceTypeName,
              resourceName: parsed.resourceName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_delete",
      description:
        "Delete an existing event subscription from DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      operationId: "EventSubscriptions_Delete",
      inputSchema: eventSubscriptionSchema,
      handler: (input) =>
        run(eventSubscriptionSchema, input, async (parsed): Promise<void> =>
          client.eventSubscriptionsDelete({
            scope: parsed.scope,
            eventSubscriptionName: parsed.eventSubscriptionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_get",
      description:
        "Get properties of an event subscription from GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      operationId: "EventSubscriptions_Get",
      inputSchema: eventSubscriptionSchema,
      handler: (input) =>
        run(eventSubscriptionSchema, input, async (parsed): Promise<EventSubscription> =>
          client.eventSubscriptionsGet({
            scope: parsed.scope,
            eventSubscriptionName: parsed.eventSubscriptionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_update",
      description:
        "Asynchronously update an existing event subscription from PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}.",
      method: "PATCH",
      path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      operationId: "EventSubscriptions_Update",
      inputSchema: z
        .object({
          scope: scopeSchema,
          eventSubscriptionName: eventSubscriptionNameSchema,
          body: eventSubscriptionUpdateBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              scope: scopeSchema,
              eventSubscriptionName: eventSubscriptionNameSchema,
              body: eventSubscriptionUpdateBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscription> =>
            client.eventSubscriptionsUpdate({
              scope: parsed.scope,
              eventSubscriptionName: parsed.eventSubscriptionName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_create",
      description:
        "Asynchronously create a new event subscription to the specified scope from PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
      operationId: "EventSubscriptions_Create",
      inputSchema: z
        .object({
          scope: scopeSchema,
          eventSubscriptionName: eventSubscriptionNameSchema,
          body: eventSubscriptionBodySchema,
          apiVersion: apiVersionSchema,
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              scope: scopeSchema,
              eventSubscriptionName: eventSubscriptionNameSchema,
              body: eventSubscriptionBodySchema,
              apiVersion: apiVersionSchema,
            })
            .strict(),
          input,
          async (parsed): Promise<EventSubscription> =>
            client.eventSubscriptionsCreate({
              scope: parsed.scope,
              eventSubscriptionName: parsed.eventSubscriptionName,
              body: parsed.body,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "event_subscriptions_get_full_url",
      description:
        "Get the full endpoint URL for an event subscription from POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl.",
      method: "POST",
      path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
      operationId: "EventSubscriptions_GetFullUrl",
      inputSchema: eventSubscriptionSchema,
      handler: (input) =>
        run(eventSubscriptionSchema, input, async (parsed): Promise<EventSubscriptionFullUrl> =>
          client.eventSubscriptionsGetFullUrl({
            scope: parsed.scope,
            eventSubscriptionName: parsed.eventSubscriptionName,
            apiVersion: parsed.apiVersion,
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

export type { ClientOptions };
