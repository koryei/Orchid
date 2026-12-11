import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EventSubscription,
  type EventSubscriptionFullUrl,
  type EventSubscriptionsListResult,
  type EventTypesListResult,
  type OperationsListResult,
  type Topic,
  type TopicSharedAccessKeys,
  type TopicTypeInfo,
  type TopicTypesListResult,
  type TopicsListResult,
} from "./client";
import { MAX_DEPTH, MAX_NODES, MAX_PARAM_LENGTH, assertSafeStructure, redactSecrets } from "./security";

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

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2017-09-15-preview-swagger";
const SERVER_VERSION = "0.0.1";

/**
 * Bounded, injection-resistant string schema.
 * Rejects control characters (CRLF / NUL), path traversal markers, oversize
 * values and absolute URLs before the value can reach a URL or a header.
 */
const SAFE_TEXT = /^(?!.*(?:\.\.|%2e|%2f|%5c|[\u0000-\u001f\u007f]))[^\\]*$/i;
const SCHEME_PREFIX = /^[a-z][a-z0-9+.-]*:/i;

function safeText(label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .regex(SAFE_TEXT, `${label} contains forbidden characters`)
    .refine((value) => !SCHEME_PREFIX.test(value) && !value.startsWith("//"), {
      message: `${label} must not be an absolute URL`,
    });
}

/**
 * Bounded JSON schema for opaque request-body properties: depth and node
 * limits stop deep-nesting denial of service, and the key guard stops
 * prototype pollution through `__proto__` / `constructor` / `prototype`.
 */
function boundedJson(label: string): z.ZodType<Record<string, unknown> | undefined> {
  const guardedValue = z.unknown().superRefine((value, ctx) => {
    try {
      assertSafeStructure(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `${label}: ${error instanceof Error ? error.message : "invalid structure"}`,
      });
    }
  });
  return guardedValue.optional() as unknown as z.ZodType<Record<string, unknown> | undefined>;
}

/**
 * Attach the structural guard (prototype pollution, cycles, depth, size) to an
 * object schema while keeping the schema type so callers can keep composing.
 */
function guarded<T extends z.ZodTypeAny>(schema: T): T {
  return schema.superRefine((value, ctx) => {
    try {
      assertSafeStructure(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "invalid structure",
      });
    }
  }) as unknown as T;
}

const OPERATIONS_PATH = "/providers/Microsoft.EventGrid/operations";
const TOPIC_TYPES_PATH = "/providers/Microsoft.EventGrid/topicTypes";
const TOPIC_TYPE_PATH = `${TOPIC_TYPES_PATH}/{topicTypeName}`;
const TOPIC_TYPE_EVENT_TYPES_PATH = `${TOPIC_TYPE_PATH}/eventTypes`;
const SUBSCRIPTIONS = "/subscriptions/{subscriptionId}";
const EVENT_GRID = `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid`;
const TOPIC_PATH = `${EVENT_GRID}/topics/{topicName}`;
const RESOURCE_EVENT_GRID =
  `${SUBSCRIPTIONS}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}` +
  "/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid";
const SCOPE_SUBSCRIPTION_PATH = "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9A-Za-z][0-9A-Za-z.-]*$/, "Invalid api-version value")
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2017-09-15-preview");
const subscriptionIdSchema = safeText("subscriptionId").describe(
  "Subscription credentials that uniquely identify a Microsoft Azure subscription"
);
const resourceGroupNameSchema = safeText("resourceGroupName").describe(
  "The name of the resource group within the user's subscription"
);
const topicNameSchema = safeText("topicName").describe("Name of the Event Grid topic");
const topicTypeNameSchema = safeText("topicTypeName").describe(
  "Name of the topic type, e.g. Microsoft.Storage.StorageAccounts"
);
const locationSchema = safeText("location").describe("Name of the Azure location, e.g. westus2");
const providerNamespaceSchema = safeText("providerNamespace").describe(
  "Namespace of the provider of the topic, e.g. Microsoft.EventGrid"
);
const resourceTypeNameSchema = safeText("resourceTypeName").describe("Name of the resource type, e.g. topics");
const resourceNameSchema = safeText("resourceName").describe("Name of the resource, e.g. exampletopic2");
const scopeValueSchema = safeText("scope").describe(
  "The scope of the event subscription: a subscription, resource group, resource, or Event Grid topic " +
    "path such as subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}"
);
const eventSubscriptionNameSchema = safeText("eventSubscriptionName").describe("Name of the event subscription");

const tagsSchema = z
  .record(
    z
      .string()
      .min(1)
      .max(256)
      .regex(/^[^\u0000-\u001f\u007f]*$/, "tag value contains control characters")
  )
  .refine((tags) => Object.keys(tags).length <= 64, { message: "Too many tags" })
  .describe("Tags of the resource");

