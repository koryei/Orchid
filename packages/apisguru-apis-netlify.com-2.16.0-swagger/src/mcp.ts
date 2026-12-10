import { z } from "zod";
import { ApiError, OrchidClient, SDK_ENDPOINTS, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of Netlify's API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-netlify.com-2.16.0-swagger";
const SERVER_VERSION = "2.16.0";

const queryValueSchema = z.union([z.string(), z.number(), z.boolean()]);

const sharedShape = {
  query: z
    .record(queryValueSchema)
    .optional()
    .describe("Query-string parameters, e.g. { page: 1, per_page: 20 }"),
  body: z.unknown().optional().describe("JSON request body matching the OpenAPI request schema"),
  headers: z
    .record(z.string())
    .optional()
    .describe("Extra request headers, e.g. { 'X-Nf-Retry-Count': '1' }"),
} as const;

const pathParamKeys = (template: string): string[] =>
  [...template.matchAll(/\{([^{}]+)\}/g)].map((match) => String(match[1]));

/** Build the strict Zod input schema for one operation. */
export function buildInputSchema(template: string): z.ZodTypeAny {
  const keys = pathParamKeys(template);
  if (keys.length === 0) {
    return z.object({ ...sharedShape }).strict();
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of keys) {
    shape[key] = z
      .union([z.string().min(1), z.number()])
      .describe(`Path parameter \`${key}\` from the OpenAPI path template`);
  }
  return z
    .object({
      path: z.object(shape).strict().describe("Required path parameters"),
      ...sharedShape,
    })
    .strict();
}

function humanize(operationId: string): string {
  const words = operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "204 No Content" : JSON.stringify(data);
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
  readonly path?: Record<string, string | number>;
  readonly query?: Record<string, string | number | boolean>;
  readonly body?: unknown;
  readonly headers?: Record<string, string>;
}

function defineTool(
  client: OrchidClient,
  method: string,
  path: string,
  operationId: string
): McpTool {
  const inputSchema = buildInputSchema(path);
  return {
    name: toolName(operationId),
    description: `${humanize(operationId)} (${method} ${path}) from the Netlify OpenAPI document.`,
    method,
    path,
    operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")));
      }
      const data = parsed.data as ParsedInput;
      try {
        const result = await client.call<unknown>(
          method,
          path,
          { query: data.query, body: data.body, headers: data.headers },
          data.path
        );
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) =>
    defineTool(client, endpoint.method, endpoint.path, endpoint.operationId)
  );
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

/** Default semantic MCP server instance over `https://api.netlify.com/api/v1`. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

/** Build an MCP server from client options instead of an existing client. */
export function createMcpServerFromOptions(options: ClientOptions = {}): McpServer {
  return createMcpServer(new OrchidClient(options));
}
