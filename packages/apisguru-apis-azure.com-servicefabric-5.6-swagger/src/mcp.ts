import { z } from "zod";
import { ENDPOINTS, pathParams, toolName, type EndpointRow } from "./endpoints";
import { ApiError, OrchidClient } from "./client";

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

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-5.6-swagger";
const SERVER_VERSION = "0.5.6";

const querySchema = z
  .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query-string parameters, e.g. {\"api-version\": \"3.0\", \"timeout\": 60}");

const bodySchema = z
  .unknown()
  .optional()
  .describe("JSON request body for operations that accept one");

/**
 * Build a strict Zod input schema from an endpoint row.
 * One required string field per `{placeholder}` of the path plus optional query/body.
 */
export function schemaFor(row: EndpointRow): z.ZodType<McpToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(row.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\` of ${row.path}`);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  return z.object(shape).strict() as unknown as z.ZodType<McpToolInput>;
}

/** Parsed input of a generated MCP tool. */
export interface McpToolInput {
  readonly [key: string]: unknown;
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: unknown;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text === undefined ? "null" : text }] };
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
  const inputSchema = schemaFor(row);
  const names = pathParams(row.path);
  return {
    name: toolName(row.operationId),
    description: `${row.method} ${row.path} (${row.operationId}) against the Service Fabric REST API.`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((i) => i.message).join("; ")));
      }
      const value = parsed.data;
      const pathParamsValue: Record<string, string> = {};
      for (const name of names) {
        const raw = value[name];
        if (raw !== undefined) {
          pathParamsValue[name] = String(raw);
        }
      }
      try {
        const data = await client.request(row.method, renderRowPath(row.path, pathParamsValue), {
          query: value.query,
          body: value.body,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

function renderRowPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const value = params[name];
    return value === undefined ? whole : encodeURIComponent(value);
  });
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((row) => buildTool(client, row));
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
