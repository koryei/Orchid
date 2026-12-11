import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the Twilio Chat API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_chat_v1-1.55.0-openapi";
const SERVER_VERSION = "0.0.1";

const PATH_PARAM_RE = /\{([^}]+)\}/g;

/** Path parameter names embedded in an OpenAPI path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM_RE)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

/** Build the strict Zod input schema for one endpoint row. */
export function schemaFor(spec: EndpointSpec): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(spec.path)) {
    shape[snakeCase(name)] = z
      .string()
      .min(1)
      .describe(`Path parameter ${name} of ${spec.path}`);
  }
  if (spec.method === "GET") {
    shape.page_size = z.number().int().min(1).max(1000).optional().describe("How many resources per page");
    shape.page = z.number().int().min(0).optional().describe("The page index");
    shape.page_token = z.string().optional().describe("The page token");
  } else if (spec.method !== "DELETE") {
    shape.body = z
      .record(z.unknown())
      .optional()
      .describe("Form-encoded request body fields for this operation");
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

function toRecord(input: unknown): Record<string, unknown> {
  return typeof input === "object" && input !== null ? (input as Record<string, unknown>) : {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => {
    const inputSchema = schemaFor(spec);
    const names = pathParamNames(spec.path).map((name) => [name, snakeCase(name)] as const);
    return {
      name: `${snakeCase(spec.operationId)}`,
      description: `${spec.method} ${spec.path} (${spec.operationId}) on the Twilio Chat API.`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(`Invalid input for ${spec.operationId}: ${parsed.error.message}`));
        }
        const values = parsed.data;
        const pathParams: Record<string, string> = {};
        for (const [original, key] of names) {
          const value = values[key];
          if (typeof value === "string") {
            pathParams[original] = value;
          }
        }
        const query: Record<string, string | number> = {};
        for (const key of ["page_size", "page", "page_token"] as const) {
          const value = values[key];
          if (typeof value === "string" || typeof value === "number") {
            query[key === "page_size" ? "PageSize" : key === "page" ? "Page" : "PageToken"] = value;
          }
        }
        const rawBody = values.body;
        const body =
          typeof rawBody === "object" && rawBody !== null ? (rawBody as Record<string, unknown>) : undefined;
        try {
          const data = await client.call(spec.operationId, { pathParams, query, body });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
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
