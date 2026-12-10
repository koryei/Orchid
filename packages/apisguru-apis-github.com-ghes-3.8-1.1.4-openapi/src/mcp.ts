import { z } from "zod";
import { OrchidClient, ApiError, type ClientOptions, type RequestParams } from "./client";
import { TOOL_DATA } from "./tool-data";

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

/** A tool ready to be exposed by the MCP server. */
export interface McpToolInfo {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the GitHub REST API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-github.com-ghes-3.8-1.1.4-openapi";
const SERVER_VERSION = "1.1.4";

interface ToolRecord {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams: readonly string[];
  readonly queryParams: readonly string[];
  readonly hasBody: boolean;
}

function parseToolData(data: string): ToolRecord[] {
  const records: ToolRecord[] = [];
  for (const line of data.split("\n")) {
    const parts = line.split("|");
    if (parts.length < 5) continue;
    const [target, operationId, pathParams, queryParams, hasBody] = parts as [
      string,
      string,
      string,
      string,
      string
    ];
    const space = target.indexOf(" ");
    if (space < 1) continue;
    records.push({
      method: target.slice(0, space),
      path: target.slice(space + 1),
      operationId,
      pathParams: pathParams ? pathParams.split(",") : [],
      queryParams: queryParams ? queryParams.split(",") : [],
      hasBody: hasBody === "1",
    });
  }
  return records;
}

/** Every endpoint of the document with its parameters. */
export const TOOL_RECORDS: readonly ToolRecord[] = parseToolData(TOOL_DATA);

/** MCP tool name for an operation, e.g. `repos/get` becomes `repos_get`. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

function buildSchema(record: ToolRecord): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of record.pathParams) {
    shape[name] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter \`${name}\` substituted into ${record.path}`);
  }
  if (record.queryParams.length > 0) {
    const queryShape: Record<string, z.ZodTypeAny> = {};
    for (const name of record.queryParams) {
      queryShape[name] = z
        .union([z.string(), z.number(), z.boolean(), z.array(z.string())])
        .optional()
        .describe(`Query parameter \`${name}\``);
    }
    shape.query = z.object(queryShape).strict().optional().describe("Query-string parameters");
  }
  if (record.hasBody) {
    shape.body = z.unknown().optional().describe("JSON request body");
  }
  return z.object(shape).strict();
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

function toRequestParams(record: ToolRecord, parsed: Record<string, unknown>): RequestParams {
  const pathParams: Record<string, string | number> = {};
  for (const name of record.pathParams) {
    const value = parsed[name];
    if (value !== undefined) {
      pathParams[name] = typeof value === "number" ? value : String(value);
    }
  }
  const params: RequestParams = { pathParams };
  const query = parsed.query;
  if (query !== undefined && query !== null && typeof query === "object") {
    params.query = query as RequestParams["query"];
  }
  if (parsed.body !== undefined) {
    params.body = parsed.body;
  }
  return params;
}

function createTool(client: OrchidClient, record: ToolRecord): McpTool {
  const inputSchema = buildSchema(record);
  const name = toolName(record.operationId);
  const description = `${record.method} ${record.path} (${record.operationId})`;
  return {
    name,
    description,
    method: record.method,
    path: record.path,
    operationId: record.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        const data = await client.request(
          record.method,
          record.path,
          toRequestParams(record, parsed.data as Record<string, unknown>)
        );
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_RECORDS.map((record) => createTool(client, record));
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

export type { ClientOptions };
