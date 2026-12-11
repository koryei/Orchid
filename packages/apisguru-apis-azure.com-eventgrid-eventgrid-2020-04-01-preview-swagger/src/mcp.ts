import { z } from "zod";
import { OrchidClient, type ClientOptions } from "./client";
import { errorResult, textResult, type McpTextContent, type McpToolResult } from "./mcp-head";
import { boundedLooseValue, boundedRecord, isForbiddenKey, MAX_PROPERTY_KEYS } from "./tmp-snippet";

export type { McpTextContent, McpToolResult };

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

/** Semantic MCP server exposing every operation of the Event Grid management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventgrid-eventgrid-2020-04-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum length of a single identifier accepted by the MCP schemas. */
export const MAX_IDENTIFIER_LENGTH = 256;
/** Maximum length of the multi-segment event subscription scope. */
export const MAX_SCOPE_LENGTH = 2048;
/** Maximum length of an OData `$filter` expression. */
export const MAX_FILTER_LENGTH = 1024;
/** Maximum number of entries in a tag map, IP-rule or label array. */
export const MAX_COLLECTION_SIZE = 64;
/** Maximum nesting depth scanned for prototype-pollution keys. */
export const MAX_SCAN_DEPTH = 8;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/**
 * Rejects `__proto__`, `constructor` and `prototype` keys at any depth so a
 * hostile MCP argument can never reach `Object.prototype`.
 */
export function assertNoPrototypePollution(value: unknown, depth = 0): void {
  if (depth > MAX_SCAN_DEPTH || value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertNoPrototypePollution(item, depth + 1);
    }
    return;
  }
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key)) {
      throw new Error(`Forbidden key: ${key}`);
    }
    assertNoPrototypePollution(child, depth + 1);
  }
}

/** No control characters, no CRLF: keeps identifiers out of header/log injection. */
const NO_CONTROL = /^[^\u0000-\u001f\u007f-\u009f]*$/;

/** Bounded, injection-free identifier string. */
function identifier(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_IDENTIFIER_LENGTH)
    .regex(NO_CONTROL, "must not contain control characters")
    .describe(description);
}

const subscriptionId = identifier("Azure subscription identifier (GUID).");
const resourceGroupName = identifier("Name of the resource group inside the subscription.");
const location = identifier("Azure region name, e.g. westus2.");
const topicTypeName = identifier("Fully qualified topic type, e.g. Microsoft.Storage.StorageAccounts.");
const domainName = identifier("Name of the Event Grid domain.");
const domainTopicName = identifier("Name of the topic inside the domain.");
const topicName = identifier("Name of the Event Grid topic.");
const eventSubscriptionName = z
  .string()
  .min(3)
  .max(64)
  .regex(NO_CONTROL, "must not contain control characters")
  .describe("Name of the event subscription (3-64 characters).");
const scope = z
  .string()
  .min(1)
  .max(MAX_SCOPE_LENGTH)
  .regex(NO_CONTROL, "must not contain control characters")
  .refine((value) => !value.includes("..") && !value.includes("\\") && !/[?#]/.test(value), {
    message: "scope must be a plain resource path without traversal or query characters",
  })
  .describe(
    "Resource scope of the event subscription, e.g. subscriptions/{id}, subscriptions/{id}/resourceGroups/{rg} or subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.EventGrid/topics/{topic}."
  );
const providerNamespace = identifier("Namespace of the topic provider, e.g. Microsoft.EventGrid.");
const resourceTypeName = identifier("Resource type of the topic, e.g. topics.");
const resourceName = identifier("Name of the topic resource.");
const filter = z
  .string()
  .min(1)
  .max(MAX_FILTER_LENGTH)
  .regex(NO_CONTROL, "must not contain control characters")
  .optional()
  .describe("OData $filter expression; filtering is supported on the 'name' property only.");
const top = z.number().int().min(1).max(100).optional().describe("Number of results per page ($top), 1-100.");