const destinationSchema = z
  .object({
    endpointType: z.enum(["WebHook", "EventHub"]).describe("Type of the endpoint for the destination"),
    properties: boundedJson("destination").describe("Endpoint specific destination properties"),
  })
  .strict();

const filterSchema = z
  .object({
    includedEventTypes: z
      .array(z.string().max(256))
      .max(64)
      .optional()
      .describe('Applicable event types; use ["all"] to subscribe to every event type'),
    isSubjectCaseSensitive: z
      .boolean()
      .optional()
      .describe("Compare subjectBeginsWith/subjectEndsWith in a case sensitive manner"),
    subjectBeginsWith: z.string().max(256).optional().describe("Filter events by a subject path prefix"),
    subjectEndsWith: z.string().max(256).optional().describe("Filter events by a subject path suffix"),
  })
  .strict();

const topicBodySchema = z
  .object({
    location: safeText("location").describe("Location of the resource"),
    tags: tagsSchema.optional(),
    properties: z
      .object({
        endpoint: z.string().max(2048).optional().describe("Endpoint for the topic"),
        provisioningState: z
          .enum(["Creating", "Updating", "Deleting", "Succeeded", "Canceled", "Failed"])
          .optional()
          .describe("Provisioning state of the topic"),
      })
      .strict()
      .optional(),
  })
  .strict();

const topicUpdateBodySchema = z
  .object({
    tags: tagsSchema.optional(),
  })
  .strict();

const regenerateKeyBodySchema = z
  .object({
    keyName: z
      .string()
      .regex(/^key[12]$/, "keyName must be key1 or key2")
      .describe("Key name to regenerate, key1 or key2"),
  })
  .strict();

const eventSubscriptionBodySchema = z
  .object({
    properties: z
      .object({
        destination: destinationSchema.optional(),
        filter: filterSchema.optional(),
        labels: z.array(z.string().max(256)).max(64).optional().describe("List of user defined labels"),
        topic: z.string().max(2048).optional().describe("Name of the topic of the event subscription"),
      })
      .strict()
      .optional(),
  })
  .strict();

const eventSubscriptionUpdateBodySchema = z
  .object({
    destination: destinationSchema.optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string().max(256)).max(64).optional().describe("List of user defined labels"),
  })
  .strict();

const versionOnlySchema = guarded(z.object({ apiVersion: apiVersionSchema }).strict());

const topicTypeSchema = guarded(
  z.object({ topicTypeName: topicTypeNameSchema, apiVersion: apiVersionSchema }).strict()
);

const subscriptionSchema = guarded(
  z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict()
);

const subscriptionLocationSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      location: locationSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const subscriptionLocationTopicTypeSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      location: locationSchema,
      topicTypeName: topicTypeNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const subscriptionTopicTypeSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      topicTypeName: topicTypeNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const resourceGroupSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const resourceGroupLocationSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      location: locationSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const resourceGroupLocationTopicTypeSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      location: locationSchema,
      topicTypeName: topicTypeNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const resourceGroupTopicTypeSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      topicTypeName: topicTypeNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const topicBaseSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    topicName: topicNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const topicSchema = guarded(topicBaseSchema);

const topicUpdateSchema = guarded(topicBaseSchema.extend({ body: topicUpdateBodySchema }));

const topicCreateSchema = guarded(topicBaseSchema.extend({ body: topicBodySchema }));

const topicRegenerateKeySchema = guarded(topicBaseSchema.extend({ body: regenerateKeyBodySchema }));

const resourceSchema = guarded(
  z
    .object({
      subscriptionId: subscriptionIdSchema,
      resourceGroupName: resourceGroupNameSchema,
      providerNamespace: providerNamespaceSchema,
      resourceTypeName: resourceTypeNameSchema,
      resourceName: resourceNameSchema,
      apiVersion: apiVersionSchema,
    })
    .strict()
);

