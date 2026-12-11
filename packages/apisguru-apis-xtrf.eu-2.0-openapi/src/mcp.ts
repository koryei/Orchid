import { z } from "zod";
import { ApiError, ENDPOINT_TABLE, OrchidClient, type ClientOptions, type RequestParams } from "./client";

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

/** Semantic MCP server exposing every operation of the XTRF Home Portal API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-xtrf.eu-2.0-openapi";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Names of the `{placeholders}` of a path template. */
export function pathParamNames(path: string): readonly string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Build a strict Zod schema for one operation from its path template. */
export function buildInputSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {
    query: z.record(queryValueSchema).optional(),
    body: z.unknown().optional(),
  };
  for (const name of pathParamNames(path)) {
    shape[name] = z.union([z.string().min(1), z.number()]);
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: text ?? "" }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function makeHandler(
  client: OrchidClient,
  method: string,
  path: string,
  paramNames: readonly string[],
  schema: z.ZodTypeAny
): (input: unknown) => Promise<McpToolResult> {
  return async (input: unknown): Promise<McpToolResult> => {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
    }
    const data = parsed.data as Record<string, unknown>;
    const pathParams: Record<string, string | number> = {};
    for (const name of paramNames) {
      const value = data[name];
      if (typeof value === "string" || typeof value === "number") {
        pathParams[name] = value;
      }
    }
    const query = data.query as Record<string, string | number | boolean> | undefined;
    const params: RequestParams = { pathParams, query, body: data.body };
    try {
      return textResult(await client.request(method, path, params));
    } catch (error) {
      return errorResult(error);
    }
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const seen = new Map<string, number>();
  return ENDPOINT_TABLE.map(([method, path, operationId]) => {
    const count = seen.get(operationId) ?? 0;
    seen.set(operationId, count + 1);
    const name = count === 0 ? operationId : `${operationId}_${count}`;
    const paramNames = pathParamNames(path);
    const inputSchema = buildInputSchema(path);
    return {
      name,
      description: `${method} ${path} (operationId: ${operationId})`,
      method,
      path,
      operationId,
      inputSchema,
      handler: makeHandler(client, method, path, paramNames, inputSchema),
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
