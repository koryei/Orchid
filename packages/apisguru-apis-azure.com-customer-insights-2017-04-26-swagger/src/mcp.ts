import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type QueryValue,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Customer Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-customer-insights-2017-04-26-swagger";
const SERVER_VERSION = "0.0.1";

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-04-26");

const localeCodeSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Locale of the entity to retrieve, default is en-us");

const userIdSchema = z
  .string()
  .min(1)
  .describe("The user ID. Use * to retrieve hub level views");

const bodySchema = z
  .record(z.string(), z.unknown())
  .optional()
  .describe("JSON request body as described by the OpenAPI requestBody schema");

interface QueryParamSpec {
  readonly key: string;
  readonly name: string;
  readonly schema: z.ZodTypeAny;
}

const QUERY_PARAMS: Record<string, readonly QueryParamSpec[]> = {
  Interactions_ListByHub: [{ key: "localeCode", name: "locale-code", schema: localeCodeSchema }],
  Interactions_Get: [{ key: "localeCode", name: "locale-code", schema: localeCodeSchema }],
  Profiles_ListByHub: [{ key: "localeCode", name: "locale-code", schema: localeCodeSchema }],
  Profiles_Delete: [{ key: "localeCode", name: "locale-code", schema: localeCodeSchema }],
  Profiles_Get: [{ key: "localeCode", name: "locale-code", schema: localeCodeSchema }],
  Views_ListByHub: [{ key: "userId", name: "userId", schema: userIdSchema }],
  Views_Delete: [{ key: "userId", name: "userId", schema: userIdSchema }],
  Views_Get: [{ key: "userId", name: "userId", schema: userIdSchema }],
};

const BODY_OPERATIONS: ReadonlySet<string> = new Set([
  "Hubs_Update",
  "Hubs_CreateOrUpdate",
  "AuthorizationPolicies_CreateOrUpdate",
  "Connectors_CreateOrUpdate",
  "ConnectorMappings_CreateOrUpdate",
  "Images_GetUploadUrlForData",
  "Images_GetUploadUrlForEntityType",
  "Interactions_CreateOrUpdate",
  "Kpi_CreateOrUpdate",
  "Links_CreateOrUpdate",
  "Predictions_CreateOrUpdate",
  "Predictions_ModelStatus",
  "Profiles_CreateOrUpdate",
  "RelationshipLinks_CreateOrUpdate",
  "Relationships_CreateOrUpdate",
  "RoleAssignments_CreateOrUpdate",
  "Views_CreateOrUpdate",
]);

const PATH_PARAM_DESCRIPTIONS: Record<string, string> = {
  subscriptionId: "Subscription credentials which uniquely identify the Microsoft Azure subscription",
  resourceGroupName: "The name of the resource group",
  hubName: "The name of the hub",
  authorizationPolicyName: "The name of the authorization policy",
  connectorName: "The name of the connector",
  mappingName: "The name of the connector mapping",
  interactionName: "The name of the interaction",
  kpiName: "The name of the KPI",
  linkName: "The name of the link",
  predictionName: "The name of the prediction",
  profileName: "The name of the profile",
  relationshipLinkName: "The name of the relationship link",
  relationshipName: "The name of the relationship",
  assignmentName: "The name of the role assignment",
  viewName: "The name of the view",
  widgetTypeName: "The name of the widget type",
};

function placeholders(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function pathParamSchema(name: string): z.ZodString {
  const description = PATH_PARAM_DESCRIPTIONS[name] ?? `Path parameter ${name}`;
  return z.string().min(1).describe(description);
}

function endpointOf(operationId: string): EndpointSpec {
  const endpoint = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!endpoint) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return endpoint;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function humanOperation(operationId: string): string {
  return operationId
    .replace(/_/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function schemaFor(operationId: string): z.ZodObject<z.ZodRawShape> {
  const endpoint = endpointOf(operationId);
  const shape: z.ZodRawShape = {};
  for (const name of placeholders(endpoint.path)) {
    shape[name] = pathParamSchema(name);
  }
  shape["apiVersion"] = apiVersionSchema;
  for (const spec of QUERY_PARAMS[operationId] ?? []) {
    shape[spec.key] = spec.schema;
  }
  if (BODY_OPERATIONS.has(operationId)) {
    shape["body"] = bodySchema;
  }
  return z.object(shape).strict();
}

function field(source: object, name: string): unknown {
  for (const [key, value] of Object.entries(source)) {
    if (key === name) {
      return value;
    }
  }
  return undefined;
}

function pathParamsFrom(source: object): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value === "string") {
      out[key] = value;
    }
  }
  return out;
}

function queryFrom(source: object, specs: readonly QueryParamSpec[]): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const spec of specs) {
    const value = field(source, spec.key);
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[spec.name] = value;
    }
  }
  return out;
}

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

async function runOperation(
  client: OrchidClient,
  operationId: string,
  schema: z.ZodObject<z.ZodRawShape>,
  input: unknown
): Promise<McpToolResult> {
  let parsed: Record<string, unknown>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    const data = await client.request(operationId, {
      pathParams: pathParamsFrom(parsed),
      query: queryFrom(parsed, QUERY_PARAMS[operationId] ?? []),
      body: field(parsed, "body"),
    });
    return textResult(data);
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = schemaFor(endpoint.operationId);
  return {
    name: toolName(endpoint.operationId),
    description: `Azure Customer Insights: ${humanOperation(endpoint.operationId)} (${endpoint.method} ${endpoint.path}).`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input: unknown) => runOperation(client, endpoint.operationId, schema, input),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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
