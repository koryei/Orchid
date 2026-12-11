import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINT_TABLE, parseParams, type EndpointRow, type ParamSpec } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the KumpeApps API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-kumpeapps.com-5.0.0-openapi";
const SERVER_VERSION = "0.0.1";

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

/** Zod scalar for one query parameter type. */
function paramSchema(param: ParamSpec): z.ZodTypeAny {
  const base: z.ZodTypeAny =
    param.type === "i"
      ? z.number().int()
      : param.type === "n"
        ? z.number()
        : param.type === "b"
          ? z.boolean()
          : z.string().min(1);
  const described = base.describe(`${param.name} (${param.type === "s" ? "string" : param.type === "b" ? "boolean" : "number"})`);
  return param.required ? described : described.optional();
}

/** Build the strict input schema of one operation from its parameter row. */
export function buildInputSchema(row: EndpointRow): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of parseParams(row.q)) {
    shape[param.name] = paramSchema(param);
  }
  return z.object(shape).strict();
}

/** Turn an operationId into a stable snake_case MCP tool name. */
export function toolName(operationId: string): string {
  return operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").toLowerCase();
}

function describeRow(row: EndpointRow): string {
  const params = parseParams(row.q);
  const required = params.filter((param) => param.required).map((param) => param.name);
  const optional = params.filter((param) => !param.required).map((param) => param.name);
  const parts = [`${row.m} ${row.p} (${row.o}).`];
  if (required.length > 0) {
    parts.push(`Required query parameters: ${required.join(", ")}.`);
  }
  if (optional.length > 0) {
    parts.push(`Optional query parameters: ${optional.join(", ")}.`);
  }
  return parts.join(" ");
}

function buildTool(row: EndpointRow, client: OrchidClient): McpTool {
  const inputSchema = buildInputSchema(row);
  return {
    name: toolName(row.o),
    description: describeRow(row),
    method: row.m,
    path: row.p,
    operationId: row.o,
    inputSchema,
    handler: async (input): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
      }
      const query: Record<string, string | number | boolean> = {};
      for (const [key, value] of Object.entries(parsed.data as Record<string, string | number | boolean | undefined>)) {
        if (value !== undefined) {
          query[key] = value;
        }
      }
      try {
        return textResult(await client.call<unknown>(row.m, row.p, query));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(row, client));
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
