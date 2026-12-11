import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_TABLE, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the StorSimple API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-storsimple8000series-storsimple-2017-06-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Path placeholders of one path template, in document order. */
export function pathParameters(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** Strict Zod schema generated from a row's path parameters. */
export function schemaForPath(template: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParameters(template)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z.record(z.string(), z.string()).optional().describe("Extra query parameters");
  shape.body = z.unknown().optional().describe("JSON request body");
  return z.object(shape).strict();
}

/** Human readable tool name, e.g. `Managers_List` -> `managers_list`. */
export function toolName(operationId: string): string {
  return operationId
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

function toolFromRow(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const inputSchema = schemaForPath(path);
  return {
    name: toolName(operationId),
    description: `${method} ${path} (${operationId})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of pathParameters(path)) {
        pathParams[name] = String(data[name]);
      }
      try {
        const result = await client.request<unknown>(method, path, {
          pathParams,
          query: data.query as Record<string, string> | undefined,
          body: data.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => toolFromRow(client, row));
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
