import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  operationMethodName,
  type ClientOptions,
  type OperationParams,
} from "./client";
import { SPEC_OPERATIONS, type SpecOperation } from "./metadata";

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

/** Semantic MCP server exposing every operation of the Compute Engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-compute-beta-openapi";
const SERVER_VERSION = "0.0.1";

/** Path placeholders of a route, in order of appearance. */
export function pathPlaceholders(route: string): string[] {
  const names: string[] = [];
  for (const match of route.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function queryField(type: string): z.ZodTypeAny {
  if (type === "i") return z.number().int().optional();
  if (type === "b") return z.boolean().optional();
  if (type === "a") return z.array(z.union([z.string(), z.number()])).optional();
  return z.string().optional();
}

/** Strict Zod input schema for one operation. */
export function buildInputSchema(operation: SpecOperation): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const placeholder of pathPlaceholders(operation.path)) {
    shape[placeholder] = z.string().min(1).describe(`Path parameter ${placeholder}`);
  }
  for (const param of operation.queryParams) {
    shape[param.name] = queryField(param.type).describe(`Query parameter ${param.name}`);
  }
  if (operation.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function describeOperation(operation: SpecOperation): string {
  return `${operation.method} ${operation.path} (${operation.operationId})`;
}

function toParams(operation: SpecOperation, parsed: Record<string, unknown>): OperationParams {
  const query: Record<string, string | number | boolean | null | undefined> = {};
  const pathValues: Record<string, string | number> = {};
  for (const placeholder of pathPlaceholders(operation.path)) {
    const raw = parsed[placeholder];
    if (typeof raw === "string" || typeof raw === "number") {
      pathValues[placeholder] = raw;
    }
  }
  for (const param of operation.queryParams) {
    const raw = parsed[param.name];
    if (typeof raw === "string" || typeof raw === "number" || typeof raw === "boolean") {
      query[param.name] = raw;
    }
  }
  const params: OperationParams = { path: pathValues, query };
  if (parsed.body !== undefined) {
    params.body = parsed.body;
  }
  return params;
}

function buildTool(client: OrchidClient, operation: SpecOperation): McpTool {
  const schema = buildInputSchema(operation);
  const name = operationMethodName(operation.operationId);
  return {
    name,
    description: `Execute ${describeOperation(operation)} against the Compute Engine API (beta).`,
    method: operation.method,
    path: operation.path,
    operationId: operation.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await client.call(operation.operationId, toParams(operation, parsed.data)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SPEC_OPERATIONS.map((operation) => buildTool(client, operation));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = byName.get(name);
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

/** Count of operations covered by this package. */
export const OPERATION_COUNT = SDK_ENDPOINTS.length;

export type { ClientOptions, SpecOperation };
