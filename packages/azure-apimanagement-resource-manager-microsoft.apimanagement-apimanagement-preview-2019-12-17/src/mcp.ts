import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_ROWS, pathParams, toolName, type EndpointRow } from "./endpoints";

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

/** Parsed input accepted by every generated MCP tool. */
export interface ToolInput {
  readonly query?: Readonly<Record<string, string | number | boolean>>;
  readonly body?: unknown;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<ToolInput>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the specification. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<ToolInput> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-17";
const SERVER_VERSION = "2019-12-01-preview";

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

/** Build the input schema of one operation from its path template. */
function inputSchemaFor(path: string): z.ZodType<ToolInput> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}"`);
  }
  shape["query"] = z
    .record(z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Optional query-string parameters");
  shape["body"] = z.unknown().optional().describe("Optional JSON request body");
  return z.object(shape) as unknown as z.ZodType<ToolInput>;
}

/** Build one MCP tool for an endpoint row, bound to an SDK client. */
function makeTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const names = pathParams(path);
  const inputSchema = inputSchemaFor(path);

  const handler = async (input: unknown): Promise<McpToolResult> => {
    const parsed = inputSchema.safeParse(input);
    if (!parsed.success) {
      return errorResult(parsed.error);
    }
    const record = parsed.data as unknown as Record<string, unknown>;
    const pathParams: Record<string, string> = {};
    for (const name of names) {
      pathParams[name] = String(record[name]);
    }
    const query = record["query"] as Record<string, string | number | boolean> | undefined;
    try {
      const result = await client.call(operationId, { pathParams, query, body: record["body"] });
      return textResult(result);
    } catch (error) {
      return errorResult(error);
    }
  };

  return {
    name: toolName(operationId),
    description: `${method} ${path} — ${operationId}`,
    method,
    path,
    operationId,
    inputSchema,
    handler,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map((row) => makeTool(client, row));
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

const defaultClient = new OrchidClient();

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(defaultClient);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(defaultClient);

export type { ClientOptions };
