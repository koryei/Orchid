import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallInput,
  type ClientOptions,
} from "./client";
import { ENDPOINT_TABLE, pathParams, type EndpointRow } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the Twilio - Preview API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_preview-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

/**
 * Build the strict input schema of one operation from its path template:
 * every `{Param}` becomes a required field, plus optional query, form body
 * and extra request headers.
 */
export function schemaFor(row: EndpointRow): z.ZodTypeAny {
  const params = pathParams(row.path);
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of params) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z
    .object({
      ...shape,
      query: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      body: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
      headers: z.record(z.string(), z.string()).optional(),
    })
    .strict();
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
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

function toCallInput(row: EndpointRow, parsed: Record<string, unknown>): CallInput {
  const path: Record<string, string | number> = {};
  for (const name of pathParams(row.path)) {
    const value = parsed[name];
    if (typeof value === "string" || typeof value === "number") {
      path[name] = value;
    }
  }
  const query = parsed["query"];
  const body = parsed["body"];
  const headers = parsed["headers"];
  return {
    path,
    query: query as CallInput["query"],
    body: body as CallInput["body"],
    headers: headers as CallInput["headers"],
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => {
    const inputSchema = schemaFor(row);
    return {
      name: toolName(row.operationId),
      description: `${row.method} ${row.path} (${row.operationId})`,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.message));
        }
        try {
          const data = await client.call(row.operationId, toCallInput(row, parsed.data as Record<string, unknown>));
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
