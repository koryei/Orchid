import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Domain,
  type DomainRegenerateKeyRequest,
  type DomainSharedAccessKeys,
  type DomainTopic,
  type DomainTopicsListResult,
  type DomainUpdateParameters,
  type DomainsListResult,
  type EventSubscription,
  type EventSubscriptionFullUrl,
  type EventSubscriptionUpdateParameters,
  type EventSubscriptionsListResult,
  type EventTypesListResult,
  type OperationsListResult,
  type Topic,
  type TopicRegenerateKeyRequest,
  type TopicSharedAccessKeys,
  type TopicTypeInfo,
  type TopicTypesListResult,
  type TopicUpdateParameters,
  type TopicsListResult,
} from "./client";
import { assertNoPrototypePollution, assertPayloadSize, scrubSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Event Grid RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2019-02-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const PROVIDER = "/providers/Microsoft.EventGrid";
const SUBSCRIPTION_PROVIDER = `/subscriptions/{subscriptionId}${PROVIDER}`;
const GROUP_PROVIDER = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER}`;
const TOPIC_TYPES = `${PROVIDER}/topicTypes`;
const TOPIC_TYPE = `${TOPIC_TYPES}/{topicTypeName}`;
const DOMAIN = `${GROUP_PROVIDER}/domains/{domainName}`;
const DOMAIN_TOPIC = `${DOMAIN}/topics/{domainTopicName}`;
const TOPIC = `${GROUP_PROVIDER}/topics/{topicName}`;
const RESOURCE_PROVIDER = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}${PROVIDER}`;
const SCOPED = "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";

/** Longest free-text value accepted by any MCP schema. */
const MAX_TEXT = 1_024;
/** Longest single ARM resource name accepted by any MCP schema. */
const MAX_NAME = 256;
/** Longest ARM scope path accepted by any MCP schema. */
const MAX_SCOPE = 2_048;
/** Largest accepted collection in an MCP payload. */
const MAX_COLLECTION = 100;

/** Traversal separators, encoded dots/slashes, and control characters. */
const TRAVERSAL = /\.\.|%2e|%2f|%5c|[\\/\u0000-\u001f\u007f]/i;
/** Keys that would rewrite the prototype chain of a merged object. */
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function hasForbiddenKeys(value: Record<string, unknown>): boolean {
  return Object.keys(value).some((key) => FORBIDDEN_KEYS.has(key));
}

/** Bounded single path segment that cannot escape its template slot. */
const segment = (label: string) =>
  z
    .string()
    .min(1)
    .max(MAX_NAME)
    .describe(label)
    .refine((value) => !TRAVERSAL.test(value), {
      message: `${label} must not contain traversal sequences, separators, or control characters`,
    });

const apiVersion = z
  .string()
  .min(1)
  .max(64)
  .optional()
  .describe("Client API version query parameter, e.g. 2019-02-01-preview");
const filter = z
  .string()
  .max(MAX_TEXT)
  .optional()
  .describe("OData filter expression used to narrow the results");
const top = z.number().int().positive().max(1_000).optional().describe("Maximum number of results to return");
const label = z.string().max(MAX_NAME).optional().describe("Label used to filter event subscription results");
const subscriptionId = segment("The Microsoft Azure subscription ID");
const resourceGroupName = segment("The name of the resource group within the subscription");
const location = segment("Name of the Azure location, e.g. westus2");
const topicTypeName = segment("Name of the topic type, e.g. Microsoft.Storage.StorageAccounts");
const domainName = segment("Name of the Event Grid domain");
const domainTopicName = segment("Name of the domain topic");
const topicName = segment("Name of the Event Grid topic");
const eventSubscriptionName = segment("Name of the event subscription (3-64 characters)").pipe(
  z.string().min(3).max(64)
);
const scope = z
  .string()
  .min(1)
  .max(MAX_SCOPE)
  .describe(
    "Scope of the event subscription: a subscription, resource group, resource or Event Grid topic path without the leading slash"
  )
  .refine(
    (value) => {
      const trimmed = value.replace(/^\/+|\/+$/g, "");
      if (!trimmed || /\\|[\u0000-\u001f\u007f]|%2e|%2f|%5c/i.test(trimmed)) {
        return false;
      }
      return trimmed
        .split("/")
        .every((part) => part.length > 0 && part.length <= MAX_NAME && part !== "." && part !== "..");
    },
    { message: "scope must be a safe ARM resource path without traversal segments" }
  );
