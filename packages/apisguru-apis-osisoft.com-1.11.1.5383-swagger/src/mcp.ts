/**
 * Semantic MCP server for the PI Web API 2018 SP1.
 *
 * Every OpenAPI operation becomes one MCP tool with a strict Zod input schema
 * and an executable handler wired to {@link OrchidClient}.
 */
import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

/** One query-string value accepted by a PI Web API operation. */
export const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

/** Input shared by every generated tool. */
const commonFields = {
  query: z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters, keyed by the OpenAPI parameter name."),
  body: z.unknown().optional().describe("JSON request body for operations that accept one."),
  headers: z
    .record(z.string())
    .optional()
    .describe("Extra request headers merged into this call only."),
};

export type McpInputSchema = z.ZodObject<Record<string, z.ZodTypeAny>>;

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

/** Semantic MCP server exposing every operation of the PI Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-osisoft.com-1.11.1.5383-swagger";
const SERVER_VERSION = "0.0.1";

/** Extract `{placeholder}` names from an OpenAPI path template. */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

/** Build the strict Zod input schema for one operation. */
export function buildInputSchema(path: string): McpInputSchema {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter \`${name}\` of ${path}.`);
  }
  return z.object({ ...shape, ...commonFields }).strict();
}

/** Tool name derived from an operation, e.g. `getAnalyseWebId`. */
export function toolNameFor(endpoint: EndpointSpec): string {
  return endpoint.operationId;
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

/** Build one MCP tool for an OpenAPI operation. */
export function createTool(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = buildInputSchema(endpoint.path);
  return {
    name: toolNameFor(endpoint),
    description: `${endpoint.method} ${endpoint.path} — PI Web API operation \`${endpoint.operationId}\`.`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data;
      const pathParams: Record<string, string> = {};
      for (const name of pathParamNames(endpoint.path)) {
        const value = values[name];
        if (typeof value === "string") {
          pathParams[name] = value;
        }
      }
      const query: Record<string, z.infer<typeof queryValueSchema>> = values.query ?? {};
      const headers: Record<string, string> = values.headers ?? {};
      try {
        const data = await client.request(endpoint.method, endpoint.path, {
          pathParams,
          query,
          body: values.body,
          headers,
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
  return SDK_ENDPOINTS.map((endpoint) => createTool(client, endpoint));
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