const tags = boundedRecord(z.string().max(MAX_IDENTIFIER_LENGTH)).optional().describe("Resource tags as a string map.");
const inboundIpRules = z
  .array(
    z
      .object({ action: z.literal("Allow").optional(), ipMask: z.string().max(64).optional() })
      .strict()
      .refine((rule) => rule.ipMask === undefined || /^[0-9a-fA-F:.\/]+$/.test(rule.ipMask), {
        message: "ipMask must be a CIDR address",
      })
  )
  .max(MAX_COLLECTION_SIZE)
  .optional()
  .describe("Inbound IP filtering rules in CIDR notation.");
const inputSchemaEnum = z.enum(["EventGridSchema", "CustomEventSchema", "CloudEventSchemaV1_0"]);
const eventDeliverySchemaEnum = z.enum(["EventGridSchema", "CustomInputSchema", "CloudEventSchemaV1_0"]);

const propertiesMapping = boundedRecord(boundedLooseValue);

const resourceProperties = z
  .object({
    allowTrafficFromAllIPs: z.boolean().optional(),
    inboundIpRules,
    inputSchema: inputSchemaEnum.optional(),
    inputSchemaMapping: propertiesMapping.optional(),
  })
  .strict()
  .optional();

const domainBody = z
  .object({
    location: z.string().min(1).max(64).describe("Azure region of the domain."),
    tags,
    properties: resourceProperties,
  })
  .strict();

const domainUpdateBody = z
  .object({ allowTrafficFromAllIPs: z.boolean().optional(), inboundIpRules, tags })
  .strict();

const domainRegenerateKeyBody = z
  .object({ keyName: z.enum(["key1", "key2"]).describe("Key to regenerate: key1 or key2.") })
  .strict();

const topicBody = z
  .object({
    location: z.string().min(1).max(64).describe("Azure region of the topic."),
    tags,
    properties: resourceProperties,
  })
  .strict();

const topicUpdateBody = z
  .object({ allowTrafficFromAllIPs: z.boolean().optional(), inboundIpRules, tags })
  .strict();

const topicRegenerateKeyBody = z
  .object({ keyName: z.enum(["key1", "key2"]).describe("Key to regenerate: key1 or key2.") })
  .strict();

const destinationSchema = z
  .object({
    endpointType: z
      .enum([
        "WebHook",
        "EventHub",
        "StorageQueue",
        "HybridConnection",
        "ServiceBusQueue",
        "ServiceBusTopic",
        "AzureFunction",
      ])
      .optional(),
    properties: propertiesMapping.optional(),
  })
  .strict();

const deadLetterSchema = z
  .object({ endpointType: z.literal("StorageBlob").optional(), properties: propertiesMapping.optional() })
  .strict();

const filterSchema = z
  .object({
    advancedFilters: z.array(propertiesMapping).max(MAX_COLLECTION_SIZE).optional(),
    includedEventTypes: z.array(z.string().max(MAX_IDENTIFIER_LENGTH)).max(MAX_COLLECTION_SIZE).optional(),
    isSubjectCaseSensitive: z.boolean().optional(),
    subjectBeginsWith: z.string().max(MAX_IDENTIFIER_LENGTH).optional(),
    subjectEndsWith: z.string().max(MAX_IDENTIFIER_LENGTH).optional(),
  })
  .strict();

const retryPolicySchema = z
  .object({
    eventTimeToLiveInMinutes: z.number().int().min(1).max(1440).optional(),
    maxDeliveryAttempts: z.number().int().min(1).max(30).optional(),
  })
  .strict();

const eventSubscriptionProperties = z
  .object({
    deadLetterDestination: deadLetterSchema.optional(),
    destination: destinationSchema.optional(),
    eventDeliverySchema: eventDeliverySchemaEnum.optional(),
    expirationTimeUtc: z.string().max(64).optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string().max(MAX_IDENTIFIER_LENGTH)).max(MAX_COLLECTION_SIZE).optional(),
    retryPolicy: retryPolicySchema.optional(),
  })
  .strict();

const eventSubscriptionBody = z.object({ properties: eventSubscriptionProperties.optional(), tags }).strict();

