import { z } from "zod";
import { ApiError, OrchidClient } from "./client";
import type { ClientOptions } from "./client";
import { ENDPOINT_ROWS, pathParams } from "./endpoints/index";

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

/** Semantic MCP server exposing every operation of the Dataform API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-dataform-v1beta1-openapi";
const SERVER_VERSION = "0.0.1";

const querySchema = z
  .record(z.union([z.string(), z.number(), z.boolean()]))
  .optional()
  .describe("Query-string parameters, e.g. { pageSize: 10 }");

const bodySchema = z
  .union([z.record(z.unknown()), z.array(z.unknown())])
  .optional()
  .describe("JSON request body sent with the call");

/** Tool name derived from an operationId: `a.b.c` becomes `a_b_c`. */
function toolName(operationId: string): string {
  return operationId.split(".").join("_");
}

/** Build the strict Zod input schema of one operation from its path template. */
function schemaFor(path: string): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const param of pathParams(path)) {
    shape[param.name] = z
      .string()
      .min(1)
      .describe(`Path parameter \`${param.name}\` of ${path}`);
  }
  shape.query = querySchema;
  shape.body = bodySchema;
  return z.object(shape);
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

/** Build one MCP tool for an endpoint row. */
function buildTool(
  client: OrchidClient,
  method: string,
  path: string,
  operationId: string
): McpTool {
  const inputSchema = schemaFor(path);
  return {
    name: toolName(operationId),
    description: `${method} ${path} - ${operationId}`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input) => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.message));
      }
      const { query, body, ...pathParamsInput } = parsed.data as Record<string, unknown>;
      const pathValues: Record<string, string | undefined> = {};
      for (const [key, value] of Object.entries(pathParamsInput)) {
        pathValues[key] = typeof value === "string" ? value : undefined;
      }
      try {
        const result = await client.call(method, path, {
          pathParams: pathValues,
          query: query as Record<string, string | number | boolean> | undefined,
          body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_ROWS.map(([method, path, operationId]) => buildTool(client, method, path, operationId));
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
