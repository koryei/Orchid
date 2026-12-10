import { z } from "zod";
import { boundedJson, guardedJson, inspectJson } from "./scratch";
import {
  ApiError,
  OrchidClient,
  redactSecrets,
  type ClientOptions,
  type Domain,
  type DomainTopic,
  type EventSubscription,
  type EventSubscriptionFullUrl,
  type EventType,
  type ListResult,
  type Operation,
  type SharedAccessKeys,
  type Topic,
  type TopicTypeInfo,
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

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const MAX_RESULT_CHARS = 262_144;
const MAX_PROPERTY_DEPTH = 12;
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const SEGMENT_CHARS = /^[A-Za-z0-9._-]+$/;

// --- Exact OpenAPI paths ----------------------------------------------------

const P_OPERATIONS = "/providers/Microsoft.EventGrid/operations";
const P_TOPIC_TYPES = "/providers/Microsoft.EventGrid/topicTypes";
const P_TOPIC_TYPE = "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}";
const P_TOPIC_TYPE_EVENT_TYPES = "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes";

const P_DOMAINS_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains";
const P_EVENT_SUBS_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions";
const P_EVENT_SUBS_SUB_LOC =
  "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions";
const P_EVENT_SUBS_SUB_LOC_TT =
  "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions";
const P_EVENT_SUBS_SUB_TT =
  "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions";
const P_TOPICS_SUB = "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics";

const P_DOMAINS_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains";
const P_DOMAIN =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}";
const P_DOMAIN_LIST_KEYS = `${P_DOMAIN}/listKeys`;
const P_DOMAIN_REGENERATE_KEY = `${P_DOMAIN}/regenerateKey`;
const P_DOMAIN_TOPICS = `${P_DOMAIN}/topics`;
const P_DOMAIN_TOPIC = `${P_DOMAIN_TOPICS}/{domainTopicName}`;
const P_EVENT_SUBS_DOMAIN_TOPIC = `${P_DOMAIN}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions`;

const P_EVENT_SUBS_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions";
const P_EVENT_SUBS_RG_LOC =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions";
const P_EVENT_SUBS_RG_LOC_TT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions";
const P_EVENT_SUBS_RG_TT =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions";

const P_TOPICS_RG =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics";
const P_TOPIC = `${P_TOPICS_RG}/{topicName}`;
const P_TOPIC_LIST_KEYS = `${P_TOPIC}/listKeys`;
const P_TOPIC_REGENERATE_KEY = `${P_TOPIC}/regenerateKey`;

const P_RESOURCE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}";
const P_EVENT_SUBS_BY_RESOURCE = `${P_RESOURCE}/providers/Microsoft.EventGrid/eventSubscriptions`;
const P_EVENT_TYPES_BY_RESOURCE = `${P_RESOURCE}/providers/Microsoft.EventGrid/eventTypes`;

const P_SCOPED = "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}";
const P_SCOPED_FULL_URL = `${P_SCOPED}/getFullUrl`;

// --- Shared Zod fragments --------------------------------------------------

/** Free-form JSON bag: size/depth/keys are bounded before any merge happens. */
const freeJsonBag = guardedJson(z.record(boundedJson(MAX_PROPERTY_DEPTH)));

/** Bounded, traversal-proof path segment (no separators, no `..`, no control chars). */
function pathSegment(max: number, label: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .regex(SEGMENT_CHARS, `${label} may only contain letters, digits, dot, underscore and dash`)
    .refine((value) => !value.includes(".."), `${label} must not contain path traversal sequences`);
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[A-Za-z0-9.-]+$/, "apiVersion may only contain letters, digits, dot and dash")
  .optional()
  .describe("Version of the API to be used with the client request, e.g. 2019-06-01");

const subscriptionIdSchema = pathSegment(128, "subscriptionId").describe(
  "Subscription credentials that uniquely identify a Microsoft Azure subscription"
);

const resourceGroupNameSchema = pathSegment(90, "resourceGroupName").describe(
  "The name of the resource group within the user's subscription"
);

const filterSchema = z
  .string()
  .max(1024)
  .refine((value) => !CONTROL_CHARS.test(value), "filter must not contain control characters")
  .optional()
  .describe("OData filter expression applied to the list results ($filter)");

const topSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Number of results to return per page, 1 to 100 ($top)");

const locationSchema = pathSegment(64, "location").describe("Name of the Azure location, e.g. westus2");
const topicTypeNameSchema = pathSegment(128, "topicTypeName").describe("Name of the topic type");
const domainNameSchema = pathSegment(64, "domainName").describe("Name of the Event Grid domain");
const domainTopicNameSchema = pathSegment(128, "domainTopicName").describe("Name of the domain topic");
const topicNameSchema = pathSegment(128, "topicName").describe("Name of the Event Grid topic");
const eventSubscriptionNameSchema = pathSegment(64, "eventSubscriptionName")
  .refine((value) => value.length >= 3, "eventSubscriptionName must be at least 3 characters")
  .describe("Name of the event subscription, 3 to 64 alphanumeric characters");
const scopeSchema = z
  .string()
  .min(1)
  .max(1024)
  .refine(
    (value) => !CONTROL_CHARS.test(value) && !value.includes("\\") && !value.includes(".."),
    "scope must not contain control characters, backslashes or path traversal sequences"
  )
  .describe(
    "Scope of the event subscription: a subscription, resource group, resource id or Event Grid topic id"
  );
const keyNameSchema = z.enum(["key1", "key2"]).describe("Name of the shared access key to regenerate");

const tagsSchema = guardedJson(z.record(z.string())).optional().describe("Resource tags");

const trackedResourceBodySchema = z
  .object({
    location: pathSegment(64, "location").describe("Azure location of the resource"),
    tags: tagsSchema,
    properties: freeJsonBag.optional().describe("Resource-specific properties bag"),
  })
  .strict();

const tagsUpdateBodySchema = z.object({ tags: tagsSchema }).strict();

const regenerateKeyBodySchema = z.object({ keyName: keyNameSchema }).strict();

const eventSubscriptionBodySchema = z
  .object({
    properties: z
      .object({
        destination: freeJsonBag.optional().describe("Delivery destination of the events"),
        filter: freeJsonBag.optional().describe("Filter applied to the events"),
        labels: z.array(z.string().max(256)).max(32).optional().describe("User defined labels"),
        expirationTimeUtc: z.string().max(64).optional().describe("Expiration time of the subscription"),
        retryPolicy: freeJsonBag.optional().describe("Delivery retry policy"),
        deadLetterDestination: freeJsonBag.optional().describe("Dead letter destination"),
      })
      .strict()
      .optional(),
  })
  .strict();

const eventSubscriptionUpdateBodySchema = eventSubscriptionBodySchema;

const listFields = {
  filter: filterSchema,
  top: topSchema,
  apiVersion: apiVersionSchema,
};

const subFields = { subscriptionId: subscriptionIdSchema };
const rgFields = { ...subFields, resourceGroupName: resourceGroupNameSchema };
const namedFields = { ...rgFields, apiVersion: apiVersionSchema };
const topicFields = { ...namedFields, topicName: topicNameSchema };
const domainFields = { ...namedFields, domainName: domainNameSchema };
const scopedFields = {
  scope: scopeSchema,
  eventSubscriptionName: eventSubscriptionNameSchema,
  apiVersion: apiVersionSchema,
};

const operationsListSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const topicTypesListSchema = z.object({ apiVersion: apiVersionSchema }).strict();
const topicTypeSchema = z.object({ topicTypeName: topicTypeNameSchema, apiVersion: apiVersionSchema }).strict();

const listBySubscriptionSchema = z.object({ ...subFields, ...listFields }).strict();
const listByResourceGroupSchema = z.object({ ...rgFields, ...listFields }).strict();
const listByLocationSchema = z.object({ ...subFields, location: locationSchema, ...listFields }).strict();
const listByLocationResourceGroupSchema = z
  .object({ ...rgFields, location: locationSchema, ...listFields })
  .strict();
const listByTopicTypeSchema = z.object({ ...subFields, topicTypeName: topicTypeNameSchema, ...listFields }).strict();
const listByTopicTypeResourceGroupSchema = z
  .object({ ...rgFields, topicTypeName: topicTypeNameSchema, ...listFields })
  .strict();
