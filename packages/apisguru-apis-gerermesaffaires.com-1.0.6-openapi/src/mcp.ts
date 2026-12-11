import { z } from "zod";
import { ALL_ENDPOINTS, type EndpointSpec } from "./endpoints/index";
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

/** Semantic MCP server exposing every operation of the GererMesAffaires API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-gerermesaffaires.com-1.0.6-openapi";
const SERVER_VERSION = "1.0.6";

/** Query/body fields shared by every generated tool schema. */
const COMMON_SHAPE = {
  query: z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Query-string parameters, e.g. {\"Name\": \"Dupond\", \"Range\": \"10-19\"}"),
  body: z.unknown().optional().describe("JSON request body for POST/PATCH/PUT operations"),
};

/**
 * Builds the strict Zod input schema of one endpoint from its row: one
 * required string field per `{placeholder}` plus optional `query`/`body`.
 */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of endpoint.pathParams) {
    shape[name] = z.string().min(1).describe(`Path parameter {${name}}`);
  }
  return z.object({ ...shape, ...COMMON_SHAPE }).strict();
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

function toParams(endpoint: EndpointSpec, parsed: Record<string, unknown>): Record<string, string> {
  const params: Record<string, string> = {};
  for (const name of endpoint.pathParams) {
    params[name] = String(parsed[name]);
  }
  return params;
}

function toQuery(parsed: Record<string, unknown>): Record<string, string | number | boolean> {
  const raw = parsed.query;
  return raw && typeof raw === "object" ? (raw as Record<string, string | number | boolean>) : {};
}

/** Builds one MCP tool (schema + handler) for an endpoint row. */
export function createTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const inputSchema = buildInputSchema(endpoint);
  return {
    name: endpoint.operationId,
    description: `${endpoint.method} ${endpoint.path} on the GererMesAffaires API`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const values = parsed.data as Record<string, unknown>;
      try {
        const result = await client.request(endpoint.method, endpoint.path, {
          params: toParams(endpoint, values),
          query: toQuery(values),
          body: values.body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue covering 100% of the OpenAPI operations. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ALL_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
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
