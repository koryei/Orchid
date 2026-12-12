import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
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

/** Semantic MCP server exposing every operation of the workspace diagnostics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME =
  "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-09-38";
const SERVER_VERSION = "0.0.1";

const IF_MATCH_REQUIRED = new Set<string>([
  "WorkspaceDiagnostic_Update",
  "WorkspaceDiagnostic_Delete",
  "WorkspaceApiDiagnostic_Update",
  "WorkspaceApiDiagnostic_Delete",
]);

const IF_MATCH_OPTIONAL = new Set<string>([
  "WorkspaceDiagnostic_CreateOrUpdate",
  "WorkspaceApiDiagnostic_CreateOrUpdate",
]);

const BODY_REQUIRED = new Set<string>([
  "WorkspaceDiagnostic_CreateOrUpdate",
  "WorkspaceDiagnostic_Update",
  "WorkspaceApiDiagnostic_CreateOrUpdate",
  "WorkspaceApiDiagnostic_Update",
]);

const SAFE_ENTITY_PATTERN = /^[^*#&+:<>?/\\]+$/;

function entitySchema(description: string, maxLength = 256): z.ZodString {
  return z.string().min(1).max(maxLength).regex(SAFE_ENTITY_PATTERN).describe(description);
}

function pathParamSchema(name: string): z.ZodTypeAny {
  switch (name) {
    case "subscriptionId":
      return entitySchema(
        "Subscription credentials which uniquely identify Microsoft Azure subscription",
        256
      );
    case "resourceGroupName":
      return entitySchema("The name of the resource group", 256);
    case "serviceName":
      return z
        .string()
        .min(1)
        .max(50)
        .regex(/^[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?$/)
        .describe("The name of the API Management service instance");
    case "workspaceId":
      return entitySchema("Workspace identifier within the service", 256);
    case "apiId":
      return entitySchema("API revision identifier", 256);
    case "diagnosticId":
      return entitySchema("Diagnostic identifier", 256);
    default:
      return z.string().min(1).describe(`Path parameter ${name}`);
  }
}

function queryExtras(endpoint: EndpointSpec): Record<string, z.ZodTypeAny> {
  const extras: Record<string, z.ZodTypeAny> = {};
  if (endpoint.method === "GET") {
    extras["$filter"] = z
      .string()
      .optional()
      .describe("OData filter; name supports ge, le, eq, ne, gt, lt and substringof, contains, startswith, endswith");
    extras["$top"] = z.number().int().min(1).optional().describe("Number of records to return");
    extras["$skip"] = z.number().int().min(0).optional().describe("Number of records to skip");
  }
  return extras;
}

function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const match of endpoint.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1];
    if (!key) continue;
    shape[key] = pathParamSchema(key);
  }
  Object.assign(shape, queryExtras(endpoint));
  shape["apiVersion"] = z
    .string()
    .min(1)
    .optional()
    .describe("Client API version override (defaults to 2023-09-01-preview)");
  if (IF_MATCH_REQUIRED.has(endpoint.operationId)) {
    shape["ifMatch"] = z
      .string()
      .min(1)
      .describe("ETag of the entity; use * for unconditional operations");
  } else if (IF_MATCH_OPTIONAL.has(endpoint.operationId)) {
    shape["ifMatch"] = z
      .string()
      .min(1)
      .optional()
      .describe("ETag of the entity; use * for unconditional operations");
  }
  if (BODY_REQUIRED.has(endpoint.operationId)) {
    shape["body"] = z.record(z.unknown()).describe("JSON request body");
  }
  return z.object(shape).strict();
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase();
}

function describeEndpoint(endpoint: EndpointSpec): string {
  const operation = endpoint.operationId.replace(/_/g, " ");
  return `Azure API Management ${operation} (${endpoint.method} ${endpoint.path})`;
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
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

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint);
  return {
    name: toolName(endpoint.operationId),
    description: describeEndpoint(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input) => {
      let parsed: Record<string, unknown>;
      try {
        parsed = inputSchema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      const { body, apiVersion, ...params } = parsed;
      const callOptions: { apiVersion?: string; body?: unknown } = {};
      if (typeof apiVersion === "string") {
        callOptions.apiVersion = apiVersion;
      }
      if (body !== undefined) {
        callOptions.body = body;
      }
      try {
        const result = await client.call<unknown>(endpoint.operationId, params, callOptions);
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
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

export type { ClientOptions };
