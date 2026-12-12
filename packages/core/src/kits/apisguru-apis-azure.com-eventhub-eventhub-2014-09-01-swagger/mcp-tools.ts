import { z } from "zod";
import { ApiError } from "./errors";
import { OrchidClient } from "./client";
import { SDK_ENDPOINTS } from "./routes";
import type { EndpointSpec, Params, RequestOptions, Shape } from "./types";
import {
  apiVersionSchema,
  consumerGroupCreateSchema,
  eventHubCreateSchema,
  inspectInput,
  nameToCheckSchema,
  namespaceCreateSchema,
  namespaceUpdateSchema,
  pathParamSchema,
  ruleCreateSchema,
} from "./mcp-schemas";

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

/** Semantic MCP server exposing every operation of the Azure Event Hub management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-eventhub-eventhub-2014-09-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Strict object schema: path placeholders, `apiVersion` and optional extras. */
function objectSchema(names: readonly string[], extra: z.ZodRawShape = {}): z.ZodTypeAny {
  const shape: z.ZodRawShape = {};
  for (const name of names) {
    shape[name] = pathParamSchema(name);
  }
  shape.apiVersion = apiVersionSchema;
  return z.object({ ...shape, ...extra }).strict();
}

const operationsSchema = objectSchema([]);
const nameCheckSchema = objectSchema(["subscriptionId"], { name: nameToCheckSchema });
const subscriptionOnlySchema = objectSchema(["subscriptionId"]);
const resourceGroupOnlySchema = objectSchema(["subscriptionId", "resourceGroupName"]);
const namespaceSchema = objectSchema(["subscriptionId", "resourceGroupName", "namespaceName"]);
const namespaceRuleSchema = objectSchema([
  "subscriptionId",
  "resourceGroupName",
  "namespaceName",
  "authorizationRuleName",
]);
const eventHubSchema = objectSchema(["subscriptionId", "resourceGroupName", "namespaceName", "eventHubName"]);
const eventHubRuleSchema = objectSchema([
  "subscriptionId",
  "resourceGroupName",
  "namespaceName",
  "eventHubName",
  "authorizationRuleName",
]);
const consumerGroupSchema = objectSchema([
  "subscriptionId",
  "resourceGroupName",
  "namespaceName",
  "eventHubName",
  "consumerGroupName",
]);
const namespaceCreateInputSchema = objectSchema(["subscriptionId", "resourceGroupName", "namespaceName"], {
  parameters: namespaceCreateSchema,
});
const namespaceUpdateInputSchema = objectSchema(["subscriptionId", "resourceGroupName", "namespaceName"], {
  parameters: namespaceUpdateSchema,
});
const namespaceRuleCreateInputSchema = objectSchema(
  ["subscriptionId", "resourceGroupName", "namespaceName", "authorizationRuleName"],
  { parameters: ruleCreateSchema }
);
const eventHubCreateInputSchema = objectSchema(
  ["subscriptionId", "resourceGroupName", "namespaceName", "eventHubName"],
  { parameters: eventHubCreateSchema }
);
const eventHubRuleCreateInputSchema = objectSchema(
  ["subscriptionId", "resourceGroupName", "namespaceName", "eventHubName", "authorizationRuleName"],
  { parameters: ruleCreateSchema }
);
const consumerGroupCreateInputSchema = objectSchema(
  ["subscriptionId", "resourceGroupName", "namespaceName", "eventHubName", "consumerGroupName"],
  { parameters: consumerGroupCreateSchema }
);

type Parsed = Record<string, unknown>;
type Executor = (client: OrchidClient, parsed: Parsed) => Promise<unknown>;
type ToolRow = readonly [operationId: string, description: string, schema: z.ZodTypeAny, exec: Executor];

function opts(parsed: Parsed): RequestOptions {
  return { apiVersion: parsed.apiVersion as string | undefined };
}

function pathOf(parsed: Parsed, names: readonly string[]): Params {
  const params: Params = {};
  for (const name of names) {
    params[name] = String(parsed[name]);
  }
  return params;
}

function bodyOf(parsed: Parsed): Shape {
  return parsed.parameters as Shape;
}

async function removed(task: Promise<unknown>): Promise<null> {
  await task;
  return null;
}

