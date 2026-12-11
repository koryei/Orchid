import { z } from "zod";
import { ApiError, ConjurClient, type ClientOptions, type PathValue, type QueryValue } from "./client";
import { ENDPOINT_TABLE, pathParameters } from "./endpoints/index";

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
  readonly inputSchema: z.ZodObject<Record<string, z.ZodTypeAny>>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Conjur API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-conjur.local-5.3.0-openapi";
const SERVER_VERSION = "5.3.0";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build a strict Zod schema from the path parameters of a path template. */
function schemaFor(path: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const param of pathParameters(path)) {
    shape[param.name] = z.string().min(1).describe(`Path parameter "${param.name}"`);
  }
  shape["query"] = z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters, e.g. { limit: 10, offset: 20 }");
  shape["body"] = z.string().optional().describe("Raw request body sent verbatim to the API");
  return z.object(shape);
}

/** Convert an operationId into a stable snake_case tool name. */
function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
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

function toQuery(value: unknown): Record<string, QueryValue> | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }
  const out: Record<string, QueryValue> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === "string" || typeof entry === "number" || typeof entry === "boolean") {
      out[key] = entry;
    }
  }
  return out;
}

function toPathValues(data: Record<string, unknown>, path: string): Record<string, PathValue> {
  const out: Record<string, PathValue> = {};
  for (const param of pathParameters(path)) {
    const value = data[param.name];
    if (typeof value === "string" || typeof value === "number") {
      out[param.name] = value;
    }
  }
  return out;
}

function buildTool(
  client: ConjurClient,
  method: string,
  path: string,
  operationId: string,
  summary: string
): McpTool {
  const inputSchema = schemaFor(path);
  return {
    name: toolName(operationId),
    description: `${summary} (${method} ${path})`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(
          new Error(`Invalid input: ${parsed.error.issues.map((issue) => issue.message).join("; ")}`)
        );
      }
      const data: Record<string, unknown> = parsed.data;
      const body = data["body"];
      try {
        const result = await client.call({
          method,
          path,
          params: toPathValues(data, path),
          query: toQuery(data["query"]),
          body: typeof body === "string" ? body : undefined,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ConjurClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(client, row[0], row[1], row[2], row[3]));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ConjurClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ConjurClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ConjurClient());

export type { ClientOptions };
