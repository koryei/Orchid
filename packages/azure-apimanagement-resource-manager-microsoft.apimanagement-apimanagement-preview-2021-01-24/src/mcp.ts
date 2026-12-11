import { z } from "zod";
import { ApiManagementClient, ApiError } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the API Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-24";
const SERVER_VERSION = "2021-01-01-preview";

const PATH_PLACEHOLDER = /\{([^}]+)\}/g;

/** Path parameter names of an endpoint, in order of appearance. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PLACEHOLDER)) {
    const name = match[1];
    if (name && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Human readable description of an endpoint. */
function describe(spec: EndpointSpec): string {
  const params = pathParamNames(spec.path);
  const tail = params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "";
  return `Azure API Management operation ${spec.operationId}: ${spec.method} ${spec.path}.${tail}`;
}

/** Tool name derived from the OpenAPI operationId (`Api_Get` -> `api_get`). */
function toolName(spec: EndpointSpec): string {
  return spec.operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

/** Zod input schema generated from the endpoint's path template. */
function inputSchema(spec: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(spec.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query string parameters, e.g. {\"$filter\": \"name eq 'api'\"}");
  shape.body = z.unknown().optional().describe("JSON request body for write operations");
  shape.headers = z
    .record(z.string(), z.string())
    .optional()
    .describe("Extra request headers, e.g. {\"If-Match\": \"*\"}");
  return z.object(shape);
}

/** Parsed shape of a generated tool input. */
interface ToolInput {
  readonly [key: string]: unknown;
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

function scalarQuery(value: unknown): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
      if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
        out[key] = raw;
      }
    }
  }
  return out;
}

function stringHeaders(value: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [key, raw] of Object.entries(value as Record<string, unknown>)) {
      if (typeof raw === "string") {
        out[key] = raw;
      }
    }
  }
  return out;
}

/** Build one MCP tool for an endpoint. */
function buildTool(client: ApiManagementClient, spec: EndpointSpec): McpTool {
  const schema = inputSchema(spec);
  const params = pathParamNames(spec.path);
  return {
    name: toolName(spec),
    description: describe(spec),
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as ToolInput;
      const pathParams: Record<string, string> = {};
      for (const name of params) {
        pathParams[name] = String(values[name]);
      }
      try {
        const result = await client.request(spec.method, spec.path, {
          pathParams,
          query: scalarQuery(values.query),
          body: values.body,
          headers: stringHeaders(values.headers),
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) for a client. */
export function createMcpTools(client: ApiManagementClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => buildTool(client, spec));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ApiManagementClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ApiManagementClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ApiManagementClient());
