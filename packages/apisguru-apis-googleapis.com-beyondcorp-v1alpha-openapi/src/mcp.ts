import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CallArgs,
  type ClientOptions,
  type EndpointSpec,
} from "./client";
import { ENDPOINT_ROWS, hasRequestBody, pathParamsOf, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the BeyondCorp API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-beyondcorp-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Documented query parameters shared by every operation of the API. */
export const COMMON_QUERY_PARAMS: readonly string[] = [
  "$.xgafv",
  "access_token",
  "alt",
  "callback",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "uploadType",
  "upload_protocol",
];

function toolNameOf(row: EndpointRow): string {
  const tail = row.operationId.split(".").slice(-2).join("_");
  return `${row.method.toLowerCase()}_${tail}`.replace(/[^a-zA-Z0-9_]/g, "_");
}

/** Build a strict Zod schema from a row's path parameters plus query and body fields. */
export function inputSchemaFor(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(row.path)) {
    shape[name] = z
      .string()
      .min(1)
      .describe(`Path parameter \`${name}\` of ${row.method} ${row.path}`);
  }
  shape.query = z
    .record(queryValueSchema)
    .optional()
    .describe(`Query-string parameters, e.g. ${COMMON_QUERY_PARAMS.slice(0, 4).join(", ")}`);
  if (hasRequestBody(row.method)) {
    shape.body = z
      .record(z.unknown())
      .optional()
      .describe("JSON request body forwarded verbatim to the API");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
  const pathParams: Record<string, string> = {};
  for (const name of pathParamsOf(row.path)) {
    const value = parsed[name];
    if (typeof value === "string") {
      pathParams[name] = value;
    }
  }
  const args: CallArgs = { pathParams };
  const query = parsed.query;
  if (query !== undefined && typeof query === "object" && query !== null) {
    args.query = query as Record<string, string | number | boolean>;
  }
  const body = parsed.body;
  if (body !== undefined) {
    args.body = body;
  }
  return args;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => {
    const schema = inputSchemaFor(row);
    return {
      name: toolNameOf(row),
      description: `${row.summary} (${row.method} ${row.path}, operationId ${row.operationId}).`,
      method: row.method,
      path: row.path,
      operationId: row.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        try {
          const data = await client.call(row.method, row.path, toCallArgs(parsed.data, row));
          return textResult(data);
        } catch (error) {
          return errorResult(error);
        }
      },
    } satisfies McpTool;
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

export type { ClientOptions, EndpointSpec };
