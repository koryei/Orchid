import { z } from "zod";
import { ApiError, OrchidClient, ValidationError, describeEndpoint, type ClientOptions } from "./client";
import { SDK_ENDPOINTS } from "./endpoints";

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
  readonly inputSchema: z.ZodType<Record<string, unknown>>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Trello REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-trello.com-1.0-openapi";
const SERVER_VERSION = "1.0";

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status =
    error instanceof ApiError ? error.status : error instanceof ValidationError ? 400 : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the strict Zod schema of one operation from its parameter metadata. */
export function buildInputSchema(operationId: string): z.ZodType<Record<string, unknown>> {
  const shape = describeEndpoint(operationId);
  const fields: Record<string, z.ZodTypeAny> = {};
  for (const name of shape.path) {
    fields[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  for (const name of shape.query) {
    fields[name] =
      name === "key"
        ? z.string().min(1).optional().describe("Trello application key (defaults to the client key)")
        : name === "token"
          ? z.string().min(1).optional().describe("Trello user token (defaults to the client token)")
          : z.string().min(1).describe(`Required query parameter ${name}`);
  }
  if (shape.body) {
    fields.body = z.record(z.unknown()).optional().describe("JSON request body");
  }
  return z.object(fields).strict();
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const operationId = endpoint.operationId;
    const schema = buildInputSchema(operationId);
    const shape = describeEndpoint(operationId);
    return {
      name: operationId,
      description: `${endpoint.method} ${endpoint.path} — Trello operation ${operationId}.`,
      method: endpoint.method,
      path: endpoint.path,
      operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new ValidationError(parsed.error.issues.map((i) => i.message).join("; ")));
        }
        const values = parsed.data;
        const path: Record<string, string> = {};
        for (const name of shape.path) {
          path[name] = String(values[name]);
        }
        const query: Record<string, string> = {};
        for (const name of shape.query) {
          const value = values[name];
          if (typeof value === "string") {
            query[name] = value;
          }
        }
        try {
          const data = await client.call(operationId, {
            path,
            query,
            body: shape.body ? values.body : undefined,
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
