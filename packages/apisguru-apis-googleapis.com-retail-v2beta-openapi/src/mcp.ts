/**
 * Semantic MCP server for the Vertex AI Search for Retail API (v2beta).
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  ApiError,
  RetailClient,
  SDK_ENDPOINTS,
  type EndpointSpec,
  type QueryValue,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Retail API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-retail-v2beta-openapi";
const SERVER_VERSION = "0.0.1";
const PATH_TOKEN = /\{([^{}]+)\}/g;

function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_TOKEN)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function humanize(operationId: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[.\s]+/)
    .filter((word) => word.length > 0)
    .map((word) => word.toLowerCase());
  if (words.length === 0) {
    return "operation";
  }
  const [first, ...rest] = words;
  const head = `${first ?? "operation"}`;
  return [head.charAt(0).toUpperCase() + head.slice(1), ...rest].join(" ");
}

function toolName(operationId: string): string {
  const trimmed = operationId.startsWith("retail.") ? operationId.slice("retail.".length) : operationId;
  return trimmed
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[.\-]+/g, "_")
    .toLowerCase();
}

function buildInputSchema(path: string) {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .string()
      .min(1)
      .describe(`Path parameter \`${name}\` of the resource name template.`);
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Additional query-string parameters (pageSize, pageToken, filter, ...).");
  shape.body = z.unknown().optional().describe("JSON request body for write operations.");
  return z.object(shape).strict();
}

interface SplitInput {
  pathParams: Record<string, string>;
  options: RequestOptions;
}

function splitInput(input: unknown, names: readonly string[]): SplitInput {
  const values: Record<string, unknown> =
    typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
  const pathParams: Record<string, string> = {};
  for (const name of names) {
    const value = values[name];
    pathParams[name] = typeof value === "string" ? value : String(value);
  }
  const options: RequestOptions = {};
  const query = values.query;
  if (query !== null && typeof query === "object" && !Array.isArray(query)) {
    options.query = query as Record<string, QueryValue>;
  }
  if (values.body !== undefined) {
    options.body = values.body;
  }
  return { pathParams, options };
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function buildTool(client: RetailClient, endpoint: EndpointSpec): McpTool {
  const schema = buildInputSchema(endpoint.path);
  const names = pathParamNames(endpoint.path);
  return {
    name: toolName(endpoint.operationId),
    description: `${humanize(endpoint.operationId)}: ${endpoint.method} ${endpoint.path}.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (parsed) => {
        const { pathParams, options } = splitInput(parsed, names);
        return client.request(endpoint.method, endpoint.path, pathParams, options);
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: RetailClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: RetailClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new RetailClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new RetailClient());
