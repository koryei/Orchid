import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  SanitizeError,
  type ClientOptions,
} from "./client";
import { MAX_STRING_LENGTH, redactSecrets as redact } from "./security";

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

/** Longest query key or header name accepted by a tool. */
export const MAX_KEY_LENGTH = 128;
/** Maximum number of query parameters or headers per tool call. */
export const MAX_ENTRIES = 64;

const queryValueSchema = z.union([
  z.string().max(MAX_STRING_LENGTH),
  z.number(),
  z.boolean(),
]);

const keySchema = z
  .string()
  .min(1)
  .max(MAX_KEY_LENGTH)
  .refine((key) => !/[\r\n\u0000-\u001f]/.test(key), "Control characters are not allowed in keys");

const headerNameSchema = keySchema.refine(
  (key) => /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(key),
  "Invalid HTTP header name"
);

const headerValueSchema = z
  .string()
  .max(MAX_STRING_LENGTH)
  .refine((value) => !/[\r\n\u0000-\u001f]/.test(value), "CRLF or control characters in header value");

const sharedShape = {
  query: z
    .record(keySchema, queryValueSchema)
    .refine((value) => Object.keys(value).length <= MAX_ENTRIES, "Too many query parameters")
    .optional()
    .describe("Query-string parameters, e.g. { page: 1, per_page: 20 }"),
  body: z.unknown().optional().describe("JSON request body matching the OpenAPI request schema"),
  headers: z
    .record(headerNameSchema, headerValueSchema)
    .refine((value) => Object.keys(value).length <= MAX_ENTRIES, "Too many headers")
    .optional()
    .describe("Extra request headers, e.g. { 'X-Nf-Retry-Count': '1' }"),
} as const;

const pathParamKeys = (template: string): string[] =>
  [...template.matchAll(/\{([^{}]+)\}/g)].map((match) => String(match[1]));

const pathValueSchema = z
  .union([z.string().max(2_048).min(1), z.number()])
  .refine(
    (value) => !/[\r\n\u0000-\u001f]/.test(String(value)),
    "Control characters are not allowed in path parameters"
  )
  .refine(
    (value) => !/%2e|%2f|%5c/i.test(String(value)),
    "Encoded path traversal is not allowed in path parameters"
  )
  .refine(
    (value) => !String(value).split(/[\\/]+/).some((part) => part === "." || part === ".."),
    "Path traversal is not allowed in path parameters"
  );

/** Build the strict, bounded Zod input schema for one operation. */
export function buildInputSchema(template: string): z.ZodTypeAny {
  const keys = pathParamKeys(template);
  if (keys.length === 0) {
    return z.object({ ...sharedShape }).strict();
  }
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of keys) {
    shape[key] = pathValueSchema.describe(`Path parameter \`${key}\` from the OpenAPI path template`);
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
  const text =
    typeof data === "string" ? data : data === undefined ? "204 No Content" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, redactFn: (message: string) => string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactFn(raw);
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

function defineTool(client: OrchidClient, method: string, path: string, operationId: string): McpTool {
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
        return errorResult(
          new Error(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")),
          (message) => client.redact(message)
        );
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
        if (error instanceof SanitizeError) {
          return errorResult(error, (message) => client.redact(message));
        }
        return errorResult(error, (message) => client.redact(message));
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

/** Redact credentials from an arbitrary message using no known secrets. */
export function redactMessage(message: string): string {
  return redact(message, []);
}
