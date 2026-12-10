import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type RequestOptions } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";
import { OPERATION_PARAMS } from "./operation-params";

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

/** Semantic MCP server exposing every operation of the REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghec-1.1.4-openapi";
const SERVER_VERSION = "0.0.1";
const PLACEHOLDER = /\{([^}]+)\}/g;

const scalar = z.union([z.string(), z.number(), z.boolean()]);

function pathNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(PLACEHOLDER)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function toolName(endpoint: EndpointSpec): string {
  const base = endpoint.operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return `${endpoint.method.toLowerCase()}_${base}`.toLowerCase();
}

function buildSchema(endpoint: EndpointSpec): z.ZodTypeAny {
  const params = OPERATION_PARAMS[`${endpoint.method} ${endpoint.path}`];
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathNames(endpoint.path)) {
    pathShape[name] = z.union([z.string(), z.number()]).describe(`Path parameter "${name}"`);
  }
  const queryShape: Record<string, z.ZodTypeAny> = {};
  for (const name of params?.query ?? []) {
    queryShape[name] = scalar.optional().describe(`Query parameter "${name}"`);
  }

  const shape: Record<string, z.ZodTypeAny> = {};
  if (Object.keys(pathShape).length > 0) {
    shape.path = z.object(pathShape).strict().describe("Values for the path placeholders");
  }
  if (Object.keys(queryShape).length > 0) {
    shape.query = z.object(queryShape).strict().describe("Query string parameters").optional();
  }
  if (params?.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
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

function createTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildSchema(endpoint);
  return {
    name: toolName(endpoint),
    description: `${endpoint.operationId} — ${endpoint.method} ${endpoint.path}`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const value = parsed.data as RequestOptions;
      try {
        return textResult(
          await client.request(endpoint.method, endpoint.path, {
            path: value.path,
            query: value.query,
            body: value.body,
          })
        );
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const seen = new Set<string>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    const tool = createTool(client, endpoint);
    let name = tool.name;
    let suffix = 2;
    while (seen.has(name)) {
      name = `${tool.name}_${suffix}`;
      suffix += 1;
    }
    seen.add(name);
    tools.push(name === tool.name ? tool : { ...tool, name });
  }
  return tools;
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
