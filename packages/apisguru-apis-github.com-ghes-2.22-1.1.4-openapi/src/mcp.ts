import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type PathParams,
  type QueryValue,
  type RequestParams,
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

/** Semantic MCP server exposing every operation of the GitHub REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-2.22-1.1.4-openapi";
const SERVER_VERSION = "0.0.1";

const placeholderPattern = /\{([^}]+)\}/g;

/** Query parameter value accepted by a tool: scalars or repeated scalars. */
const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number(), z.boolean()])),
]);

/** Request body accepted by a tool: arbitrary JSON value or raw text. */
const bodySchema = z.union([
  z.record(z.unknown()),
  z.array(z.unknown()),
  z.string(),
  z.number(),
  z.boolean(),
  z.null(),
]);

/** Builds the strict input schema of one endpoint from its path placeholders. */
function buildInputSchema(path: string): z.ZodTypeAny {
  const placeholders = [...path.matchAll(placeholderPattern)].map((match) => match[1] ?? "");
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of placeholders) {
    pathShape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter "${name}" substituted into ${path}`);
  }
  return z
    .object({
      path: z.object(pathShape).strict().optional(),
      query: z.record(queryValueSchema).optional(),
      body: bodySchema.optional(),
      rawBody: z.string().optional(),
      contentType: z.string().min(1).optional(),
      headers: z.record(z.string()).optional(),
    })
    .strict();
}

/** Human readable description of one endpoint. */
function describeEndpoint(method: string, path: string, operationId: string): string {
  return `${method} ${path} (operationId: ${operationId}) from the GitHub Enterprise Server 2.22 REST API.`;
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

/** Input shape understood by every generated tool. */
interface ToolInput {
  path?: PathParams;
  query?: Record<string, QueryValue | readonly (string | number | boolean)[]>;
  body?: unknown;
  rawBody?: string;
  contentType?: string;
  headers?: Record<string, string>;
}

/** Normalises tool input into SDK request parameters. */
function toRequestParams(input: ToolInput): RequestParams {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input.query ?? {})) {
    query[key] = Array.isArray(value) ? value.join(",") : (value as QueryValue);
  }
  return {
    path: input.path,
    query,
    body: input.body,
    rawBody: input.rawBody,
    contentType: input.contentType,
    headers: input.headers,
  };
}

/** Builds the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const used = new Set<string>();
  const tools: McpTool[] = [];
  for (const endpoint of SDK_ENDPOINTS) {
    let name = endpoint.operationId;
    let suffix = 2;
    while (used.has(name)) {
      name = `${endpoint.operationId}_${suffix}`;
      suffix += 1;
    }
    used.add(name);
    const schema = buildInputSchema(endpoint.path);
    tools.push({
      name,
      description: describeEndpoint(endpoint.method, endpoint.path, endpoint.operationId),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const data = await client.request(
            endpoint.method,
            endpoint.path,
            toRequestParams(parsed.data as ToolInput)
          );
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    });
  }
  return tools;
}

/** Builds a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
