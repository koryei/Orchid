import { z } from "zod";
import { ApiError, OrchidClient, type CallArgs } from "./client";
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Fact Finder API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-naviplancentral.com-factfinder-v1-swagger";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM = /\{([^}]+)\}/g;

/** Path parameter names of a template such as `/api/Accounts/{id}`. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(PATH_PARAM)].map((match) => match[1] ?? "");
}

function toolName(method: string, path: string, operationId: string): string {
  const slug = operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${method.toLowerCase()}_${slug || path.replace(/[^A-Za-z0-9]+/g, "_").toLowerCase()}`;
}

/** Build a strict Zod input schema from a row's path parameters. */
export function schemaForRow(row: EndpointRow): z.ZodTypeAny {
  const [method, path] = row;
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z
      .union([z.number().int(), z.string().min(1)])
      .describe(`Path parameter "${name}" substituted into ${path}`);
  }
  if (method === "POST" || method === "PUT" || method === "PATCH") {
    shape.body = z
      .unknown()
      .optional()
      .describe("JSON request body sent as application/json (see the OpenAPI schema)");
  }
  shape.query = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query-string parameters accepted by this operation");
  return z.object(shape).strict();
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

function toArgs(row: EndpointRow, input: unknown): CallArgs {
  const [method, path] = row;
  const parsed = schemaForRow(row).parse(input) as Record<string, unknown>;
  const pathParams: Record<string, string | number> = {};
  for (const name of pathParamNames(path)) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      pathParams[name] = value;
    }
  }
  const args: CallArgs = { pathParams };
  const query = parsed.query;
  if (query && typeof query === "object") {
    args.query = query as Record<string, string | number | boolean>;
  }
  if (parsed.body !== undefined && method !== "GET") {
    args.body = parsed.body;
  }
  return args;
}

function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const schema = schemaForRow(row);
  return {
    name: toolName(method, path, operationId),
    description: `${method} ${path} - ${operationId} from the NaviPlan Fact Finder API.`,
    method,
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        const args = toArgs(row, input);
        return textResult(await client.call(method, path, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (one tool per OpenAPI operation) for a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row: EndpointRow) => buildTool(client, row));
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
