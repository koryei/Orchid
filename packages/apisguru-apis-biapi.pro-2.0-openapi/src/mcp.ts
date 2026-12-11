import { z } from "zod";
import {
  ApiError,
  BiapiClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonValue,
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
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Budgea API 2.0. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-biapi.pro-2.0-openapi";
const SERVER_VERSION = "2.0.0";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

function pathParamSchema(name: string): z.ZodTypeAny {
  const schema = /^id/i.test(name) ? z.union([z.number().int(), z.string().min(1)]) : z.string().min(1);
  return schema.describe(`Path parameter \`${name}\` of the OpenAPI operation`);
}

/** Build the strict Zod input schema of one endpoint straight from its path template. */
export function buildInputSchema(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathParamSchema(name);
  }
  shape.query = z
    .record(z.string(), queryValueSchema)
    .optional()
    .describe("Query-string parameters of the operation");
  shape.body = z
    .union([z.record(z.string(), z.unknown()), z.array(z.unknown()), z.string()])
    .optional()
    .describe("JSON request body of the operation");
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

function describeEndpoint(endpoint: EndpointSpec): string {
  return `Call ${endpoint.method} ${endpoint.path} on the Budgea API 2.0 (operationId: ${endpoint.operationId}).`;
}

function buildTool(client: BiapiClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint.path);
  const paramNames = pathParamNames(endpoint.path);
  return {
    name: endpoint.operationId,
    description: describeEndpoint(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string | number> = {};
      for (const name of paramNames) {
        const value = data[name];
        if (typeof value === "string" || typeof value === "number") {
          pathParams[name] = value;
        }
      }
      const query = (data.query ?? {}) as Record<string, QueryValue>;
      const body = data.body as JsonValue | undefined;
      try {
        const result = await client.request(endpoint.method, endpoint.path, { pathParams, query, body });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue for every OpenAPI operation bound to a client. */
export function createMcpTools(client: BiapiClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BiapiClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BiapiClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BiapiClient());

export type { ClientOptions };
