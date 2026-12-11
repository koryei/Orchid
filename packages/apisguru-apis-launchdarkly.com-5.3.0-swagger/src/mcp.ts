import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type PathParams } from "./client";
import { ENDPOINTS, pathParams, toolName } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the LaunchDarkly REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-launchdarkly.com-5.3.0-swagger";
const SERVER_VERSION = "0.0.1";

const querySchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query string parameters, e.g. { limit: 20 }");

const bodySchema = z.unknown().optional().describe("JSON request body, sent as application/json");

/** Build a strict Zod input schema from the path template of one operation. */
export function buildInputSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape["query"] = querySchema;
  shape["body"] = bodySchema;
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

function describe(method: string, path: string, operationId: string): string {
  return `${method} ${path} (operationId: ${operationId})`;
}

/** Build one MCP tool per OpenAPI operation from the shared endpoint table. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map(([method, path, operationId]) => {
    const inputSchema = buildInputSchema(path);
    return {
      name: toolName(method, path, operationId),
      description: `Call ${describe(method, path, operationId)} on the LaunchDarkly REST API.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const values = parsed.data as Record<string, unknown>;
        const params: PathParams = {};
        for (const name of pathParams(path)) {
          const value = values[name];
          if (typeof value === "string" || typeof value === "number") {
            params[name] = value;
          }
        }
        const query = values["query"] as Record<string, string | number | boolean> | undefined;
        try {
          const response = await client.call(method, path, {
            params,
            query,
            body: values["body"],
          });
          return textResult(response.data);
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
      if (tool === undefined) {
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