const listByLocationTopicTypeSchema = z
  .object({ ...subFields, location: locationSchema, topicTypeName: topicTypeNameSchema, ...listFields })
  .strict();
const listByLocationTopicTypeResourceGroupSchema = z
  .object({ ...rgFields, location: locationSchema, topicTypeName: topicTypeNameSchema, ...listFields })
  .strict();

const domainSchema = z.object({ ...domainFields }).strict();
const domainListTopicsSchema = z.object({ ...domainFields, ...listFields }).strict();
const domainTopicSchema = z.object({ ...domainFields, domainTopicName: domainTopicNameSchema }).strict();
const domainTopicEventSubsSchema = z
  .object({ ...rgFields, domainName: domainNameSchema, topicName: topicNameSchema, ...listFields })
  .strict();

const topicSchema = z.object({ ...topicFields }).strict();
const resourceScopedSchema = z
  .object({
    ...rgFields,
    providerNamespace: pathSegment(128, "providerNamespace").describe("Namespace of the resource provider"),
    resourceTypeName: pathSegment(128, "resourceTypeName").describe("Name of the resource type"),
    resourceName: pathSegment(128, "resourceName").describe("Name of the resource"),
    ...listFields,
  })
  .strict();

const scopedSchema = z.object({ ...scopedFields }).strict();

