import { z } from "zod";
import { ApiError, OrchidClient, type CallParams, type ClientOptions } from "./client";
import { ENDPOINT_TABLE, pathParams } from "./table";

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

/** Semantic MCP server exposing every operation of the Google Drive API v2. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-drive-v2-openapi";
const SERVER_VERSION = "v2";

const queryValue = z.union([z.string(), z.number(), z.boolean()]);

/**
 * Build the strict input schema of one endpoint from its path template plus the
 * generic query/body fields shared by every Google-style operation.
 */
export function schemaFor(path: string): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z
    .object({
      ...shape,
      query: z
        .record(queryValue)
        .optional()
        .describe("Query-string parameters, e.g. { maxResults: 10, fields: \"id,title\" }"),
      body: z
        .record(z.unknown())
        .optional()
        .describe("JSON request body for write operations"),
      rawBody: z
        .string()
        .optional()
        .describe("Raw upload payload for media endpoints (application/octet-stream)"),
    })
    .strict();
}

/** Convert an `operationId` such as `drive.files.list` into the tool name `drive_files_list`. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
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

/** Split validated tool input into path values and the SDK call parameters. */
function toCallParams(
  path: string,
  parsed: Record<string, unknown>
): CallParams {
  const pathValues: Record<string, string> = {};
  for (const name of pathParams(path)) {
    const value = parsed[name];
    if (typeof value === "string") {
      pathValues[name] = value;
    }
  }
  const query = parsed.query;
  const body = parsed.body;
  const rawBody = parsed.rawBody;
  return {
    path: pathValues,
    query: query !== undefined && query !== null ? (query as Record<string, string | number | boolean>) : undefined,
    body,
    rawBody: typeof rawBody === "string" ? rawBody : undefined,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map(([method, path, operationId]): McpTool => {
    const inputSchema = schemaFor(path);
    return {
      name: toolName(operationId),
      description: `${method} ${path} — Google Drive v2 operation ${operationId}.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        try {
          const result = await client.call(
            method,
            path,
            toCallParams(path, parsed.data)
          );
          return textResult(result);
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
