import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type EndpointSpec } from "./client";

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

/** Semantic MCP server exposing every operation of the ClickSend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly {
    name: string;
    description: string;
    inputSchema: z.ZodTypeAny;
  }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-clicksend.com-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const pathValue = z.union([z.string(), z.number()]);

const queryValue = z.union([z.string(), z.number(), z.boolean(), z.null()]);

/** Placeholder names of a path template (`{}` and `?k=` style included). */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const raw = (match[1] ?? "").trim();
    const name = raw.split("?")[0]?.split("&")[0] ?? raw;
    if (name.length > 0 && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const names = pathParamNames(endpoint.path);
  const shape: z.ZodRawShape = {};
  if (names.length > 0) {
    const pathShape: z.ZodRawShape = {};
    for (const name of names) {
      pathShape[name] = pathValue.describe(`Path parameter "${name}".`);
    }
    shape.pathParams = z.object(pathShape).strict().describe("Values for the path placeholders.");
  } else {
    shape.pathParams = z
      .record(pathValue)
      .optional()
      .describe("No path placeholders are required for this operation.");
  }
  shape.query = z
    .record(queryValue)
    .optional()
    .describe("Query-string parameters, including those embedded in the path template.");
  if (endpoint.method !== "GET" && endpoint.method !== "HEAD") {
    shape.body = z.unknown().optional().describe("JSON request body.");
  }
  return z.object(shape).strict();
}

function toolName(endpoint: EndpointSpec, index: number): string {
  const slug = endpoint.path
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${endpoint.method.toLowerCase()}_${slug || "root"}_${index}`;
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

interface ParsedArgs {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | null>;
  body?: unknown;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint, index) => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint, index),
      description: `${endpoint.method} ${endpoint.path} — ${endpoint.operationId} (ClickSend REST API v3).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const args = parsed.data as ParsedArgs;
        try {
          const result = await client.call(endpoint.method, endpoint.path, {
            pathParams: args.pathParams,
            query: args.query,
            body: args.body,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    } satisfies McpTool;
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
