import { z } from "zod";
import { ApiError, OrchidClient, type CallArgs, type ClientOptions } from "./client";
import { ENDPOINTS, pathParamNames, type EndpointRow } from "./endpoints";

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

/** Semantic MCP server exposing every operation of the GraphHopper Directions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-graphhopper.com-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

/** `solveClusteringProblem` -> `solve_clustering_problem`. */
function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** One parameter value: scalars, or arrays for repeated query parameters. */
const paramValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

/**
 * Build the strict Zod schema of one operation from its path template:
 * `{placeholders}` become required string fields, everything else is an
 * optional query parameter, plus an optional JSON `body`.
 */
export function buildInputSchema(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParamNames(row.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  shape.query = z
    .record(paramValueSchema)
    .optional()
    .describe("Query parameters, e.g. point, vehicle, locale. Arrays are repeated.");
  if (row.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body of this operation");
    shape.contentType = z
      .string()
      .min(1)
      .optional()
      .describe("Content type override, e.g. application/gpx+xml");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

function toCallArgs(parsed: Record<string, unknown>, row: EndpointRow): CallArgs {
  const args: CallArgs = {};
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(row.path)) {
    const value = parsed[name];
    if (typeof value === "string") {
      pathParams[name] = value;
    }
  }
  if (Object.keys(pathParams).length > 0) {
    args.pathParams = pathParams;
  }
  const query = parsed.query;
  if (query !== undefined && query !== null && typeof query === "object") {
    args.query = query as CallArgs["query"];
  }
  if (row.hasBody && parsed.body !== undefined) {
    args.body = parsed.body;
  }
  if (row.hasBody && typeof parsed.contentType === "string") {
    args.contentType = parsed.contentType;
  }
  return args;
}

function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const inputSchema = buildInputSchema(row);
  return {
    name: snakeCase(row.operationId),
    description: `${row.summary} (${row.method} ${row.path}) from the ${row.tag}.`,
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        const detail = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        return errorResult(new Error(detail));
      }
      const data = parsed.data as Record<string, unknown>;
      try {
        return textResult(await client.call(row.method, row.path, toCallArgs(data, row)));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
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
