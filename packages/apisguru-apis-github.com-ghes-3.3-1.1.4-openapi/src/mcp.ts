import { z } from "zod";
import {
  ApiError,
  GithubClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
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

const SERVER_NAME = "apisguru-apis-github.com-ghes-3.3-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";

/** Path parameter values must be plain, single-segment identifiers. */
const segment = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => !/[/\\]/.test(value) && !value.includes("..") && !/[\r\n\u0000]/.test(value), {
    message: "must be a single path segment without traversal or control characters",
  });

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/** Shared input shape: every path placeholder, optional query and body. */
function buildInputSchema(spec: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const match of spec.path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] as string;
    shape[key] = segment.describe(`Path parameter \`${key}\` for ${spec.method} ${spec.path}.`);
  }
  shape.query = z
    .record(queryValue)
    .optional()
    .describe("Query-string parameters; undefined, null and empty values are dropped.");
  if (spec.method !== "GET" && spec.method !== "HEAD" && spec.method !== "DELETE") {
    shape.body = z.unknown().optional().describe("JSON request body for this operation.");
  }
  return z.object(shape).strict();
}

/** Deterministic, collision-free tool name derived from the operationId. */
function toolName(operationId: string): string {
  const snake = operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .toLowerCase()
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
  return snake;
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: GithubClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => {
    const inputSchema = buildInputSchema(spec);
    const name = toolName(spec.operationId);
    return {
      name,
      description: `${spec.method} ${spec.path} (operationId: ${spec.operationId}).`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const values = parsed.data as Record<string, unknown>;
        const pathParams: Record<string, string | number> = {};
        for (const match of spec.path.matchAll(/\{([^}]+)\}/g)) {
          const key = match[1] as string;
          pathParams[key] = values[key] as string;
        }
        try {
          const data = await client.request(spec.method, spec.path, {
            pathParams,
            query: values.query as Record<string, string | number | boolean> | undefined,
            body: values.body,
          });
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GithubClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GithubClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GithubClient());

export type { ClientOptions };
