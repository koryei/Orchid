import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonObject,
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

/** Semantic MCP server exposing every operation of the AWS WAFV2 API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-wafv2-2019-07-29-openapi";
const SERVER_VERSION = "2019-07-29";

/**
 * Strict schema for one operation: a single optional `payload` record whose
 * entries are the JSON values accepted by the corresponding request body.
 */
export const operationInputSchema = z
  .object({
    payload: z
      .record(z.unknown())
      .optional()
      .describe("JSON request body sent to the operation, matching the operation request schema"),
  })
  .strict();

/** Parsed input accepted by every generated MCP tool. */
export type OperationInput = z.infer<typeof operationInputSchema>;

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

function toPayload(payload: Record<string, unknown> | undefined): JsonObject {
  return payload ? ({ ...payload } as JsonObject) : {};
}

function toolName(endpoint: EndpointSpec): string {
  return endpoint.operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

function toolDescription(endpoint: EndpointSpec): string {
  return `Calls the AWS WAFV2 operation ${endpoint.operationId} (${endpoint.method} ${endpoint.path}).`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => ({
    name: toolName(endpoint),
    description: toolDescription(endpoint),
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: operationInputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = operationInputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await client.call(endpoint.operationId, toPayload(parsed.data.payload)));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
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
