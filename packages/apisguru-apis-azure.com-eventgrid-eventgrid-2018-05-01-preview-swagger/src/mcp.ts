import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type EventSubscription,
  type EventSubscriptionUpdateParameters,
  type Topic,
  type TopicRegenerateKeyRequest,
  type TopicUpdateParameters,
} from "./client";
import { assertSafePayload, isUnsafeKey, redactSecrets } from "./security";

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

/** Bounded, traversal-free path segment (no slashes, no control characters). */
const SEGMENT = /^[A-Za-z0-9._~-]+$/;
/** Bounded scope, slashes allowed for Azure resource ids. */
const SCOPE = /^[A-Za-z0-9._~/-]+$/;
const MAX_SEGMENT = 256;
const MAX_SCOPE = 1024;
const MAX_TEXT = 64;

const LABELS: Readonly<Record<string, string>> = {
  subscriptionId: "Azure subscription identifier",
  resourceGroupName: "Resource group name",
  topicName: "Topic name",
  topicTypeName: "Topic type name, e.g. Microsoft.Storage.StorageAccounts",
  location: "Azure region, e.g. westus2",
  scope: "Resource scope, e.g. subscriptions/{id}/resourceGroups/{name}",
  eventSubscriptionName: "Event subscription name",
  providerNamespace: "Provider namespace, e.g. Microsoft.EventGrid",
  resourceTypeName: "Resource type name, e.g. topics",
  resourceName: "Resource name",
};

function label(name: string): string {
  return LABELS[name] ?? `${name} path parameter`;
}

function pathParam(name: string): z.ZodTypeAny {
  if (name === "scope") {
    return z
      .string()
      .min(1)
      .max(MAX_SCOPE)
      .regex(SCOPE, "scope may only contain letters, digits, dot, underscore, tilde, dash and slash")
      .describe(label(name));
  }
  return z
    .string()
    .min(1)
    .max(MAX_SEGMENT)
    .regex(SEGMENT, `${name} may only contain letters, digits, dot, underscore, tilde and dash`)
    .describe(label(name));
}

const emptySchema = z.object({}).strict();

const MAX_LABELS = 50;
const MAX_EVENT_TYPES = 200;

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
    includedEventTypes: z.array(z.string().max(MAX_SEGMENT)).max(MAX_EVENT_TYPES).optional(),
    isSubjectCaseSensitive: z.boolean().optional(),
    subjectBeginsWith: z.string().max(MAX_SEGMENT).optional(),
    subjectEndsWith: z.string().max(MAX_SEGMENT).optional(),
  })
  .strict();

const retryPolicySchema = z
  .object({
    maxDeliveryAttempts: z.number().int().min(0).max(100).optional(),
    eventTimeToLiveInMinutes: z.number().int().min(0).max(100_000).optional(),
  })
  .strict();

const eventSubscriptionPropertiesSchema = z
  .object({
    deadLetterDestination: deadLetterSchema.optional(),
    destination: destinationSchema.optional(),
    eventDeliverySchema: z.enum(["EventGridSchema", "InputEventSchema", "CloudEventV01Schema"]).optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string().max(MAX_TEXT)).max(MAX_LABELS).optional(),
    retryPolicy: retryPolicySchema.optional(),
    topic: z.string().max(MAX_SCOPE).optional(),
  })
  .strict();

const eventSubscriptionSchema = z
  .object({
    id: z.string().max(MAX_SCOPE).optional(),
    name: z.string().max(MAX_SEGMENT).optional(),
    type: z.string().max(MAX_SEGMENT).optional(),
    properties: eventSubscriptionPropertiesSchema.optional(),
  })
  .strict();

const eventSubscriptionUpdateSchema = z
  .object({
    deadLetterDestination: deadLetterSchema.optional(),
    destination: destinationSchema.optional(),
    eventDeliverySchema: z.enum(["EventGridSchema", "InputEventSchema", "CloudEventV01Schema"]).optional(),
    filter: filterSchema.optional(),
    labels: z.array(z.string().max(MAX_TEXT)).max(MAX_LABELS).optional(),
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
    id: z.string().max(MAX_SCOPE).optional(),
    name: z.string().max(MAX_SEGMENT).optional(),
    type: z.string().max(MAX_SEGMENT).optional(),
    location: z.string().min(1).max(MAX_SEGMENT).describe("Azure region of the topic"),
    tags: z.record(z.string().max(MAX_TEXT)).optional(),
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
    tags: z.record(z.string().max(MAX_TEXT)).optional().describe("Tags of the resource"),
  })
  .strict();

