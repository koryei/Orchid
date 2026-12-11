import { z } from "zod";
import { ApiError, OrchidClient, type CallParams, type ClientOptions } from "./client";
import { ENDPOINT_TABLE, pathParameters } from "./endpoints";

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

/** JSON-serialisable call parameters accepted by an MCP tool. */
export interface McpToolInput {
  readonly pathParams?: Record<string, string | number>;
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<McpToolInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the BeezUP API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: McpTool["inputSchema"] }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-beezup.com-2.0-openapi";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

/** Build the strict input schema of one operation from its path template. */
export function buildInputSchema(path: string): McpTool["inputSchema"] {
  const names = pathParameters(path);
  const pathShape: Record<string, z.ZodType<string | number>> = {};
  for (const name of names) {
    pathShape[name] = z.union([z.string().min(1), z.number()]).describe(`Path parameter ${name}`);
  }
  return z
    .object({
      pathParams: z.object(pathShape).strict().optional(),
      query: z.record(queryValueSchema).optional(),
      body: z.unknown().optional(),
      headers: z.record(z.string()).optional(),
    })
    .strict()
    .superRefine((value, ctx) => {
      if (names.length === 0) {
        return;
      }
      const provided = value.pathParams ?? {};
      for (const name of names) {
        if (provided[name] === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["pathParams", name],
            message: `Missing required path parameter: ${name}`,
          });
        }
      }
    });
}

/** Convert an `operationId` such as `Catalog_GetProducts` to `catalog_get_products`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map(([method, path, operationId]) => {
    const inputSchema = buildInputSchema(path);
    return {
      name: toolName(operationId),
      description: `${method} ${path} (${operationId}) on the BeezUP Merchant API.`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
        }
        const params: CallParams = parsed.data;
        try {
          return textResult(await client.request(method, path, params));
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
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
