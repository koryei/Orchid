import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ParamValue,
  type RequestOptions,
} from "./client";
import { ENDPOINT_TABLE, pathParams, type EndpointRow } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Compute Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-2017-03-30-swagger";
const SERVER_VERSION = "0.0.1";

function toolName(row: EndpointRow): string {
  return row.operationId.replace(/[^A-Za-z0-9]+/g, "_").toLowerCase();
}

function describeRow(row: EndpointRow): string {
  return `${row.method} ${row.path} (${row.operationId}) against the Azure Compute Management API.`;
}

/** Zod object schema generated from a row's path parameters plus query/body. */
function schemaFor(row: EndpointRow): z.ZodObject<z.ZodRawShape, "strict"> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(row.path)) {
    shape[name] = z.string().min(1).describe(`Path parameter "${name}"`);
  }
  shape["query"] = z
    .record(z.string(), z.union([z.string(), z.number(), z.boolean()]))
    .optional()
    .describe("Extra query parameters; api-version is added automatically");
  shape["body"] = z.unknown().optional().describe("JSON request body for POST/PUT/PATCH operations");
  return z.object(shape).strict();
}

function toParamRecord(value: unknown): Record<string, ParamValue> | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const out: Record<string, ParamValue> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    }
  }
  return out;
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
  const inputSchema = schemaFor(row);
  const names = pathParams(row.path);
  return {
    name: toolName(row),
    description: describeRow(row),
    method: row.method,
    path: row.path,
    operationId: row.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, ParamValue> = {};
      for (const name of names) {
        const value = data[name];
        pathValues[name] = typeof value === "string" ? value : undefined;
      }
      const options: RequestOptions = {
        pathParams: pathValues,
        query: toParamRecord(data["query"]),
      };
      if (data["body"] !== undefined) {
        options.body = data["body"];
      }
      try {
        return textResult(await client.call(row.operationId, options));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue (100% of OpenAPI operations) bound to a client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(client, row));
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