const scopeBaseSchema = z
  .object({
    scope: scopeValueSchema,
    eventSubscriptionName: eventSubscriptionNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scopeSchema = guarded(scopeBaseSchema);

const scopeUpdateSchema = guarded(scopeBaseSchema.extend({ body: eventSubscriptionUpdateBodySchema }));

const scopeCreateSchema = guarded(scopeBaseSchema.extend({ body: eventSubscriptionBodySchema }));

/** Guard limits re-exported so callers can document them. */
export const MCP_INPUT_LIMITS = { MAX_DEPTH, MAX_NODES, MAX_PARAM_LENGTH } as const;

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
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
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
        "List the available operations supported by the Microsoft.EventGrid resource provider from GET " +
        `${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: versionOnlySchema,
      handler: (input) =>
        run(versionOnlySchema, input, async (parsed): Promise<OperationsListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topic_types_list",
      description: `List all registered topic types from GET ${TOPIC_TYPES_PATH}.`,
      method: "GET",
      path: TOPIC_TYPES_PATH,
      operationId: "TopicTypes_List",
      inputSchema: versionOnlySchema,
      handler: (input) =>
        run(versionOnlySchema, input, async (parsed): Promise<TopicTypesListResult> =>
          client.topicTypesList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topic_types_get",
      description: `Get information about a topic type from GET ${TOPIC_TYPE_PATH}.`,
      method: "GET",
      path: TOPIC_TYPE_PATH,
      operationId: "TopicTypes_Get",
      inputSchema: topicTypeSchema,
      handler: (input) =>
        run(topicTypeSchema, input, async (parsed): Promise<TopicTypeInfo> =>
          client.topicTypesGet({ topicTypeName: parsed.topicTypeName, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "topic_types_list_event_types",
      description: `List event types for a topic type from GET ${TOPIC_TYPE_EVENT_TYPES_PATH}.`,
      method: "GET",
      path: TOPIC_TYPE_EVENT_TYPES_PATH,
      operationId: "TopicTypes_ListEventTypes",
      inputSchema: topicTypeSchema,
      handler: (input) =>
        run(topicTypeSchema, input, async (parsed): Promise<EventTypesListResult> =>
          client.topicTypesListEventTypes({
            topicTypeName: parsed.topicTypeName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_subscription",
      description:
        "List all aggregated global event subscriptions under a specific Azure subscription from GET " +
        `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/eventSubscriptions.`,
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/eventSubscriptions`,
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
        "List all event subscriptions from the given location under a specific Azure subscription from GET " +
        `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions.`,
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalBySubscription",
      inputSchema: subscriptionLocationSchema,
      handler: (input) =>
        run(subscriptionLocationSchema, input, async (parsed): Promise<EventSubscriptionsListResult> =>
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
        "List all event subscriptions from the given location under a specific Azure subscription and topic " +
        "type from GET " +
        `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions.`,
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
      inputSchema: subscriptionLocationTopicTypeSchema,
      handler: (input) =>
        run(
          subscriptionLocationTopicTypeSchema,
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
        "List all global event subscriptions under an Azure subscription for a topic type from GET " +
        `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions.`,
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
      inputSchema: subscriptionTopicTypeSchema,
      handler: (input) =>
        run(subscriptionTopicTypeSchema, input, async (parsed): Promise<EventSubscriptionsListResult> =>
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
        "List all the topics under an Azure subscription from GET " +
        `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topics.`,
      method: "GET",
      path: `${SUBSCRIPTIONS}/providers/Microsoft.EventGrid/topics`,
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
        "List all global event subscriptions under a specific Azure subscription and resource group from GET " +
        `${EVENT_GRID}/eventSubscriptions.`,
      method: "GET",
      path: `${EVENT_GRID}/eventSubscriptions`,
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
        "List all event subscriptions from the given location under a specific Azure subscription and resource " +
        `group from GET ${EVENT_GRID}/locations/{location}/eventSubscriptions.`,
      method: "GET",
      path: `${EVENT_GRID}/locations/{location}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalByResourceGroup",
      inputSchema: resourceGroupLocationSchema,
      handler: (input) =>
        run(resourceGroupLocationSchema, input, async (parsed): Promise<EventSubscriptionsListResult> =>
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
        "List all event subscriptions from the given location under a specific Azure subscription, resource " +
        `group and topic type from GET ${EVENT_GRID}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions.`,
      method: "GET",
      path: `${EVENT_GRID}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
      inputSchema: resourceGroupLocationTopicTypeSchema,
      handler: (input) =>
        run(
          resourceGroupLocationTopicTypeSchema,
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
        "List all global event subscriptions under a resource group for a specific topic type from GET " +
        `${EVENT_GRID}/topicTypes/{topicTypeName}/eventSubscriptions.`,
      method: "GET",
      path: `${EVENT_GRID}/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
      inputSchema: resourceGroupTopicTypeSchema,
      handler: (input) =>
        run(resourceGroupTopicTypeSchema, input, async (parsed): Promise<EventSubscriptionsListResult> =>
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
      description: `List all the topics under a resource group from GET ${EVENT_GRID}/topics.`,
      method: "GET",
      path: `${EVENT_GRID}/topics`,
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
      description: `Delete an existing topic from DELETE ${TOPIC_PATH}.`,
      method: "DELETE",
      path: TOPIC_PATH,
      operationId: "Topics_Delete",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (parsed): Promise<void> => {
          await client.topicsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            topicName: parsed.topicName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "topics_get",
      description: `Get properties of a topic from GET ${TOPIC_PATH}.`,
      method: "GET",
      path: TOPIC_PATH,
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
      name: "topics_update",
      description: `Asynchronously update a topic with the specified parameters via PATCH ${TOPIC_PATH}.`,
      method: "PATCH",
      path: TOPIC_PATH,
      operationId: "Topics_Update",
      inputSchema: topicUpdateSchema,
      handler: (input) =>
        run(topicUpdateSchema, input, async (parsed): Promise<Topic> =>
          client.topicsUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            topicName: parsed.topicName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "topics_create_or_update",
      description: `Asynchronously create a new topic with the specified parameters via PUT ${TOPIC_PATH}.`,
      method: "PUT",
      path: TOPIC_PATH,
      operationId: "Topics_CreateOrUpdate",
      inputSchema: topicCreateSchema,
      handler: (input) =>
        run(topicCreateSchema, input, async (parsed): Promise<Topic> =>
          client.topicsCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            topicName: parsed.topicName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "topics_list_shared_access_keys",
      description: `List the two keys used to publish to a topic from POST ${TOPIC_PATH}/listKeys.`,
      method: "POST",
      path: `${TOPIC_PATH}/listKeys`,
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
      description: `Regenerate a shared access key for a topic via POST ${TOPIC_PATH}/regenerateKey.`,
      method: "POST",
      path: `${TOPIC_PATH}/regenerateKey`,
      operationId: "Topics_RegenerateKey",
      inputSchema: topicRegenerateKeySchema,
      handler: (input) =>
        run(topicRegenerateKeySchema, input, async (parsed): Promise<TopicSharedAccessKeys> =>
          client.topicsRegenerateKey({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            topicName: parsed.topicName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "event_subscriptions_list_by_resource",
      description:
        "List all event subscriptions that have been created for a specific topic from GET " +
        `${RESOURCE_EVENT_GRID}/eventSubscriptions.`,
      method: "GET",
      path: `${RESOURCE_EVENT_GRID}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListByResource",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed): Promise<EventSubscriptionsListResult> =>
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
      description: `List event types for a topic from GET ${RESOURCE_EVENT_GRID}/eventTypes.`,
      method: "GET",
      path: `${RESOURCE_EVENT_GRID}/eventTypes`,
      operationId: "Topics_ListEventTypes",
      inputSchema: resourceSchema,
      handler: (input) =>
        run(resourceSchema, input, async (parsed): Promise<EventTypesListResult> =>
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
      description: `Delete an existing event subscription from DELETE ${SCOPE_SUBSCRIPTION_PATH}.`,
      method: "DELETE",
      path: SCOPE_SUBSCRIPTION_PATH,
      operationId: "EventSubscriptions_Delete",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<void> => {
          await client.eventSubscriptionsDelete({
            scope: parsed.scope,
            eventSubscriptionName: parsed.eventSubscriptionName,
            apiVersion: parsed.apiVersion,
          });
        }),
    },
    {
      name: "event_subscriptions_get",
      description: `Get properties of an event subscription from GET ${SCOPE_SUBSCRIPTION_PATH}.`,
      method: "GET",
      path: SCOPE_SUBSCRIPTION_PATH,
      operationId: "EventSubscriptions_Get",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<EventSubscription> =>
          client.eventSubscriptionsGet({
            scope: parsed.scope,
            eventSubscriptionName: parsed.eventSubscriptionName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_update",
      description: `Asynchronously update an existing event subscription via PATCH ${SCOPE_SUBSCRIPTION_PATH}.`,
      method: "PATCH",
      path: SCOPE_SUBSCRIPTION_PATH,
      operationId: "EventSubscriptions_Update",
      inputSchema: scopeUpdateSchema,
      handler: (input) =>
        run(scopeUpdateSchema, input, async (parsed): Promise<EventSubscription> =>
          client.eventSubscriptionsUpdate({
            scope: parsed.scope,
            eventSubscriptionName: parsed.eventSubscriptionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "event_subscriptions_create",
      description: `Asynchronously create a new event subscription at a scope via PUT ${SCOPE_SUBSCRIPTION_PATH}.`,
      method: "PUT",
      path: SCOPE_SUBSCRIPTION_PATH,
      operationId: "EventSubscriptions_Create",
      inputSchema: scopeCreateSchema,
      handler: (input) =>
        run(scopeCreateSchema, input, async (parsed): Promise<EventSubscription> =>
          client.eventSubscriptionsCreate({
            scope: parsed.scope,
            eventSubscriptionName: parsed.eventSubscriptionName,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "event_subscriptions_get_full_url",
      description: `Get the full endpoint URL for an event subscription via POST ${SCOPE_SUBSCRIPTION_PATH}/getFullUrl.`,
      method: "POST",
      path: `${SCOPE_SUBSCRIPTION_PATH}/getFullUrl`,
      operationId: "EventSubscriptions_GetFullUrl",
      inputSchema: scopeSchema,
      handler: (input) =>
        run(scopeSchema, input, async (parsed): Promise<EventSubscriptionFullUrl> =>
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
