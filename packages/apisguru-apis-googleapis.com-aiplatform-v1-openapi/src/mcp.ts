import { z } from "zod";
import {
  AiplatformClient,
  ApiError,
  pathParams,
  type EndpointRow,
  type JsonObject,
  type PathValue,
  type QueryValue,
} from "./client";
import { ENDPOINT_ROWS } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Vertex AI API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-aiplatform-v1-openapi";
const SERVER_VERSION = "v1";

/** Path parameter: a plain resource name, never a traversal or control sequence. */
const pathParam = z
  .string()
  .min(1)
  .max(1024)
  .refine((value) => !value.includes("..") && !/[\r\n\u0000]/.test(value), "must be a plain resource name")
  .describe("Path parameter value");

/** Query parameter: scalar JSON value or a repeated scalar list. */
const queryValue = z.union([
  z.string().max(8192),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string().max(8192), z.number(), z.boolean()])).max(256),
]);

/**
 * Build the strict input schema for one operation: one required entry per
 * `{placeholder}` of the path, optional query parameters, optional JSON body.
 */
export function schemaFor(row: EndpointRow): z.ZodTypeAny {
  const pathShape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row.path)) pathShape[name] = pathParam;
  return z
    .object({
      path: z.object(pathShape).strict(),
      query: z.record(z.string(), queryValue).optional(),
      body: z.unknown().optional(),
      signal: z.unknown().optional(),
    })
    .strict()
    .describe(`${row.method} ${row.path}`);
}

/** Convert an operation id such as `aiplatform.projects.locations.models.list` to a tool name. */
export function toolNameFor(operationId: string): string {
  const parts = operationId.split(".").filter((part) => part.length > 0);
  const withoutService = parts[0] === "aiplatform" && parts.length > 1 ? parts.slice(1) : parts;
  return withoutService
    .join("_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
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

function uniqueName(base: string, used: Map<string, number>): string {
  const seen = used.get(base) ?? 0;
  used.set(base, seen + 1);
  return seen === 0 ? base : `${base}_${seen + 1}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AiplatformClient): readonly McpTool[] {
  const used = new Map<string, number>();
  return ENDPOINT_ROWS.map((row) => {
    const schema = schemaFor(row);
    const name = uniqueName(toolNameFor(row.operationId), used);
    return {
      name,
      description: `Call ${row.operationId} (${row.method} ${row.path}) on the Vertex AI API.`,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) return errorResult(parsed.error);
        const data = parsed.data as {
          path?: Record<string, PathValue>;
          query?: Record<string, QueryValue>;
          body?: unknown;
          signal?: unknown;
        };
        try {
          const result = await client.request<JsonObject>(row.method, row.path, {
            path: data.path,
            query: data.query,
            body: data.body,
            signal: data.signal instanceof AbortSignal ? data.signal : undefined,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AiplatformClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AiplatformClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AiplatformClient());
