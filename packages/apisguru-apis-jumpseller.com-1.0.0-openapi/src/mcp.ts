import { z } from "zod";
import { ApiError, JumpsellerClient, pathParams, type CallOptions, type ClientOptions, type QueryValue } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Jumpseller API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-jumpseller.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

function toSnake(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function tagOf(endpoint: EndpointSpec): string {
  const first = endpoint.path.split("/").filter((segment) => segment.length > 0)[0] ?? "root";
  return first.replace(/\.json$/, "");
}

/** Build a strict Zod input schema from an endpoint row's path parameters. */
export function schemaFor(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(endpoint.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape["query"] = z.record(queryValue).optional().describe("Extra query-string parameters");
  if (endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "DELETE") {
    shape["body"] = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "null" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toCallOptions(input: Record<string, unknown>, endpoint: EndpointSpec): CallOptions {
  const pathValues: Record<string, string | number> = {};
  for (const name of pathParams(endpoint.path)) {
    const value = input[name];
    if (typeof value === "string" || typeof value === "number") {
      pathValues[name] = value;
    }
  }
  const queryInput = input["query"];
  const query: Record<string, QueryValue> = {};
  if (queryInput && typeof queryInput === "object") {
    for (const [key, value] of Object.entries(queryInput as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  const options: CallOptions = { pathParams: pathValues, query };
  if (input["body"] !== undefined) {
    options.body = input["body"];
  }
  return options;
}

function buildTool(client: JumpsellerClient, endpoint: EndpointSpec, name: string): McpTool {
  const inputSchema = schemaFor(endpoint);
  return {
    name,
    description: `${endpoint.method} ${endpoint.path} (${tagOf(endpoint)} operation ${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      try {
        const values = parsed.data as Record<string, unknown>;
        return textResult(await client.call(endpoint.method, endpoint.path, toCallOptions(values, endpoint)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client (100% endpoint parity). */
export function createMcpTools(client: JumpsellerClient): readonly McpTool[] {
  const used = new Set<string>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    const base = toSnake(endpoint.operationId);
    let name = base;
    let suffix = 2;
    while (used.has(name)) {
      name = `${base}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    tools.push(buildTool(client, endpoint, name));
  }
  return tools;
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: JumpsellerClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new JumpsellerClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new JumpsellerClient());

export type { ClientOptions };