const eventSubscriptionUpdateBody = eventSubscriptionProperties;

const emptySchema = z.object({}).strict();

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertNoPrototypePollution(input);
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

interface ToolMeta {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  function makeTool<Schema extends z.ZodTypeAny>(
    meta: ToolMeta,
    schema: Schema,
    call: (args: z.infer<Schema>) => Promise<unknown>
  ): McpTool<Schema> {
    return {
      ...meta,
      inputSchema: schema,
      handler: (input: unknown) => run(schema, input, (parsed: z.infer<Schema>) => call(parsed)),
    };
  }

  const pageParams = { filter, top };

  return [
    makeTool(
      {
        name: "operations_list",
        description:
          "List the operations supported by the Microsoft.EventGrid resource provider (GET /providers/Microsoft.EventGrid/operations).",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/operations",
        operationId: "Operations_List",
      },
      emptySchema,
      () => client.operationsList()
    ),
    makeTool(
      {
        name: "topic_types_list",
        description: "List all registered topic types (GET /providers/Microsoft.EventGrid/topicTypes).",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/topicTypes",
        operationId: "TopicTypes_List",
      },
      emptySchema,
      () => client.topicTypesList()
    ),
    makeTool(
      {
        name: "topic_types_get",
        description:
          "Get information about a single topic type (GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}).",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}",
        operationId: "TopicTypes_Get",
      },
      z.object({ topicTypeName }).strict(),
      (a) => client.topicTypesGet(a.topicTypeName)
    ),
    makeTool(
      {
        name: "topic_types_list_event_types",
        description:
          "List the event types published by a topic type (GET /providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes).",
        method: "GET",
        path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
        operationId: "TopicTypes_ListEventTypes",
      },
      z.object({ topicTypeName }).strict(),
      (a) => client.topicTypesListEventTypes(a.topicTypeName)
    ),
    makeTool(
      {
        name: "domains_list_by_subscription",
        description:
          "List every Event Grid domain in an Azure subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/domains",
        operationId: "Domains_ListBySubscription",
      },
      z.object({ subscriptionId, ...pageParams }).strict(),
      (a) => client.domainsListBySubscription(a.subscriptionId, { filter: a.filter, top: a.top })
    ),
    makeTool(
      {
        name: "event_subscriptions_list_global_by_subscription",
        description:
          "List all aggregated global event subscriptions under a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalBySubscription",
      },
      z.object({ subscriptionId, ...pageParams }).strict(),
      (a) => client.eventSubscriptionsListGlobalBySubscription(a.subscriptionId, { filter: a.filter, top: a.top })
    ),
    makeTool(
      {
        name: "event_subscriptions_list_regional_by_subscription",
        description:
          "List regional event subscriptions for a subscription and location (GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalBySubscription",
      },
      z.object({ subscriptionId, location, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListRegionalBySubscription(a.subscriptionId, a.location, {
          filter: a.filter,
          top: a.top,
        })
    ),
    makeTool(
      {
        name: "event_subscriptions_list_regional_by_subscription_for_topic_type",
        description:
          "List regional event subscriptions for a subscription, location and topic type (GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
      },
      z.object({ subscriptionId, location, topicTypeName, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListRegionalBySubscriptionForTopicType(
          a.subscriptionId,
          a.location,
          a.topicTypeName,
          { filter: a.filter, top: a.top }
        )
    ),
    makeTool(
      {
        name: "event_subscriptions_list_global_by_subscription_for_topic_type",
        description:
          "List global event subscriptions for a subscription and topic type (GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
      },
      z.object({ subscriptionId, topicTypeName, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListGlobalBySubscriptionForTopicType(a.subscriptionId, a.topicTypeName, {
          filter: a.filter,
          top: a.top,
        })
    ),
    makeTool(
      {
        name: "topics_list_by_subscription",
        description:
          "List every Event Grid topic in a subscription (GET /subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
        operationId: "Topics_ListBySubscription",
      },
      z.object({ subscriptionId, ...pageParams }).strict(),
      (a) => client.topicsListBySubscription(a.subscriptionId, { filter: a.filter, top: a.top })
    ),
    makeTool(
      {
        name: "domains_list_by_resource_group",
        description:
          "List Event Grid domains inside a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains",
        operationId: "Domains_ListByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName, ...pageParams }).strict(),
      (a) => client.domainsListByResourceGroup(a.subscriptionId, a.resourceGroupName, { filter: a.filter, top: a.top })
    ),
    makeTool(
      {
        name: "domains_delete",
        description:
          "Delete an existing Event Grid domain (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}).",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
        operationId: "Domains_Delete",
      },
      z.object({ subscriptionId, resourceGroupName, domainName }).strict(),
      (a) => client.domainsDelete(a.subscriptionId, a.resourceGroupName, a.domainName)
    ),
    makeTool(
      {
        name: "domains_get",
        description:
          "Get the properties of a domain (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
        operationId: "Domains_Get",
      },
      z.object({ subscriptionId, resourceGroupName, domainName }).strict(),
      (a) => client.domainsGet(a.subscriptionId, a.resourceGroupName, a.domainName)
    ),
    makeTool(
      {
        name: "domains_update",
        description:
          "Asynchronously update a domain (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}).",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
        operationId: "Domains_Update",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, body: domainUpdateBody }).strict(),
      (a) => client.domainsUpdate(a.subscriptionId, a.resourceGroupName, a.domainName, a.body)
    ),
    makeTool(
      {
        name: "domains_create_or_update",
        description:
          "Asynchronously create or update a domain (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}).",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}",
        operationId: "Domains_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, body: domainBody }).strict(),
      (a) => client.domainsCreateOrUpdate(a.subscriptionId, a.resourceGroupName, a.domainName, a.body)
    ),
    makeTool(
      {
        name: "domains_list_shared_access_keys",
        description:
          "List the two keys used to publish to a domain (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/listKeys",
        operationId: "Domains_ListSharedAccessKeys",
      },
      z.object({ subscriptionId, resourceGroupName, domainName }).strict(),
      (a) => client.domainsListSharedAccessKeys(a.subscriptionId, a.resourceGroupName, a.domainName)
    ),
    makeTool(
      {
        name: "domains_regenerate_key",
        description:
          "Regenerate a shared access key for a domain (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/regenerateKey",
        operationId: "Domains_RegenerateKey",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, body: domainRegenerateKeyBody }).strict(),
      (a) => client.domainsRegenerateKey(a.subscriptionId, a.resourceGroupName, a.domainName, a.body)
    ),
    makeTool(
      {
        name: "domain_topics_list_by_domain",
        description:
          "List all topics inside a domain (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics",
        operationId: "DomainTopics_ListByDomain",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, ...pageParams }).strict(),
      (a) =>
        client.domainTopicsListByDomain(a.subscriptionId, a.resourceGroupName, a.domainName, {
          filter: a.filter,
          top: a.top,
        })
    ),
    makeTool(
      {
        name: "domain_topics_delete",
        description:
          "Delete an existing domain topic (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}).",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
        operationId: "DomainTopics_Delete",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, domainTopicName }).strict(),
      (a) => client.domainTopicsDelete(a.subscriptionId, a.resourceGroupName, a.domainName, a.domainTopicName)
    ),
    makeTool(
      {
        name: "domain_topics_get",
        description:
          "Get the properties of a domain topic (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
        operationId: "DomainTopics_Get",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, domainTopicName }).strict(),
      (a) => client.domainTopicsGet(a.subscriptionId, a.resourceGroupName, a.domainName, a.domainTopicName)
    ),
    makeTool(
      {
        name: "domain_topics_create_or_update",
        description:
          "Asynchronously create or update a domain topic (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}).",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{domainTopicName}",
        operationId: "DomainTopics_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, domainTopicName }).strict(),
      (a) => client.domainTopicsCreateOrUpdate(a.subscriptionId, a.resourceGroupName, a.domainName, a.domainTopicName)
    ),
    makeTool(
      {
        name: "event_subscriptions_list_by_domain_topic",
        description:
          "List event subscriptions created for a domain topic (GET .../domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/domains/{domainName}/topics/{topicName}/providers/Microsoft.EventGrid/eventSubscriptions",
        operationId: "EventSubscriptions_ListByDomainTopic",
      },
      z.object({ subscriptionId, resourceGroupName, domainName, topicName, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListByDomainTopic(
          a.subscriptionId,
          a.resourceGroupName,
          a.domainName,
          a.topicName,
          { filter: a.filter, top: a.top }
        )
    ),
    makeTool(
      {
        name: "event_subscriptions_list_global_by_resource_group",
        description:
          "List global event subscriptions of a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListGlobalByResourceGroup(a.subscriptionId, a.resourceGroupName, {
          filter: a.filter,
          top: a.top,
        })
    ),
    makeTool(
      {
        name: "event_subscriptions_list_regional_by_resource_group",
        description:
          "List regional event subscriptions of a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName, location, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListRegionalByResourceGroup(a.subscriptionId, a.resourceGroupName, a.location, {
          filter: a.filter,
          top: a.top,
        })
    ),
    makeTool(
      {
        name: "event_subscriptions_list_regional_by_resource_group_for_topic_type",
        description:
          "List regional event subscriptions of a resource group for a topic type (GET .../locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
      },
      z.object({ subscriptionId, resourceGroupName, location, topicTypeName, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListRegionalByResourceGroupForTopicType(
          a.subscriptionId,
          a.resourceGroupName,
          a.location,
          a.topicTypeName,
          { filter: a.filter, top: a.top }
        )
    ),
    makeTool(
      {
        name: "event_subscriptions_list_global_by_resource_group_for_topic_type",
        description:
          "List global event subscriptions of a resource group for a topic type (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
        operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
      },
      z.object({ subscriptionId, resourceGroupName, topicTypeName, ...pageParams }).strict(),
      (a) =>
        client.eventSubscriptionsListGlobalByResourceGroupForTopicType(
          a.subscriptionId,
          a.resourceGroupName,
          a.topicTypeName,
          { filter: a.filter, top: a.top }
        )
    ),
    makeTool(
      {
        name: "topics_list_by_resource_group",
        description:
          "List Event Grid topics inside a resource group (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
        operationId: "Topics_ListByResourceGroup",
      },
      z.object({ subscriptionId, resourceGroupName, ...pageParams }).strict(),
      (a) => client.topicsListByResourceGroup(a.subscriptionId, a.resourceGroupName, { filter: a.filter, top: a.top })
    ),
    makeTool(
      {
        name: "topics_delete",
        description:
          "Delete an existing topic (DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}).",
        method: "DELETE",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_Delete",
      },
      z.object({ subscriptionId, resourceGroupName, topicName }).strict(),
      (a) => client.topicsDelete(a.subscriptionId, a.resourceGroupName, a.topicName)
    ),
    makeTool(
      {
        name: "topics_get",
        description:
          "Get the properties of a topic (GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_Get",
      },
      z.object({ subscriptionId, resourceGroupName, topicName }).strict(),
      (a) => client.topicsGet(a.subscriptionId, a.resourceGroupName, a.topicName)
    ),
    makeTool(
      {
        name: "topics_update",
        description:
          "Asynchronously update a topic (PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}).",
        method: "PATCH",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_Update",
      },
      z.object({ subscriptionId, resourceGroupName, topicName, body: topicUpdateBody }).strict(),
      (a) => client.topicsUpdate(a.subscriptionId, a.resourceGroupName, a.topicName, a.body)
    ),
    makeTool(
      {
        name: "topics_create_or_update",
        description:
          "Asynchronously create a topic with the specified parameters (PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}).",
        method: "PUT",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
        operationId: "Topics_CreateOrUpdate",
      },
      z.object({ subscriptionId, resourceGroupName, topicName, body: topicBody }).strict(),
      (a) => client.topicsCreateOrUpdate(a.subscriptionId, a.resourceGroupName, a.topicName, a.body)
    ),
    makeTool(
      {
        name: "topics_list_shared_access_keys",
        description:
          "List the two keys used to publish to a topic (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
        operationId: "Topics_ListSharedAccessKeys",
      },
      z.object({ subscriptionId, resourceGroupName, topicName }).strict(),
      (a) => client.topicsListSharedAccessKeys(a.subscriptionId, a.resourceGroupName, a.topicName)
    ),
    makeTool(
      {
        name: "topics_regenerate_key",
        description:
          "Regenerate a shared access key for a topic (POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey).",
        method: "POST",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
        operationId: "Topics_RegenerateKey",
      },
      z.object({ subscriptionId, resourceGroupName, topicName, body: topicRegenerateKeyBody }).strict(),
      (a) => client.topicsRegenerateKey(a.subscriptionId, a.resourceGroupName, a.topicName, a.body)
    ),
    makeTool(
      {
        name: "event_subscriptions_list_by_resource",
        description:
          "List event subscriptions created for a specific resource (GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
        operationId: "EventSubscriptions_ListByResource",
      },
      z
        .object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName, ...pageParams })
        .strict(),
      (a) =>
        client.eventSubscriptionsListByResource(
          a.subscriptionId,
          a.resourceGroupName,
          a.providerNamespace,
          a.resourceTypeName,
          a.resourceName,
          { filter: a.filter, top: a.top }
        )
    ),
    makeTool(
      {
        name: "topics_list_event_types",
        description:
          "List the event types of a topic (GET .../providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes).",
        method: "GET",
        path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
        operationId: "Topics_ListEventTypes",
      },
      z.object({ subscriptionId, resourceGroupName, providerNamespace, resourceTypeName, resourceName }).strict(),
      (a) =>
        client.topicsListEventTypes(
          a.subscriptionId,
          a.resourceGroupName,
          a.providerNamespace,
          a.resourceTypeName,
          a.resourceName
        )
    ),
    makeTool(
      {
        name: "event_subscriptions_delete",
        description:
          "Delete an existing event subscription at any scope (DELETE /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}).",
        method: "DELETE",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_Delete",
      },
      z.object({ scope, eventSubscriptionName }).strict(),
      (a) => client.eventSubscriptionsDelete(a.scope, a.eventSubscriptionName)
    ),
    makeTool(
      {
        name: "event_subscriptions_get",
        description:
          "Get the properties of an event subscription (GET /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}).",
        method: "GET",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_Get",
      },
      z.object({ scope, eventSubscriptionName }).strict(),
      (a) => client.eventSubscriptionsGet(a.scope, a.eventSubscriptionName)
    ),
    makeTool(
      {
        name: "event_subscriptions_update",
        description:
          "Asynchronously update an existing event subscription (PATCH /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}).",
        method: "PATCH",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_Update",
      },
      z.object({ scope, eventSubscriptionName, body: eventSubscriptionUpdateBody }).strict(),
      (a) => client.eventSubscriptionsUpdate(a.scope, a.eventSubscriptionName, a.body)
    ),
    makeTool(
      {
        name: "event_subscriptions_create_or_update",
        description:
          "Create or update an event subscription at any scope (PUT /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}).",
        method: "PUT",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
        operationId: "EventSubscriptions_CreateOrUpdate",
      },
      z.object({ scope, eventSubscriptionName, body: eventSubscriptionBody }).strict(),
      (a) => client.eventSubscriptionsCreateOrUpdate(a.scope, a.eventSubscriptionName, a.body)
    ),
    makeTool(
      {
        name: "event_subscriptions_get_full_url",
        description:
          "Get the full endpoint URL of an event subscription (POST /{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl).",
        method: "POST",
        path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
        operationId: "EventSubscriptions_GetFullUrl",
      },
      z.object({ scope, eventSubscriptionName }).strict(),
      (a) => client.eventSubscriptionsGetFullUrl(a.scope, a.eventSubscriptionName)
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
