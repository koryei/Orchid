import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_TABLE, fillPath, pathParamNames } from "./endpoints";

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
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Service Fabric APIs. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<unknown> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-servicefabric-6.3.0.9-swagger";
const SERVER_VERSION = "6.3.0.9";

/** Path parameters are single URL segments, so slashes and dot-dot are rejected. */
const pathSegment = z
  .string()
  .min(1)
  .refine((value) => !/[/\\?#]/.test(value) && !value.includes(".."), {
    message: "Path parameters must not contain slashes, query markers or dot-dot segments",
  });

/** Extra query parameters accepted by every tool, on top of path parameters. */
export const QUERY_SCHEMA = z
  .record(
    z.string(),
    z.union([z.string(), z.number(), z.boolean(), z.null()])
  )
  .optional()
  .describe("Optional query-string parameters, e.g. {\"timeout\": 60}");

/** JSON request body accepted by every tool. */
export const BODY_SCHEMA = z.unknown().optional().describe("Optional JSON request body");

function schemaFor(path: string): z.ZodType<unknown> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) {
    shape[name] = pathSegment.describe(`Path parameter {${name}} of ${path}`);
  }
  shape.query = QUERY_SCHEMA;
  shape.body = BODY_SCHEMA;
  return z.object(shape).strict();
}

function toolNameFor(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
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

function readEntry(record: Record<string, unknown>, key: string): unknown {
  return record[key];
}

async function execute(
  client: OrchidClient,
  operationId: string,
  path: string,
  schema: z.ZodType<unknown>,
  input: unknown
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input ?? {});
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  const values = parsed.data as Record<string, unknown>;
  const pathParams: Record<string, string> = {};
  for (const name of pathParamNames(path)) {
    pathParams[name] = String(readEntry(values, name));
  }
  const queryRaw = readEntry(values, "query");
  const query: Record<string, string | number | boolean | null | undefined> = {};
  if (queryRaw !== undefined && queryRaw !== null) {
    for (const [key, value] of Object.entries(queryRaw as Record<string, unknown>)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[key] = value;
      } else if (value === null) {
        query[key] = null;
      }
    }
  }
  try {
    fillPath(path, pathParams);
    const data = await client.call(operationId, {
      pathParams,
      query,
      body: readEntry(values, "body"),
    });
    return textResult(data);
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => {
    const schema = schemaFor(row.path);
    return {
      name: toolNameFor(row.operationId),
      description: `${row.method} ${row.path} (${row.operationId}) on the Service Fabric Cluster API.`,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: schema,
      handler: (input: unknown) => execute(client, row.operationId, row.path, schema, input),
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