const regenerateKeySchema = z
  .object({
    keyName: z.string().min(1).max(MAX_TEXT).describe("Key name to regenerate: key1 or key2"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? redactSecrets(data) : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const clean = redactSecrets(raw)
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .slice(0, 300);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${clean}` : clean }],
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
    assertSafePayload(input ?? {});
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

/** One row of the endpoint-driven MCP catalogue. */
interface ToolRow {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly body?: z.ZodTypeAny;
  readonly call: (client: OrchidClient, input: Record<string, unknown>) => Promise<unknown>;
}

function str(input: Record<string, unknown>, name: string): string {
  const value = input[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing path parameter: ${name}`);
  }
  return value;
}

function bodyOf<T>(input: Record<string, unknown>): T {
  return input.body as T;
}

const SUB = (i: Record<string, unknown>): string => str(i, "subscriptionId");
const RG = (i: Record<string, unknown>): string => str(i, "resourceGroupName");
const TOPIC = (i: Record<string, unknown>): string => str(i, "topicName");

const ROWS: readonly ToolRow[] = [
  { method: "GET", path: "/providers/Microsoft.EventGrid/operations", operationId: "Operations_List", call: (c) => c.operationsList() },
  { method: "GET", path: "/providers/Microsoft.EventGrid/topicTypes", operationId: "TopicTypes_List", call: (c) => c.topicTypesList() },
  {
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}",
    operationId: "TopicTypes_Get",
    call: (c, i) => c.topicTypesGet(str(i, "topicTypeName")),
  },
  {
    method: "GET",
    path: "/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventTypes",
    operationId: "TopicTypes_ListEventTypes",
    call: (c, i) => c.topicTypesListEventTypes(str(i, "topicTypeName")),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalBySubscription",
    call: (c, i) => c.eventSubscriptionsListGlobalBySubscription(SUB(i)),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalBySubscription",
    call: (c, i) => c.eventSubscriptionsListRegionalBySubscription(SUB(i), str(i, "location")),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalBySubscriptionForTopicType",
    call: (c, i) =>
      c.eventSubscriptionsListRegionalBySubscriptionForTopicType(SUB(i), str(i, "location"), str(i, "topicTypeName")),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalBySubscriptionForTopicType",
    call: (c, i) => c.eventSubscriptionsListGlobalBySubscriptionForTopicType(SUB(i), str(i, "topicTypeName")),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.EventGrid/topics",
    operationId: "Topics_ListBySubscription",
    call: (c, i) => c.topicsListBySubscription(SUB(i)),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalByResourceGroup",
    call: (c, i) => c.eventSubscriptionsListGlobalByResourceGroup(SUB(i), RG(i)),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalByResourceGroup",
    call: (c, i) => c.eventSubscriptionsListRegionalByResourceGroup(SUB(i), RG(i), str(i, "location")),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/locations/{location}/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListRegionalByResourceGroupForTopicType",
    call: (c, i) =>
      c.eventSubscriptionsListRegionalByResourceGroupForTopicType(
        SUB(i),
        RG(i),
        str(i, "location"),
        str(i, "topicTypeName")
      ),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topicTypes/{topicTypeName}/eventSubscriptions",
    operationId: "EventSubscriptions_ListGlobalByResourceGroupForTopicType",
    call: (c, i) => c.eventSubscriptionsListGlobalByResourceGroupForTopicType(SUB(i), RG(i), str(i, "topicTypeName")),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics",
    operationId: "Topics_ListByResourceGroup",
    call: (c, i) => c.topicsListByResourceGroup(SUB(i), RG(i)),
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Delete",
    call: async (c, i) => {
      await c.topicsDelete(SUB(i), RG(i), TOPIC(i));
      return "deleted";
    },
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Get",
    call: (c, i) => c.topicsGet(SUB(i), RG(i), TOPIC(i)),
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_Update",
    body: topicUpdateSchema,
    call: (c, i) => c.topicsUpdate(SUB(i), RG(i), TOPIC(i), bodyOf<TopicUpdateParameters>(i)),
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}",
    operationId: "Topics_CreateOrUpdate",
    body: topicSchema,
    call: (c, i) => c.topicsCreateOrUpdate(SUB(i), RG(i), TOPIC(i), bodyOf<Topic>(i)),
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/listKeys",
    operationId: "Topics_ListSharedAccessKeys",
    call: (c, i) => c.topicsListSharedAccessKeys(SUB(i), RG(i), TOPIC(i)),
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.EventGrid/topics/{topicName}/regenerateKey",
    operationId: "Topics_RegenerateKey",
    body: regenerateKeySchema,
    call: (c, i) => c.topicsRegenerateKey(SUB(i), RG(i), TOPIC(i), bodyOf<TopicRegenerateKeyRequest>(i)),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventSubscriptions",
    operationId: "EventSubscriptions_ListByResource",
    call: (c, i) =>
      c.eventSubscriptionsListByResource(
        SUB(i),
        RG(i),
        str(i, "providerNamespace"),
        str(i, "resourceTypeName"),
        str(i, "resourceName")
      ),
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/{providerNamespace}/{resourceTypeName}/{resourceName}/providers/Microsoft.EventGrid/eventTypes",
    operationId: "Topics_ListEventTypes",
    call: (c, i) =>
      c.topicsListEventTypes(
        SUB(i),
        RG(i),
        str(i, "providerNamespace"),
        str(i, "resourceTypeName"),
        str(i, "resourceName")
      ),
  },
  {
    method: "DELETE",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Delete",
    call: async (c, i) => {
      await c.eventSubscriptionsDelete(str(i, "scope"), str(i, "eventSubscriptionName"));
      return "deleted";
    },
  },
  {
    method: "GET",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Get",
    call: (c, i) => c.eventSubscriptionsGet(str(i, "scope"), str(i, "eventSubscriptionName")),
  },
  {
    method: "PATCH",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_Update",
    body: eventSubscriptionUpdateSchema,
    call: (c, i) =>
      c.eventSubscriptionsUpdate(
        str(i, "scope"),
        str(i, "eventSubscriptionName"),
        bodyOf<EventSubscriptionUpdateParameters>(i)
      ),
  },
  {
    method: "PUT",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}",
    operationId: "EventSubscriptions_CreateOrUpdate",
    body: eventSubscriptionSchema,
    call: (c, i) =>
      c.eventSubscriptionsCreateOrUpdate(
        str(i, "scope"),
        str(i, "eventSubscriptionName"),
        bodyOf<EventSubscription>(i)
      ),
  },
  {
    method: "POST",
    path: "/{scope}/providers/Microsoft.EventGrid/eventSubscriptions/{eventSubscriptionName}/getFullUrl",
    operationId: "EventSubscriptions_GetFullUrl",
    call: (c, i) => c.eventSubscriptionsGetFullUrl(str(i, "scope"), str(i, "eventSubscriptionName")),
  },
];

/** `TopicTypes_Get` becomes `topic_types_get`, matching the published tool names. */
function toolName(operationId: string): string {
  return operationId
    .split("_")
    .map((part) =>
      part
        .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
        .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
        .toLowerCase()
    )
    .join("_");
}

function pathParams(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function buildSchema(row: ToolRow): z.ZodTypeAny {
  const names = pathParams(row.path);
  if (names.length === 0 && !row.body) {
    return emptySchema;
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of names) {
    if (isUnsafeKey(name)) {
      throw new Error(`Invalid path parameter name: ${name}`);
    }
    shape[name] = pathParam(name);
  }
  if (row.body) {
    shape.body = row.body;
  }
  return z.object(shape).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROWS.map((row) => {
    const schema = buildSchema(row);
    return defineTool(
      {
        name: toolName(row.operationId),
        description: `${row.operationId} (${row.method} ${row.path}) on the Azure Event Grid management API.`,
        method: row.method,
        path: row.path,
        operationId: row.operationId,
      },
      schema,
      (parsed): Promise<unknown> => row.call(client, parsed as Record<string, unknown>)
    );
  });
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name).slice(0, 64)}` }], isError: true };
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
