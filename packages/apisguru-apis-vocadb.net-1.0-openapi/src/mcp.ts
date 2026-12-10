import { z } from "zod";
import { ApiError, OrchidClient, OPERATIONS, type ClientOptions, type JsonValue, type QueryValue } from "./client";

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

/** Semantic MCP server exposing every operation of the VocaDB Web API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-vocadb.net-1.0-openapi";
const SERVER_VERSION = "0.0.1";

const scalarSchema = z.union([z.string(), z.number(), z.boolean()]);

const queryValueSchema = z.union([scalarSchema, z.array(scalarSchema)]);

const querySchema = z.record(z.string(), queryValueSchema);

function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{(\w+)\}/g)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

function buildInputSchema(template: string): z.ZodTypeAny {
  const names = pathParamNames(template);
  const shape: Record<string, z.ZodTypeAny> = {
    query: querySchema.optional(),
    body: z.unknown().optional(),
  };
  if (names.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of names) {
      pathShape[name] = z.union([z.string().min(1), z.number()]);
    }
    shape["path"] = z.object(pathShape).strict();
  }
  return z.object(shape).strict();
}

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: JsonValue): McpToolResult {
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

/** Validated payload accepted by every generated MCP tool. */
interface ToolInput {
  path?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
}

function readInput(value: unknown): ToolInput {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  const record = value as Record<string, unknown>;
  const out: ToolInput = {};
  const pathValue = record["path"];
  if (typeof pathValue === "object" && pathValue !== null) {
    out.path = pathValue as Record<string, string | number>;
  }
  const queryValue = record["query"];
  if (typeof queryValue === "object" && queryValue !== null) {
    out.query = queryValue as Record<string, QueryValue>;
  }
  if ("body" in record) {
    out.body = record["body"];
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map(([method, path, operationId]) => {
    const inputSchema = buildInputSchema(path);
    return {
      name: snakeCase(operationId),
      description: `${method} ${path} — VocaDB operation ${operationId}.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        try {
          return textResult(await client.request(method, path, readInput(parsed.data)));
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
