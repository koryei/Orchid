import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type JsonObject } from "./client";
import { ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the NetBox API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-netboxdemo.com-2.8-openapi";
const SERVER_VERSION = "0.0.1";

/** A path/id segment: positive integers and slugs are both accepted by NetBox. */
const pathParamSchema = z.union([z.string().min(1), z.number()]);

/** Free-form query value. */
const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build the strict Zod input schema for one endpoint. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of endpoint.pathParams) {
    shape[name] = pathParamSchema.describe(`Path parameter ${name}`);
  }
  if (endpoint.queryParams.length > 0) {
    const queryShape: Record<string, z.ZodTypeAny> = {};
    for (const name of endpoint.queryParams) {
      queryShape[name] = queryValueSchema.optional();
    }
    shape.query = z.object(queryShape).strict().optional().describe("Query string parameters");
  }
  if (endpoint.hasBody) {
    shape.body = z.record(z.string(), z.unknown()).optional().describe("JSON request body");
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

interface ParsedInput {
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: JsonObject;
  readonly pathParams: Record<string, string | number>;
}

function splitInput(endpoint: EndpointSpec, input: unknown): ParsedInput {
  const raw = (input ?? {}) as Record<string, unknown>;
  const pathParams: Record<string, string | number> = {};
  for (const name of endpoint.pathParams) {
    const value = raw[name];
    if (typeof value === "string" || typeof value === "number") pathParams[name] = value;
  }
  const query: Record<string, string | number | boolean> = {};
  const rawQuery = raw.query;
  if (rawQuery && typeof rawQuery === "object") {
    for (const [key, value] of Object.entries(rawQuery as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      }
    }
  }
  const rawBody = raw.body;
  const body = rawBody && typeof rawBody === "object" ? (rawBody as JsonObject) : undefined;
  return { query, body, pathParams };
}

/** Build one MCP tool bound to an endpoint and a client. */
export function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint);
  return {
    name: endpoint.name,
    description: endpoint.description,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(`Invalid input: ${parsed.error.message}`));
      }
      const { query, body, pathParams } = splitInput(endpoint, parsed.data);
      try {
        const data = await client.requestEndpoint(endpoint.method, endpoint.path, {
          pathParams,
          query,
          body,
        });
        return textResult(data ?? null);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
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