function boundedText(text: string): string {
  const redacted = redactSecrets(text);
  return redacted.length > MAX_RESULT_CHARS ? `${redacted.slice(0, MAX_RESULT_CHARS)}[truncated]` : redacted;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data) ?? "null";
  }
  return { content: [{ type: "text", text: boundedText(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: boundedText(`Invalid input: ${detail.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: boundedText(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const hostile = inspectJson(input);
  if (hostile !== null) {
    return { content: [{ type: "text", text: boundedText(`Invalid input: input: ${hostile}`) }], isError: true };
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

interface ToolConfig<Schema extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}

function makeTool<Schema extends z.ZodTypeAny>(config: ToolConfig<Schema>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input: unknown) => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "operations_list",
      description: "Lists the operations available from the Microsoft.EventGrid resource provider.",
      method: "GET",
      path: P_OPERATIONS,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      execute: (p): Promise<ListResult<Operation>> => client.operationsList(p),
    }),
    makeTool({
      name: "topic_types_list",
      description: "Lists all registered topic types.",
      method: "GET",
      path: P_TOPIC_TYPES,
      operationId: "TopicTypes_List",
      inputSchema: topicTypesListSchema,
      execute: (p): Promise<ListResult<TopicTypeInfo>> => client.topicTypesList(p),
    }),
    makeTool({
      name: "topic_types_get",
      description: "Gets information about a topic type.",
      method: "GET",
      path: P_TOPIC_TYPE,
      operationId: "TopicTypes_Get",
      inputSchema: topicTypeSchema,
      execute: (p): Promise<TopicTypeInfo> => client.topicTypesGet(p),
    }),
    makeTool({
      name: "topic_types_list_event_types",
      description: "Lists event types for a topic type.",
      method: "GET",
      path: P_TOPIC_TYPE_EVENT_TYPES,
      operationId: "TopicTypes_ListEventTypes",
      inputSchema: topicTypeSchema,
      execute: (p): Promise<ListResult<EventType>> => client.topicTypesListEventTypes(p),
    }),
    makeTool({
      name: "domains_list_by_subscription",
      description: "Lists all the domains under an Azure subscription.",
      method: "GET",
      path: P_DOMAINS_SUB,
      operationId: "Domains_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      execute: (p): Promise<ListResult<Domain>> => client.domainsListBySubscription(p),
    }),
    makeTool({
      name: "event_subscriptions_list_global_by_subscription",
      description: "Lists all aggregated global event subscriptions under a subscription.",
      method: "GET",
      path: P_EVENT_SUBS_SUB,
      operationId: "EventSubscriptions_ListGlobalBySubscription",
      inputSchema: listBySubscriptionSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalBySubscription(p),
    }),
    makeTool({
      name: "event_subscriptions_list_regional_by_subscription",
      description: "Lists all event subscriptions from a location under a subscription.",
      method: "GET",
      path: P_EVENT_SUBS_SUB_LOC,
      operationId: "EventSubscriptions_ListRegionalBySubscription",
      inputSchema: listByLocationSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalBySubscription(p),
    }),
    makeTool({
      name: "event_subscriptions_list_regional_by_subscription_for_topic_type",
      description: "Lists all event subscriptions from a location under a subscription for a topic type.",
      method: "GET",
      path: P_EVENT_SUBS_SUB_LOC_TT,
      operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
      inputSchema: listByLocationTopicTypeSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalBySubscriptionForTopicType(p),
    }),
    makeTool({
      name: "event_subscriptions_list_global_by_subscription_for_topic_type",
      description: "Lists all global event subscriptions under a subscription for a topic type.",
      method: "GET",
      path: P_EVENT_SUBS_SUB_TT,
      operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
      inputSchema: listByTopicTypeSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalBySubscriptionForTopicType(p),
    }),
    makeTool({
      name: "topics_list_by_subscription",
      description: "Lists all the topics under an Azure subscription.",
      method: "GET",
      path: P_TOPICS_SUB,
      operationId: "Topics_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      execute: (p): Promise<ListResult<Topic>> => client.topicsListBySubscription(p),
    }),
    makeTool({
      name: "domains_list_by_resource_group",
      description: "Lists all the domains under a resource group.",
      method: "GET",
      path: P_DOMAINS_RG,
      operationId: "Domains_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      execute: (p): Promise<ListResult<Domain>> => client.domainsListByResourceGroup(p),
    }),
    makeTool({
      name: "domains_delete",
      description: "Deletes an existing domain.",
      method: "DELETE",
      path: P_DOMAIN,
      operationId: "Domains_Delete",
      inputSchema: domainSchema,
      execute: async (p): Promise<void> => client.domainsDelete(p),
    }),
    makeTool({
      name: "domains_get",
      description: "Gets properties of a domain.",
      method: "GET",
      path: P_DOMAIN,
      operationId: "Domains_Get",
      inputSchema: domainSchema,
      execute: (p): Promise<Domain> => client.domainsGet(p),
    }),
    makeTool({
      name: "domains_update",
      description: "Asynchronously updates a domain with the specified parameters.",
      method: "PATCH",
      path: P_DOMAIN,
      operationId: "Domains_Update",
      inputSchema: z.object({ ...domainFields, tags: tagsSchema }).strict(),
      execute: (p): Promise<Domain> => client.domainsUpdate(p, { tags: p.tags }),
    }),
    makeTool({
      name: "domains_create_or_update",
      description: "Asynchronously creates or updates a domain with the specified parameters.",
      method: "PUT",
      path: P_DOMAIN,
      operationId: "Domains_CreateOrUpdate",
      inputSchema: z.object({ ...domainFields, body: trackedResourceBodySchema }).strict(),
      execute: (p): Promise<Domain> => client.domainsCreateOrUpdate(p, p.body),
    }),
    makeTool({
      name: "domains_list_shared_access_keys",
      description: "Lists the two keys used to publish to a domain.",
      method: "POST",
      path: P_DOMAIN_LIST_KEYS,
      operationId: "Domains_ListSharedAccessKeys",
      inputSchema: domainSchema,
      execute: (p): Promise<SharedAccessKeys> => client.domainsListSharedAccessKeys(p),
    }),
    makeTool({
      name: "domains_regenerate_key",
      description: "Regenerates a shared access key for a domain.",
      method: "POST",
      path: P_DOMAIN_REGENERATE_KEY,
      operationId: "Domains_RegenerateKey",
      inputSchema: z.object({ ...domainFields, body: regenerateKeyBodySchema }).strict(),
      execute: (p): Promise<SharedAccessKeys> => client.domainsRegenerateKey(p, p.body),
    }),
    makeTool({
      name: "domain_topics_list_by_domain",
      description: "Lists all the topics in a domain.",
      method: "GET",
      path: P_DOMAIN_TOPICS,
      operationId: "DomainTopics_ListByDomain",
      inputSchema: domainListTopicsSchema,
      execute: (p): Promise<ListResult<DomainTopic>> => client.domainTopicsListByDomain(p),
    }),
    makeTool({
      name: "domain_topics_delete",
      description: "Deletes an existing domain topic.",
      method: "DELETE",
      path: P_DOMAIN_TOPIC,
      operationId: "DomainTopics_Delete",
      inputSchema: domainTopicSchema,
      execute: async (p): Promise<void> => client.domainTopicsDelete(p),
    }),
    makeTool({
      name: "domain_topics_get",
      description: "Gets properties of a domain topic.",
      method: "GET",
      path: P_DOMAIN_TOPIC,
      operationId: "DomainTopics_Get",
      inputSchema: domainTopicSchema,
      execute: (p): Promise<DomainTopic> => client.domainTopicsGet(p),
    }),
    makeTool({
      name: "domain_topics_create_or_update",
      description: "Asynchronously creates or updates a domain topic.",
      method: "PUT",
      path: P_DOMAIN_TOPIC,
      operationId: "DomainTopics_CreateOrUpdate",
      inputSchema: domainTopicSchema,
      execute: (p): Promise<DomainTopic> => client.domainTopicsCreateOrUpdate(p),
    }),
    makeTool({
      name: "event_subscriptions_list_by_domain_topic",
      description: "Lists all event subscriptions created for a specific domain topic.",
      method: "GET",
      path: P_EVENT_SUBS_DOMAIN_TOPIC,
      operationId: "EventSubscriptions_ListByDomainTopic",
      inputSchema: domainTopicEventSubsSchema,
      execute: (p): Promise<ListResult<EventSubscription>> => client.eventSubscriptionsListByDomainTopic(p),
    }),
    makeTool({
      name: "event_subscriptions_list_global_by_resource_group",
      description: "Lists all global event subscriptions under a subscription and resource group.",
      method: "GET",
      path: P_EVENT_SUBS_RG,
      operationId: "EventSubscriptions_ListGlobalByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalByResourceGroup(p),
    }),
    makeTool({
      name: "event_subscriptions_list_regional_by_resource_group",
      description: "Lists all event subscriptions from a location under a subscription and resource group.",
      method: "GET",
      path: P_EVENT_SUBS_RG_LOC,
      operationId: "EventSubscriptions_ListRegionalByResourceGroup",
      inputSchema: listByLocationResourceGroupSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalByResourceGroup(p),
    }),
    makeTool({
      name: "event_subscriptions_list_regional_by_resource_group_for_topic_type",
      description: "Lists all event subscriptions from a location under a resource group for a topic type.",
      method: "GET",
      path: P_EVENT_SUBS_RG_LOC_TT,
      operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
      inputSchema: listByLocationTopicTypeResourceGroupSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListRegionalByResourceGroupForTopicType(p),
    }),
    makeTool({
      name: "event_subscriptions_list_global_by_resource_group_for_topic_type",
      description: "Lists all global event subscriptions under a resource group for a topic type.",
      method: "GET",
      path: P_EVENT_SUBS_RG_TT,
      operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
      inputSchema: listByTopicTypeResourceGroupSchema,
      execute: (p): Promise<ListResult<EventSubscription>> =>
        client.eventSubscriptionsListGlobalByResourceGroupForTopicType(p),
    }),
    makeTool({
      name: "topics_list_by_resource_group",
      description: "Lists all the topics under a resource group.",
      method: "GET",
      path: P_TOPICS_RG,
      operationId: "Topics_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      execute: (p): Promise<ListResult<Topic>> => client.topicsListByResourceGroup(p),
    }),
    makeTool({
      name: "topics_delete",
      description: "Deletes an existing topic.",
      method: "DELETE",
      path: P_TOPIC,
      operationId: "Topics_Delete",
      inputSchema: topicSchema,
      execute: async (p): Promise<void> => client.topicsDelete(p),
    }),
    makeTool({
      name: "topics_get",
      description: "Gets properties of a topic.",
      method: "GET",
      path: P_TOPIC,
      operationId: "Topics_Get",
      inputSchema: topicSchema,
      execute: (p): Promise<Topic> => client.topicsGet(p),
    }),
    makeTool({
      name: "topics_update",
      description: "Asynchronously updates a topic with the specified parameters.",
      method: "PATCH",
      path: P_TOPIC,
      operationId: "Topics_Update",
      inputSchema: z.object({ ...topicFields, tags: tagsSchema }).strict(),
      execute: (p): Promise<Topic> => client.topicsUpdate(p, { tags: p.tags }),
    }),
    makeTool({
      name: "topics_create_or_update",
      description: "Asynchronously creates a new topic with the specified parameters.",
      method: "PUT",
      path: P_TOPIC,
      operationId: "Topics_CreateOrUpdate",
      inputSchema: z.object({ ...topicFields, body: trackedResourceBodySchema }).strict(),
      execute: (p): Promise<Topic> => client.topicsCreateOrUpdate(p, p.body),
    }),
    makeTool({
      name: "topics_list_shared_access_keys",
      description: "Lists the two keys used to publish to a topic.",
      method: "POST",
      path: P_TOPIC_LIST_KEYS,
      operationId: "Topics_ListSharedAccessKeys",
      inputSchema: topicSchema,
      execute: (p): Promise<SharedAccessKeys> => client.topicsListSharedAccessKeys(p),
    }),
    makeTool({
      name: "topics_regenerate_key",
      description: "Regenerates a shared access key for a topic.",
      method: "POST",
      path: P_TOPIC_REGENERATE_KEY,
      operationId: "Topics_RegenerateKey",
      inputSchema: z.object({ ...topicFields, body: regenerateKeyBodySchema }).strict(),
      execute: (p): Promise<SharedAccessKeys> => client.topicsRegenerateKey(p, p.body),
    }),
    makeTool({
      name: "event_subscriptions_list_by_resource",
      description: "Lists all event subscriptions created for a specific resource.",
      method: "GET",
      path: P_EVENT_SUBS_BY_RESOURCE,
      operationId: "EventSubscriptions_ListByResource",
      inputSchema: resourceScopedSchema,
      execute: (p): Promise<ListResult<EventSubscription>> => client.eventSubscriptionsListByResource(p),
    }),
    makeTool({
      name: "topics_list_event_types",
      description: "Lists event types for a topic.",
      method: "GET",
      path: P_EVENT_TYPES_BY_RESOURCE,
      operationId: "Topics_ListEventTypes",
      inputSchema: resourceScopedSchema,
      execute: (p): Promise<ListResult<EventType>> => client.topicsListEventTypes(p),
    }),
    makeTool({
      name: "event_subscriptions_delete",
      description: "Deletes an existing event subscription.",
      method: "DELETE",
      path: P_SCOPED,
      operationId: "EventSubscriptions_Delete",
      inputSchema: scopedSchema,
      execute: async (p): Promise<void> => client.eventSubscriptionsDelete(p),
    }),
    makeTool({
      name: "event_subscriptions_get",
      description: "Gets properties of an event subscription.",
      method: "GET",
      path: P_SCOPED,
      operationId: "EventSubscriptions_Get",
      inputSchema: scopedSchema,
      execute: (p): Promise<EventSubscription> => client.eventSubscriptionsGet(p),
    }),
    makeTool({
      name: "event_subscriptions_update",
      description: "Asynchronously updates an existing event subscription.",
      method: "PATCH",
      path: P_SCOPED,
      operationId: "EventSubscriptions_Update",
      inputSchema: z.object({ ...scopedFields, body: eventSubscriptionUpdateBodySchema }).strict(),
      execute: (p): Promise<EventSubscription> => client.eventSubscriptionsUpdate(p, p.body),
    }),
    makeTool({
      name: "event_subscriptions_create_or_update",
      description: "Asynchronously creates or updates an event subscription based on the specified scope.",
      method: "PUT",
      path: P_SCOPED,
      operationId: "EventSubscriptions_CreateOrUpdate",
      inputSchema: z.object({ ...scopedFields, body: eventSubscriptionBodySchema }).strict(),
      execute: (p): Promise<EventSubscription> => client.eventSubscriptionsCreateOrUpdate(p, p.body),
    }),
    makeTool({
      name: "event_subscriptions_get_full_url",
      description: "Gets the full endpoint URL for an event subscription.",
      method: "POST",
      path: P_SCOPED_FULL_URL,
      operationId: "EventSubscriptions_GetFullUrl",
      inputSchema: scopedSchema,
      execute: (p): Promise<EventSubscriptionFullUrl> => client.eventSubscriptionsGetFullUrl(p),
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