const NS = ["resourceGroupName", "namespaceName"] as const;
const NS_RULE = [...NS, "authorizationRuleName"] as const;
const HUB = [...NS, "eventHubName"] as const;
const HUB_RULE = [...HUB, "authorizationRuleName"] as const;
const GROUP = [...HUB, "consumerGroupName"] as const;

/** One row per OpenAPI operation: description, input schema and SDK dispatch. */
const ROWS: readonly ToolRow[] = [
  [
    "Operations_List",
    "Lists all of the available Event Hub REST API operations.",
    operationsSchema,
    (c, v) => c.listOperations(opts(v)),
  ],
  [
    "Namespaces_CheckNameAvailability",
    "Check the given Namespace name availability.",
    nameCheckSchema,
    (c, v) => c.checkNameAvailability({ name: String(v.name) }, opts(v)),
  ],
  [
    "Namespaces_CheckNameSpaceAvailability",
    "Check the given Namespace name availability (legacy endpoint).",
    nameCheckSchema,
    (c, v) => c.checkNamespaceAvailability({ name: String(v.name) }, opts(v)),
  ],
  [
    "Namespaces_ListBySubscription",
    "Lists all the available Namespaces within a subscription, irrespective of resource groups.",
    subscriptionOnlySchema,
    (c, v) => c.listNamespacesBySubscription(opts(v)),
  ],
  [
    "Namespaces_ListByResourceGroup",
    "Lists the available Namespaces within a resource group.",
    resourceGroupOnlySchema,
    (c, v) => c.listNamespacesByResourceGroup(String(v.resourceGroupName), opts(v)),
  ],
  [
    "Namespaces_Get",
    "Gets the description of the specified namespace.",
    namespaceSchema,
    (c, v) => c.getNamespace(pathOf(v, NS), opts(v)),
  ],
  [
    "Namespaces_CreateOrUpdate",
    "Creates or updates a namespace (long running operation).",
    namespaceCreateInputSchema,
    (c, v) => c.createOrUpdateNamespace(pathOf(v, NS), bodyOf(v), opts(v)),
  ],
  [
    "Namespaces_Update",
    "Creates or updates a namespace resource manifest (idempotent update).",
    namespaceUpdateInputSchema,
    (c, v) => c.updateNamespace(pathOf(v, NS), bodyOf(v), opts(v)),
  ],
  [
    "Namespaces_Delete",
    "Deletes an existing namespace and all associated resources (long running operation).",
    namespaceSchema,
    (c, v) => removed(c.deleteNamespace(pathOf(v, NS), opts(v))),
  ],
  [
    "Namespaces_ListAuthorizationRules",
    "Gets a list of authorization rules for a Namespace.",
    namespaceSchema,
    (c, v) => c.listAuthorizationRules(pathOf(v, NS), opts(v)),
  ],
  [
    "Namespaces_ListPostAuthorizationRules",
    "Gets a list of authorization rules for a Namespace using POST.",
    namespaceSchema,
    (c, v) => c.listPostAuthorizationRules(pathOf(v, NS), opts(v)),
  ],
  [
    "Namespaces_GetAuthorizationRule",
    "Gets an AuthorizationRule for a Namespace by rule name.",
    namespaceRuleSchema,
    (c, v) => c.getAuthorizationRule(pathOf(v, NS_RULE), opts(v)),
  ],
  [
    "Namespaces_PostAuthorizationRule",
    "Gets an AuthorizationRule for a Namespace by rule name using POST.",
    namespaceRuleSchema,
    (c, v) => c.postAuthorizationRule(pathOf(v, NS_RULE), opts(v)),
  ],
  [
    "Namespaces_CreateOrUpdateAuthorizationRule",
    "Creates or updates an AuthorizationRule for a Namespace.",
    namespaceRuleCreateInputSchema,
    (c, v) => c.createOrUpdateAuthorizationRule(pathOf(v, NS_RULE), bodyOf(v), opts(v)),
  ],
  [
    "Namespaces_DeleteAuthorizationRule",
    "Deletes an AuthorizationRule for a Namespace.",
    namespaceRuleSchema,
    (c, v) => removed(c.deleteAuthorizationRule(pathOf(v, NS_RULE), opts(v))),
  ],
  [
    "EventHubs_ListAll",
    "Gets all the Event Hubs in a Namespace.",
    namespaceSchema,
    (c, v) => c.listEventHubs(pathOf(v, NS), opts(v)),
  ],
  [
    "EventHubs_Get",
    "Gets an Event Hub description for the specified Event Hub.",
    eventHubSchema,
    (c, v) => c.getEventHub(pathOf(v, HUB), opts(v)),
  ],
  [
    "EventHubs_CreateOrUpdate",
    "Creates or updates a new Event Hub as a nested resource within a Namespace.",
    eventHubCreateInputSchema,
    (c, v) => c.createOrUpdateEventHub(pathOf(v, HUB), bodyOf(v), opts(v)),
  ],
  [
    "EventHubs_Delete",
    "Deletes an Event Hub from the specified Namespace and resource group.",
    eventHubSchema,
    (c, v) => removed(c.deleteEventHub(pathOf(v, HUB), opts(v))),
  ],
  [
    "EventHubs_ListAuthorizationRules",
    "Gets the authorization rules for an Event Hub.",
    eventHubSchema,
    (c, v) => c.listEventHubAuthorizationRules(pathOf(v, HUB), opts(v)),
  ],
  [
    "EventHubs_GetAuthorizationRule",
    "Gets an AuthorizationRule for an Event Hub by rule name.",
    eventHubRuleSchema,
    (c, v) => c.getEventHubAuthorizationRule(pathOf(v, HUB_RULE), opts(v)),
  ],
  [
    "EventHubs_PostAuthorizationRule",
    "Gets an AuthorizationRule for an Event Hub by rule name using POST.",
    eventHubRuleSchema,
    (c, v) => c.postEventHubAuthorizationRule(pathOf(v, HUB_RULE), opts(v)),
  ],
  [
    "EventHubs_CreateOrUpdateAuthorizationRule",
    "Creates or updates an AuthorizationRule for the specified Event Hub.",
    eventHubRuleCreateInputSchema,
    (c, v) => c.createOrUpdateEventHubAuthorizationRule(pathOf(v, HUB_RULE), bodyOf(v), opts(v)),
  ],
  [
    "EventHubs_DeleteAuthorizationRule",
    "Deletes an Event Hub AuthorizationRule.",
    eventHubRuleSchema,
    (c, v) => removed(c.deleteEventHubAuthorizationRule(pathOf(v, HUB_RULE), opts(v))),
  ],
  [
    "ConsumerGroups_ListAll",
    "Gets all the consumer groups in a Namespace for an Event Hub.",
    eventHubSchema,
    (c, v) => c.listConsumerGroups(pathOf(v, HUB), opts(v)),
  ],
  [
    "ConsumerGroups_Get",
    "Gets a description for the specified consumer group.",
    consumerGroupSchema,
    (c, v) => c.getConsumerGroup(pathOf(v, GROUP), opts(v)),
  ],
  [
    "ConsumerGroups_CreateOrUpdate",
    "Creates or updates an Event Hubs consumer group as a nested resource within a Namespace.",
    consumerGroupCreateInputSchema,
    (c, v) => c.createOrUpdateConsumerGroup(pathOf(v, GROUP), bodyOf(v), opts(v)),
  ],
  [
    "ConsumerGroups_Delete",
    "Deletes a consumer group from the specified Event Hub and resource group.",
    consumerGroupSchema,
    (c, v) => removed(c.deleteConsumerGroup(pathOf(v, GROUP), opts(v))),
  ],
];

const ROWS_BY_OP = new Map<string, ToolRow>(ROWS.map((row) => [row[0], row]));

/** `Namespaces_Get` becomes `namespaces_get`, the MCP tool naming convention. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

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

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Parsed) => Promise<unknown>
): Promise<McpToolResult> {
  const guardMessage = inspectInput(input);
  if (guardMessage !== null) {
    return errorResult(new Error(guardMessage));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data as Parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Bind one OpenAPI operation to a semantic, schema-validated MCP tool. */
function makeTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const row = ROWS_BY_OP.get(endpoint.operationId);
  if (row === undefined) {
    throw new Error(`No MCP row for operation: ${endpoint.operationId}`);
  }
  const [operationId, description, schema, exec] = row;
  return {
    name: toolName(operationId),
    description,
    method: endpoint.method,
    path: endpoint.path,
    operationId,
    inputSchema: schema,
    handler: (input) => run(schema, input, (parsed) => exec(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => makeTool(client, endpoint));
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

export type { ClientOptions } from "./types";
