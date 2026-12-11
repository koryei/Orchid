import { z } from "zod";
import {
  ApiError,
  ComputeClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type Json,
  type OperationInput,
  type OperationId,
  type RequestOptions,
} from "./client";
import { assertSafeKey, sanitizePayload } from "./security";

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
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Compute API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2018-04-01-swagger";
const SERVER_VERSION = "2018-04-01";
const DEFAULT_API_VERSION = "2018-04-01";

/** Path parameter names contained in an OpenAPI path template. */
export function pathParameterNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function toolDescription(endpoint: EndpointSpec): string {
  return `Azure Compute ${endpoint.operationId}: ${endpoint.method} ${endpoint.path}. Returns the JSON response of the operation.`;
}

function hasRequestBody(method: string): boolean {
  return method !== "GET" && method !== "DELETE" && method !== "HEAD";
}

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

function buildInputSchema(template: string, method: string): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodString> = {};
  for (const name of pathParameterNames(template)) {
    pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  const withBody = hasRequestBody(method);
  return z
    .object({
      path: z.object(pathShape).strict().describe("Path parameters of the operation"),
      query: z
        .record(queryValueSchema)
        .optional()
        .describe("Query string parameters, e.g. api-version, $expand, $top"),
      body: withBody ? z.unknown().optional().describe("JSON request body") : z.never().optional(),
      signal: z.custom<AbortSignal>((value) => value !== null && typeof value === "object").optional(),
    })
    .strict();
}

/** Serialise an SDK result into an MCP text content block. */
function textResult(data: Json): McpToolResult {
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

interface ParsedInput {
  path?: Record<string, string | number>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ComputeClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildInputSchema(endpoint.path, endpoint.method);
    return {
      name: toolName(endpoint.operationId),
      description: toolDescription(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const value = parsed.data as ParsedInput;
        const operationInput: OperationInput = {};
        if (value.path) operationInput.path = value.path;
        if (value.query) operationInput.query = { "api-version": DEFAULT_API_VERSION, ...value.query };
        if (value.body !== undefined) operationInput.body = value.body;
        const options: RequestOptions = value.signal ? { signal: value.signal } : {};
        try {
          return textResult(await client.call(endpoint.operationId as OperationId, operationInput, options));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ComputeClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ComputeClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ComputeClient());

/** Assert a map of parameters uses only plain, non-polluting keys. */
export function assertPlainKeys(values: Record<string, unknown>): readonly string[] {
  const keys = Object.keys(values);
  for (const key of keys) {
    assertSafeKey(key);
  }
  return keys;
}

/** Sanitised copy of a JSON request body (null-prototype objects, bounded depth). */
export function sanitizeRequestBody(body: unknown): unknown {
  return sanitizePayload(body);
}
