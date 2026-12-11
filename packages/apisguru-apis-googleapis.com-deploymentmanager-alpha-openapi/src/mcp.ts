/**
 * Semantic MCP server for the Cloud Deployment Manager V2 (alpha) API.
 *
 * Every tool is generated from the endpoint table: the Zod input schema is
 * derived from the row's path parameters (plus generic query/body fields), and
 * the handler dispatches through the SDK client.
 */
import { z } from "zod";
import { API_PREFIX, ENDPOINT_ROWS, type EndpointRow } from "./endpoints/table";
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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-deploymentmanager-alpha-openapi";
const SERVER_VERSION = "0.0.1";

/** Path parameter names of a path template, in order of appearance. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => String(match[1]));
}

/** Tool name for a row, e.g. `deploymentmanager_types_get`. */
export function toolName(row: EndpointRow): string {
  return row[2].replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

const querySchema = z
  .object({
    filter: z.string().optional().describe("Filter expression for list requests"),
    maxResults: z.number().int().min(0).max(500).optional().describe("Maximum results per page"),
    orderBy: z.string().optional().describe("Sort order, e.g. name or creationTimestamp desc"),
    pageToken: z.string().optional().describe("Token from a previous nextPageToken"),
    createPolicy: z.enum(["CREATE_OR_ACQUIRE", "ACQUIRE", "CREATE"]).optional(),
    deletePolicy: z.enum(["DELETE", "ABANDON"]).optional(),
    preview: z.boolean().optional().describe("Preview the change without applying it"),
    optionsRequestedPolicyVersion: z.number().int().optional(),
  })
  .partial();

/** Build the strict Zod input schema of a row from its path parameters. */
export function schemaFor(row: EndpointRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(`${API_PREFIX}${row[1]}`)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z
    .object({
      ...shape,
      query: querySchema.optional(),
      body: z.record(z.unknown()).optional().describe("JSON request body, when the operation accepts one"),
    })
    .strict();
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
  const [method, path, operationId] = row;
  const fullPath = `${API_PREFIX}${path}`;
  const schema = schemaFor(row);
  const names = pathParamNames(fullPath);
  return {
    name: toolName(row),
    description: `${operationId}: ${method} ${fullPath}`,
    method,
    path: fullPath,
    operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const name of names) {
        pathParams[name] = String(values[name]);
      }
      const query = values["query"] as Record<string, string | number | boolean> | undefined;
      const body = values["body"];
      try {
        const data = await client.request({ method, path: fullPath, pathParams, query, body });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => buildTool(client, row));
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
