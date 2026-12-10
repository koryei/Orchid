import { z } from "zod";
import { OrchidClient, type ClientOptions, type QueryValue } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Android Publisher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-androidpublisher-v3-openapi";
const SERVER_VERSION = "3.0.0";

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const inputSchema = z
  .object({
    path: z
      .record(z.string(), z.union([z.string(), z.number()]))
      .optional()
      .describe("Values for the {placeholder} segments of the operation path"),
    query: z
      .record(z.string(), z.union([scalarSchema, z.array(scalarSchema)]))
      .optional()
      .describe("Query-string parameters of the operation"),
    body: z.unknown().optional().describe("JSON request body, when the operation accepts one"),
  })
  .strict();

function toolName(endpoint: EndpointSpec): string {
  return endpoint.operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/_+$/, "");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  return { content: [{ type: "text", text: message }], isError: true };
}

function toQuery(input: Record<string, unknown> | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input ?? {})) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    } else if (Array.isArray(value)) {
      out[key] = value.filter(
        (item): item is string | number => typeof item === "string" || typeof item === "number"
      );
    }
  }
  return out;
}

function buildTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  return {
    name: toolName(endpoint),
    description: `${endpoint.summary} (${endpoint.method} ${endpoint.path})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const data = await client.call(endpoint.method, endpoint.path, {
          path: parsed.data.path,
          query: toQuery(parsed.data.query),
          body: parsed.data.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