const providerNamespace = segment("Namespace of the resource provider of the topic");
const resourceTypeName = segment("Resource type of the topic");
const resourceName = segment("Name of the topic resource");
const tags = z
  .record(z.string().max(MAX_NAME))
  .describe("ARM resource tags")
  .refine((value) => Object.keys(value).length <= 50 && !hasForbiddenKeys(value), {
    message: "tags must not contain prototype-polluting keys and may hold at most 50 entries",
  });
const keyName = (resource: string) =>
  z
    .string()
    .min(1)
    .max(64)
    .describe(`Key name of the ${resource} to regenerate (key1 or key2)`);

const inputSchemaMapping = z
  .object({
    inputSchemaMappingType: z.literal("Json").optional().describe("Type of the custom mapping"),
    properties: z
      .object({
        dataVersion: z
          .object({ sourceField: z.string().max(MAX_NAME).optional(), defaultValue: z.string().max(MAX_TEXT).optional() })
          .strict()
          .optional(),
        eventTime: z.object({ sourceField: z.string().max(MAX_NAME).optional() }).strict().optional(),
        eventType: z
          .object({ sourceField: z.string().max(MAX_NAME).optional(), defaultValue: z.string().max(MAX_TEXT).optional() })
          .strict()
          .optional(),
        id: z.object({ sourceField: z.string().max(MAX_NAME).optional() }).strict().optional(),
        subject: z
          .object({ sourceField: z.string().max(MAX_NAME).optional(), defaultValue: z.string().max(MAX_TEXT).optional() })
          .strict()
          .optional(),
        topic: z.object({ sourceField: z.string().max(MAX_NAME).optional() }).strict().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const resourceProperties = z
  .object({
    endpoint: z.string().max(MAX_TEXT).optional().describe("Endpoint for the resource"),
    inputSchema: z
      .enum(["EventGridSchema", "CustomEventSchema", "CloudEventV01Schema"])
      .optional()
      .describe("Format expected for incoming events"),
    inputSchemaMapping: inputSchemaMapping.optional(),
    provisioningState: z
      .enum(["Creating", "Updating", "Deleting", "Succeeded", "Canceled", "Failed"])
      .optional()
      .describe("Provisioning state of the resource"),
  })
  .strict();

const topicBody = z
  .object({
    location: z.string().min(1).max(MAX_NAME).describe("Location of the resource"),
    tags: tags.optional(),
    properties: resourceProperties.optional(),
  })
  .strict()
  .describe("The Event Grid topic definition");

const topicUpdateBody = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("Properties to update on the topic");

const domainBody = z
  .object({
    location: z.string().min(1).max(MAX_NAME).describe("Location of the resource"),
    tags: tags.optional(),
    properties: resourceProperties.optional(),
  })
  .strict()
  .describe("The Event Grid domain definition");

const domainUpdateBody = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("Properties to update on the domain");

const advancedFilter = z
  .object({
    key: z.string().max(MAX_NAME).optional().describe("Field of the event used for filtering"),
    operatorType: z
      .enum([
        "NumberIn",
        "NumberNotIn",
        "NumberLessThan",
        "NumberGreaterThan",
        "NumberLessThanOrEquals",
        "NumberGreaterThanOrEquals",
        "BoolEquals",
        "StringIn",
        "StringNotIn",
        "StringBeginsWith",
        "StringEndsWith",
        "StringContains",
      ])
      .describe("Operator used for filtering"),
    value: z.union([z.string().max(MAX_TEXT), z.number(), z.boolean()]).optional().describe("Single comparison value"),
    values: z
      .array(z.union([z.string().max(MAX_TEXT), z.number()]))
      .max(MAX_COLLECTION)
      .optional()
      .describe("Set of comparison values"),
  })
  .strict();

const eventSubscriptionFilter = z
  .object({
    advancedFilters: z.array(advancedFilter).max(MAX_COLLECTION).optional(),
    includedEventTypes: z.array(z.string().max(MAX_NAME)).max(MAX_COLLECTION).optional(),
    isSubjectCaseSensitive: z.boolean().optional(),
    subjectBeginsWith: z.string().max(MAX_TEXT).optional(),
    subjectEndsWith: z.string().max(MAX_TEXT).optional(),
  })
  .strict();

const retryPolicy = z
  .object({
    eventTimeToLiveInMinutes: z.number().int().optional(),
    maxDeliveryAttempts: z.number().int().optional(),
  })
  .strict();

const destination = z
  .object({
    endpointType: z.enum(["WebHook", "EventHub", "StorageQueue", "HybridConnection", "ServiceBusQueue"]),
    properties: z
      .object({
        endpointUrl: z.string().max(MAX_TEXT).optional(),
        queueName: z.string().max(MAX_NAME).optional(),
        resourceId: z.string().max(MAX_TEXT).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const deadLetterDestination = z
  .object({
    endpointType: z.literal("StorageBlob"),
    properties: z
      .object({ blobContainerName: z.string().max(MAX_NAME).optional(), resourceId: z.string().max(MAX_TEXT).optional() })
      .strict()
      .optional(),
  })
  .strict();

const eventDeliverySchema = z.enum(["EventGridSchema", "CloudEventV01Schema", "CustomInputSchema"]);

const eventSubscriptionBody = z
  .object({
    properties: z
      .object({
        deadLetterDestination: deadLetterDestination.optional(),
        destination: destination.optional(),
        eventDeliverySchema: eventDeliverySchema.optional(),
        expirationTimeUtc: z.string().max(64).optional(),
        filter: eventSubscriptionFilter.optional(),
        labels: z.array(z.string().max(MAX_NAME)).max(20).optional(),
        retryPolicy: retryPolicy.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Event subscription properties containing destination and filter information");

const eventSubscriptionUpdateBody = z
  .object({
    deadLetterDestination: deadLetterDestination.optional(),
    destination: destination.optional(),
    eventDeliverySchema: eventDeliverySchema.optional(),
    expirationTimeUtc: z.string().max(64).optional(),
    filter: eventSubscriptionFilter.optional(),
    labels: z.array(z.string().max(MAX_NAME)).max(20).optional(),
    retryPolicy: retryPolicy.optional(),
  })
  .strict()
  .describe("Updated event subscription information");

const listQuery = { apiVersion, filter, top, label } as const;
const simpleListQuery = { apiVersion, filter, top } as const;
const domainParams = { subscriptionId, resourceGroupName, domainName, apiVersion } as const;
const topicParams = { subscriptionId, resourceGroupName, topicName, apiVersion } as const;
const scopedParams = { scope, eventSubscriptionName, apiVersion } as const;

const emptySchema = z.object({ apiVersion }).strict();
const topicTypeSchema = z.object({ topicTypeName, apiVersion }).strict();
const subscriptionListSchema = z.object({ subscriptionId, ...simpleListQuery }).strict();
const subscriptionEventSubscriptionListSchema = z.object({ subscriptionId, ...listQuery }).strict();
const groupListSchema = z.object({ subscriptionId, resourceGroupName, ...simpleListQuery }).strict();
const groupEventSubscriptionListSchema = z.object({ subscriptionId, resourceGroupName, ...listQuery }).strict();
const regionalSchema = z.object({ subscriptionId, location, ...listQuery }).strict();
const regionalForTopicTypeSchema = z.object({ subscriptionId, location, topicTypeName, ...listQuery }).strict();
const subscriptionForTopicTypeSchema = z.object({ subscriptionId, topicTypeName, ...listQuery }).strict();
const groupRegionalSchema = z.object({ subscriptionId, resourceGroupName, location, ...listQuery }).strict();
const groupRegionalForTopicTypeSchema = z
  .object({ subscriptionId, resourceGroupName, location, topicTypeName, ...listQuery })
  .strict();
const groupForTopicTypeSchema = z.object({ subscriptionId, resourceGroupName, topicTypeName, ...listQuery }).strict();
const domainSchema = z.object({ ...domainParams }).strict();
const domainListSchema = z.object({ ...domainParams, filter, top }).strict();
const domainTopicSchema = z.object({ ...domainParams, domainTopicName }).strict();
const domainTopicSubscriptionSchema = z
  .object({ subscriptionId, resourceGroupName, domainName, topicName, ...listQuery })
  .strict();
const domainUpdateSchema = z.object({ ...domainParams, body: domainUpdateBody }).strict();
const domainCreateSchema = z.object({ ...domainParams, body: domainBody }).strict();
const domainRegenerateKeySchema = z
  .object({ ...domainParams, body: z.object({ keyName: keyName("domain") }).strict() })
  .strict();
const topicSchema = z.object({ ...topicParams }).strict();
const topicUpdateSchema = z.object({ ...topicParams, body: topicUpdateBody }).strict();
const topicCreateSchema = z.object({ ...topicParams, body: topicBody }).strict();
const topicRegenerateKeySchema = z
  .object({ ...topicParams, body: z.object({ keyName: keyName("topic") }).strict() })
  .strict();
const resourceScopedSchema = z
  .object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName, ...listQuery })
  .strict();
const providerResourceSchema = z
  .object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName, apiVersion })
  .strict();
const eventSubscriptionSchema = z.object({ ...scopedParams }).strict();
const eventSubscriptionUpdateSchema = z.object({ ...scopedParams, body: eventSubscriptionUpdateBody }).strict();
const eventSubscriptionCreateSchema = z.object({ ...scopedParams, body: eventSubscriptionBody }).strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = scrubSecrets(data);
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
  const message = scrubSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Reject oversized or prototype-polluting payloads before schema parsing. */
function guardInput(input: unknown): void {
  if (typeof input === "string") {
    assertPayloadSize(input, "tool input");
    return;
  }
  if (input === null || typeof input !== "object") {
    return;
  }
  assertPayloadSize(JSON.stringify(input), "tool input");
  assertNoPrototypePollution(input);
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    guardInput(input);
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
      description: `Lists the operations available from the Event Grid provider (GET ${PROVIDER}/operations).`,
      method: "GET",
      path: `${PROVIDER}/operations`,
      operationId: "Operations_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (p): Promise<OperationsListResult> => client.operationsList({ apiVersion: p.apiVersion })),
    },
    {
      name: "topic_types_list",
      description: `Lists all registered topic types (GET ${TOPIC_TYPES}).`,
      method: "GET",
      path: TOPIC_TYPES,
      operationId: "TopicTypes_List",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (p): Promise<TopicTypesListResult> => client.topicTypesList({ apiVersion: p.apiVersion })),
    },
    {
      name: "topic_types_get",
      description: `Gets information about a topic type (GET ${TOPIC_TYPE}).`,
      method: "GET",
      path: TOPIC_TYPE,
      operationId: "TopicTypes_Get",
      inputSchema: topicTypeSchema,
      handler: (input) =>
        run(topicTypeSchema, input, async (p): Promise<TopicTypeInfo> =>
          client.topicTypesGet({ topicTypeName: p.topicTypeName, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "topic_types_list_event_types",
      description: `Lists event types for a topic type (GET ${TOPIC_TYPE}/eventTypes).`,
      method: "GET",
      path: `${TOPIC_TYPE}/eventTypes`,
      operationId: "TopicTypes_ListEventTypes",
      inputSchema: topicTypeSchema,
      handler: (input) =>
        run(topicTypeSchema, input, async (p): Promise<EventTypesListResult> =>
          client.topicTypesListEventTypes({ topicTypeName: p.topicTypeName, apiVersion: p.apiVersion })
        ),
    },
    {
      name: "domains_list_by_subscription",
      description: `Lists the domains under an Azure subscription (GET ${SUBSCRIPTION_PROVIDER}/domains).`,
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/domains`,
      operationId: "Domains_ListBySubscription",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (p): Promise<DomainsListResult> =>
          client.domainsListBySubscription({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
          })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_subscription",
      description: `Lists all global event subscriptions under a subscription (GET ${SUBSCRIPTION_PROVIDER}/eventSubscriptions).`,
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListGlobalBySubscription",
      inputSchema: subscriptionEventSubscriptionListSchema,
      handler: (input) =>
        run(subscriptionEventSubscriptionListSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListGlobalBySubscription({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_subscription",
      description: `Lists regional event subscriptions under a subscription (GET ${SUBSCRIPTION_PROVIDER}/locations/{location}/eventSubscriptions).`,
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/locations/{location}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalBySubscription",
      inputSchema: regionalSchema,
      handler: (input) =>
        run(regionalSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListRegionalBySubscription({
            subscriptionId: p.subscriptionId,
            location: p.location,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_subscription_for_topic_type",
      description: `Lists regional event subscriptions under a subscription for a topic type (GET ${SUBSCRIPTION_PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions).`,
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
      inputSchema: regionalForTopicTypeSchema,
      handler: (input) =>
        run(regionalForTopicTypeSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListRegionalBySubscriptionForTopicType({
            subscriptionId: p.subscriptionId,
            location: p.location,
            topicTypeName: p.topicTypeName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_subscription_for_topic_type",
      description: `Lists global event subscriptions under a subscription for a topic type (GET ${SUBSCRIPTION_PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions).`,
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
      inputSchema: subscriptionForTopicTypeSchema,
      handler: (input) =>
        run(subscriptionForTopicTypeSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListGlobalBySubscriptionForTopicType({
            subscriptionId: p.subscriptionId,
            topicTypeName: p.topicTypeName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "topics_list_by_subscription",
      description: `Lists the topics under an Azure subscription (GET ${SUBSCRIPTION_PROVIDER}/topics).`,
      method: "GET",
      path: `${SUBSCRIPTION_PROVIDER}/topics`,
      operationId: "Topics_ListBySubscription",
      inputSchema: subscriptionListSchema,
      handler: (input) =>
        run(subscriptionListSchema, input, async (p): Promise<TopicsListResult> =>
          client.topicsListBySubscription({
            subscriptionId: p.subscriptionId,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
          })
        ),
    },
    {
      name: "domains_list_by_resource_group",
      description: `Lists the domains under a resource group (GET ${GROUP_PROVIDER}/domains).`,
      method: "GET",
      path: `${GROUP_PROVIDER}/domains`,
      operationId: "Domains_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, async (p): Promise<DomainsListResult> =>
          client.domainsListByResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
          })
        ),
    },
    {
      name: "domains_delete",
      description: `Deletes an existing domain (DELETE ${DOMAIN}).`,
      method: "DELETE",
      path: DOMAIN,
      operationId: "Domains_Delete",
      inputSchema: domainSchema,
      handler: (input) =>
        run(domainSchema, input, async (p): Promise<undefined> =>
          client.domainsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "domains_get",
      description: `Gets the properties of a domain (GET ${DOMAIN}).`,
      method: "GET",
      path: DOMAIN,
      operationId: "Domains_Get",
      inputSchema: domainSchema,
      handler: (input) =>
        run(domainSchema, input, async (p): Promise<Domain> =>
          client.domainsGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "domains_update",
      description: `Asynchronously updates a domain (PATCH ${DOMAIN}).`,
      method: "PATCH",
      path: DOMAIN,
      operationId: "Domains_Update",
      inputSchema: domainUpdateSchema,
      handler: (input) =>
        run(domainUpdateSchema, input, async (p): Promise<Domain> =>
          client.domainsUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            apiVersion: p.apiVersion,
            body: p.body as DomainUpdateParameters,
          })
        ),
    },
    {
      name: "domains_create_or_update",
      description: `Asynchronously creates or updates a domain (PUT ${DOMAIN}).`,
      method: "PUT",
      path: DOMAIN,
      operationId: "Domains_CreateOrUpdate",
      inputSchema: domainCreateSchema,
      handler: (input) =>
        run(domainCreateSchema, input, async (p): Promise<Domain> =>
          client.domainsCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            apiVersion: p.apiVersion,
            body: p.body as Domain,
          })
        ),
    },
    {
      name: "domains_list_shared_access_keys",
      description: `Lists the two keys used to publish to a domain (POST ${DOMAIN}/listKeys).`,
      method: "POST",
      path: `${DOMAIN}/listKeys`,
      operationId: "Domains_ListSharedAccessKeys",
      inputSchema: domainSchema,
      handler: (input) =>
        run(domainSchema, input, async (p): Promise<DomainSharedAccessKeys> =>
          client.domainsListSharedAccessKeys({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "domains_regenerate_key",
      description: `Regenerates a shared access key for a domain (POST ${DOMAIN}/regenerateKey).`,
      method: "POST",
      path: `${DOMAIN}/regenerateKey`,
      operationId: "Domains_RegenerateKey",
      inputSchema: domainRegenerateKeySchema,
      handler: (input) =>
        run(domainRegenerateKeySchema, input, async (p): Promise<DomainSharedAccessKeys> =>
          client.domainsRegenerateKey({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            apiVersion: p.apiVersion,
            body: p.body as DomainRegenerateKeyRequest,
          })
        ),
    },
    {
      name: "domain_topics_list_by_domain",
      description: `Lists the topics inside a domain (GET ${DOMAIN}/topics).`,
      method: "GET",
      path: `${DOMAIN}/topics`,
      operationId: "DomainTopics_ListByDomain",
      inputSchema: domainListSchema,
      handler: (input) =>
        run(domainListSchema, input, async (p): Promise<DomainTopicsListResult> =>
          client.domainTopicsListByDomain({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
          })
        ),
    },
    {
      name: "domain_topics_delete",
      description: `Deletes an existing domain topic (DELETE ${DOMAIN_TOPIC}).`,
      method: "DELETE",
      path: DOMAIN_TOPIC,
      operationId: "DomainTopics_Delete",
      inputSchema: domainTopicSchema,
      handler: (input) =>
        run(domainTopicSchema, input, async (p): Promise<undefined> =>
          client.domainTopicsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            domainTopicName: p.domainTopicName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "domain_topics_get",
      description: `Gets the properties of a domain topic (GET ${DOMAIN_TOPIC}).`,
      method: "GET",
      path: DOMAIN_TOPIC,
      operationId: "DomainTopics_Get",
      inputSchema: domainTopicSchema,
      handler: (input) =>
        run(domainTopicSchema, input, async (p): Promise<DomainTopic> =>
          client.domainTopicsGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            domainTopicName: p.domainTopicName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "domain_topics_create_or_update",
      description: `Asynchronously creates or updates a domain topic (PUT ${DOMAIN_TOPIC}).`,
      method: "PUT",
      path: DOMAIN_TOPIC,
      operationId: "DomainTopics_CreateOrUpdate",
      inputSchema: domainTopicSchema,
      handler: (input) =>
        run(domainTopicSchema, input, async (p): Promise<DomainTopic> =>
          client.domainTopicsCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            domainTopicName: p.domainTopicName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_list_by_domain_topic",
      description: `Lists the event subscriptions of a domain topic (GET ${DOMAIN}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions).`,
      method: "GET",
      path: `${DOMAIN}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions`,
      operationId: "EventSubscriptions_ListByDomainTopic",
      inputSchema: domainTopicSubscriptionSchema,
      handler: (input) =>
        run(domainTopicSubscriptionSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListByDomainTopic({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            domainName: p.domainName,
            topicName: p.topicName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_resource_group",
      description: `Lists global event subscriptions under a resource group (GET ${GROUP_PROVIDER}/eventSubscriptions).`,
      method: "GET",
      path: `${GROUP_PROVIDER}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListGlobalByResourceGroup",
      inputSchema: groupEventSubscriptionListSchema,
      handler: (input) =>
        run(groupEventSubscriptionListSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListGlobalByResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_resource_group",
      description: `Lists regional event subscriptions under a resource group (GET ${GROUP_PROVIDER}/locations/{location}/eventSubscriptions).`,
      method: "GET",
      path: `${GROUP_PROVIDER}/locations/{location}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalByResourceGroup",
      inputSchema: groupRegionalSchema,
      handler: (input) =>
        run(groupRegionalSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListRegionalByResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            location: p.location,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "event_subscriptions_list_regional_by_resource_group_for_topic_type",
      description: `Lists regional event subscriptions under a resource group for a topic type (GET ${GROUP_PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions).`,
      method: "GET",
      path: `${GROUP_PROVIDER}/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
      inputSchema: groupRegionalForTopicTypeSchema,
      handler: (input) =>
        run(groupRegionalForTopicTypeSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListRegionalByResourceGroupForTopicType({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            location: p.location,
            topicTypeName: p.topicTypeName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "event_subscriptions_list_global_by_resource_group_for_topic_type",
      description: `Lists global event subscriptions under a resource group for a topic type (GET ${GROUP_PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions).`,
      method: "GET",
      path: `${GROUP_PROVIDER}/topicTypes/{topicTypeName}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
      inputSchema: groupForTopicTypeSchema,
      handler: (input) =>
        run(groupForTopicTypeSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListGlobalByResourceGroupForTopicType({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            topicTypeName: p.topicTypeName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "topics_list_by_resource_group",
      description: `Lists the topics under a resource group (GET ${GROUP_PROVIDER}/topics).`,
      method: "GET",
      path: `${GROUP_PROVIDER}/topics`,
      operationId: "Topics_ListByResourceGroup",
      inputSchema: groupListSchema,
      handler: (input) =>
        run(groupListSchema, input, async (p): Promise<TopicsListResult> =>
          client.topicsListByResourceGroup({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
          })
        ),
    },
    {
      name: "topics_delete",
      description: `Deletes an existing topic (DELETE ${TOPIC}).`,
      method: "DELETE",
      path: TOPIC,
      operationId: "Topics_Delete",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (p): Promise<undefined> =>
          client.topicsDelete({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            topicName: p.topicName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "topics_get",
      description: `Gets the properties of a topic (GET ${TOPIC}).`,
      method: "GET",
      path: TOPIC,
      operationId: "Topics_Get",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (p): Promise<Topic> =>
          client.topicsGet({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            topicName: p.topicName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "topics_update",
      description: `Asynchronously updates a topic (PATCH ${TOPIC}).`,
      method: "PATCH",
      path: TOPIC,
      operationId: "Topics_Update",
      inputSchema: topicUpdateSchema,
      handler: (input) =>
        run(topicUpdateSchema, input, async (p): Promise<Topic> =>
          client.topicsUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            topicName: p.topicName,
            apiVersion: p.apiVersion,
            body: p.body as TopicUpdateParameters,
          })
        ),
    },
    {
      name: "topics_create_or_update",
      description: `Asynchronously creates a topic (PUT ${TOPIC}).`,
      method: "PUT",
      path: TOPIC,
      operationId: "Topics_CreateOrUpdate",
      inputSchema: topicCreateSchema,
      handler: (input) =>
        run(topicCreateSchema, input, async (p): Promise<Topic> =>
          client.topicsCreateOrUpdate({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            topicName: p.topicName,
            apiVersion: p.apiVersion,
            body: p.body as Topic,
          })
        ),
    },
    {
      name: "topics_list_shared_access_keys",
      description: `Lists the two keys used to publish to a topic (POST ${TOPIC}/listKeys).`,
      method: "POST",
      path: `${TOPIC}/listKeys`,
      operationId: "Topics_ListSharedAccessKeys",
      inputSchema: topicSchema,
      handler: (input) =>
        run(topicSchema, input, async (p): Promise<TopicSharedAccessKeys> =>
          client.topicsListSharedAccessKeys({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            topicName: p.topicName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "topics_regenerate_key",
      description: `Regenerates a shared access key for a topic (POST ${TOPIC}/regenerateKey).`,
      method: "POST",
      path: `${TOPIC}/regenerateKey`,
      operationId: "Topics_RegenerateKey",
      inputSchema: topicRegenerateKeySchema,
      handler: (input) =>
        run(topicRegenerateKeySchema, input, async (p): Promise<TopicSharedAccessKeys> =>
          client.topicsRegenerateKey({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            topicName: p.topicName,
            apiVersion: p.apiVersion,
            body: p.body as TopicRegenerateKeyRequest,
          })
        ),
    },
    {
      name: "event_subscriptions_list_by_resource",
      description: `Lists the event subscriptions of a resource (GET ${RESOURCE_PROVIDER}/eventSubscriptions).`,
      method: "GET",
      path: `${RESOURCE_PROVIDER}/eventSubscriptions`,
      operationId: "EventSubscriptions_ListByResource",
      inputSchema: resourceScopedSchema,
      handler: (input) =>
        run(resourceScopedSchema, input, async (p): Promise<EventSubscriptionsListResult> =>
          client.eventSubscriptionsListByResource({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            providerNamespace: p.providerNamespace,
            resourceTypeName: p.resourceTypeName,
            resourceName: p.resourceName,
            apiVersion: p.apiVersion,
            filter: p.filter,
            top: p.top,
            label: p.label,
          })
        ),
    },
    {
      name: "topics_list_event_types",
      description: `Lists event types for a topic (GET ${RESOURCE_PROVIDER}/eventTypes).`,
      method: "GET",
      path: `${RESOURCE_PROVIDER}/eventTypes`,
      operationId: "Topics_ListEventTypes",
      inputSchema: providerResourceSchema,
      handler: (input) =>
        run(providerResourceSchema, input, async (p): Promise<EventTypesListResult> =>
          client.topicsListEventTypes({
            subscriptionId: p.subscriptionId,
            resourceGroupName: p.resourceGroupName,
            providerNamespace: p.providerNamespace,
            resourceTypeName: p.resourceTypeName,
            resourceName: p.resourceName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_delete",
      description: `Deletes an existing event subscription (DELETE ${SCOPED}).`,
      method: "DELETE",
      path: SCOPED,
      operationId: "EventSubscriptions_Delete",
      inputSchema: eventSubscriptionSchema,
      handler: (input) =>
        run(eventSubscriptionSchema, input, async (p): Promise<undefined> =>
          client.eventSubscriptionsDelete({
            scope: p.scope,
            eventSubscriptionName: p.eventSubscriptionName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_get",
      description: `Gets the properties of an event subscription (GET ${SCOPED}).`,
      method: "GET",
      path: SCOPED,
      operationId: "EventSubscriptions_Get",
      inputSchema: eventSubscriptionSchema,
      handler: (input) =>
        run(eventSubscriptionSchema, input, async (p): Promise<EventSubscription> =>
          client.eventSubscriptionsGet({
            scope: p.scope,
            eventSubscriptionName: p.eventSubscriptionName,
            apiVersion: p.apiVersion,
          })
        ),
    },
    {
      name: "event_subscriptions_update",
      description: `Asynchronously updates an existing event subscription (PATCH ${SCOPED}).`,
      method: "PATCH",
      path: SCOPED,
      operationId: "EventSubscriptions_Update",
      inputSchema: eventSubscriptionUpdateSchema,
      handler: (input) =>
        run(eventSubscriptionUpdateSchema, input, async (p): Promise<EventSubscription> =>
          client.eventSubscriptionsUpdate({
            scope: p.scope,
            eventSubscriptionName: p.eventSubscriptionName,
            apiVersion: p.apiVersion,
            body: p.body as EventSubscriptionUpdateParameters,
          })
        ),
    },
    {
      name: "event_subscriptions_create_or_update",
      description: `Creates or updates an event subscription for a scope (PUT ${SCOPED}).`,
      method: "PUT",
      path: SCOPED,
      operationId: "EventSubscriptions_CreateOrUpdate",
      inputSchema: eventSubscriptionCreateSchema,
      handler: (input) =>
        run(eventSubscriptionCreateSchema, input, async (p): Promise<EventSubscription> =>
          client.eventSubscriptionsCreateOrUpdate({
            scope: p.scope,
            eventSubscriptionName: p.eventSubscriptionName,
            apiVersion: p.apiVersion,
            body: p.body as EventSubscription,
          })
        ),
    },
    {
      name: "event_subscriptions_get_full_url",
      description: `Gets the full endpoint URL of an event subscription (POST ${SCOPED}/getFullUrl).`,
      method: "POST",
      path: `${SCOPED}/getFullUrl`,
      operationId: "EventSubscriptions_GetFullUrl",
      inputSchema: eventSubscriptionSchema,
      handler: (input) =>
        run(eventSubscriptionSchema, input, async (p): Promise<EventSubscriptionFullUrl> =>
          client.eventSubscriptionsGetFullUrl({
            scope: p.scope,
            eventSubscriptionName: p.eventSubscriptionName,
            apiVersion: p.apiVersion,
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
        return { content: [{ type: "text", text: `Unknown tool: ${scrubSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
