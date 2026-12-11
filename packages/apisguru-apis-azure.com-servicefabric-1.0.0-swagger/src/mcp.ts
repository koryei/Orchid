/**
 * Semantic MCP server for the Azure Service Fabric API
 * (`apisguru-apis-azure.com-servicefabric-1.0.0-swagger`).
 *
 * Every OpenAPI operation becomes one MCP tool. Tools, their strict Zod
 * input schemas and their handlers are all derived from the same compact
 * endpoint table used by the SDK, so parity cannot drift.
 */
import { z } from "zod";
import { ENDPOINT_TABLE } from "./endpoints/index";
import type { EndpointRow } from "./endpoints/types";
import { pathParams } from "./endpoints/types";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Service Fabric API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

const commonShape = {
  timeout: z.number().int().positive().optional().describe("Server-side timeout in seconds"),
  apiVersion: z.string().min(1).optional().describe("Value of the required api-version query parameter"),
};

/**
 * Build a strict Zod input schema from a table row: one required string per
 * `{pathParameter}` plus the shared query parameters of the Service Fabric API.
 */
export function schemaForRow(row: EndpointRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { ...commonShape };
  for (const name of pathParams(row.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  if (row.method !== "GET") {
    shape.body = z.unknown().optional().describe("JSON request body of the operation");
  }
  return z.object(shape).strict();
}

/** Tool name for a row, e.g. `Nodes_List` -> `nodes_list`. */
export function toolName(row: EndpointRow): string {
  return row.operationId
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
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

function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const inputSchema = schemaForRow(row);
  const params = pathParams(row.path);
  return {
    name: toolName(row),
    description: `${row.method} ${row.path} (${row.operationId}) on the Service Fabric API.`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.message));
      }
      const values = parsed.data as Record<string, unknown>;
      const path: Record<string, string> = {};
      for (const name of params) {
        path[name] = String(values[name]);
      }
      const query: Record<string, string | number> = {};
      if (typeof values.timeout === "number") {
        query.timeout = values.timeout;
      }
      if (typeof values.apiVersion === "string") {
        query["api-version"] = values.apiVersion;
      }
      try {
        const data = await client.callRow(row, { path, query, body: values.body });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(client, row));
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
