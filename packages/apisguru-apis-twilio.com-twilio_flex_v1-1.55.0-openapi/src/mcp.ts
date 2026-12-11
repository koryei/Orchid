import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type ParamValue } from "./client";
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

/** Semantic MCP server exposing every operation of the Twilio Flex API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_flex_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

/** A scalar accepted in query strings and form bodies. */
const paramValueSchema = z.union([z.string(), z.number(), z.boolean(), z.null()]);

/** Key/value map of query-string parameters. */
const querySchema = z.record(z.string(), paramValueSchema).optional();

/** Key/value map of form-encoded body fields. */
const bodySchema = z.record(z.string(), paramValueSchema).optional();

function snakeCase(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

/** Build the strict Zod input schema of one endpoint from its path parameters. */
function buildSchema(path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParams(path)) {
    shape[name] = z.string().min(1).describe(`Path parameter ${name}`);
  }
  return z
    .object({
      path: z.object(shape).strict().optional(),
      query: querySchema,
      body: bodySchema,
      timeoutMs: z.number().int().positive().max(120_000).optional(),
    })
    .strict();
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

interface ParsedInput {
  readonly path?: Record<string, ParamValue>;
  readonly query?: Record<string, ParamValue>;
  readonly body?: Record<string, ParamValue>;
  readonly timeoutMs?: number;
}

function buildTool(client: OrchidClient, row: EndpointRow): McpTool {
  const [method, path, operationId] = row;
  const inputSchema = buildSchema(path);
  const params = pathParams(path);
  const description =
    `${operationId} (${method} ${path}) on the Twilio Flex API.` +
    (params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "") +
    (method === "POST" ? " Body fields are sent form-encoded." : "") +
    " Query and body maps accept string, number, boolean or null values.";

  return {
    name: snakeCase(operationId),
    description,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const value = parsed.data as ParsedInput;
      try {
        const data = await client.request(method, path, {
          path: value.path,
          query: value.query,
          body: value.body,
          ...(value.timeoutMs === undefined ? {} : { timeoutMs: value.timeoutMs }),
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINT_TABLE.map((row) => buildTool(client, row));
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
