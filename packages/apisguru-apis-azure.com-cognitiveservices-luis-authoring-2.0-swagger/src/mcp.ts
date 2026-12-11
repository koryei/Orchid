import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
} from "./client";
import {
  MAX_INPUT_LENGTH,
  hasDangerousKey,
  hasTraversal,
  jsonIsSafe,
  redactSecrets,
} from "./harness";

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

/** Semantic MCP server exposing every operation of the LUIS Authoring API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-cognitiveservices-luis-authoring-2.0-swagger";
const SERVER_VERSION = "2.0";

const scalar = z.union([z.string(), z.number(), z.boolean()]);

/** Path parameters declared by a template such as `/apps/{appId}`. */
export function pathParameters(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

/** A path parameter value: bounded length, no traversal, no control characters. */
const pathValue = z
  .union([z.string().min(1).max(MAX_INPUT_LENGTH), z.number()])
  .refine((value) => !hasTraversal(String(value)), { message: "Path traversal blocked" });

/** Query-string values: bounded, traversal-free, polluting keys refused. */
const queryRecord = z
  .record(scalar)
  .refine((value) => !hasDangerousKey(value), { message: "Prototype pollution blocked" })
  .refine(
    (value) => Object.values(value).every((entry) => !hasTraversal(String(entry))),
    { message: "Path traversal blocked" }
  );

/** Header values may never carry CRLF (header injection). */
const headerRecord = z
  .record(z.string().max(MAX_INPUT_LENGTH))
  .refine((value) => !hasDangerousKey(value), { message: "Prototype pollution blocked" })
  .refine(
    (value) => Object.entries(value).every(([key, entry]) => !/[\r\n\u0000]/.test(key + entry)),
    { message: "Invalid CRLF sequence in header value" }
  );

/** Request bodies must stay shallow and small (denial-of-service guard). */
const bodyValue = z.unknown().refine(jsonIsSafe, { message: "Payload nesting too deep or payload too large" });

/** Strict Zod schema for one operation: path params, query, body and headers. */
export function buildInputSchema(template: string): z.ZodObject<z.ZodRawShape> {
  const names = pathParameters(template);
  const shape: z.ZodRawShape = {
    query: queryRecord.optional().describe("Query-string parameters"),
    body: bodyValue.optional().describe("JSON request body"),
    rawBody: z
      .string()
      .max(MAX_INPUT_LENGTH * 64)
      .optional()
      .describe("Raw request body sent verbatim"),
    headers: headerRecord.optional().describe("Extra request headers"),
  };
  if (names.length > 0) {
    const paramsShape: z.ZodRawShape = {};
    for (const name of names) {
      paramsShape[name] = pathValue.describe(`Path parameter ${name}`);
    }
    shape.params = z.object(paramsShape).strict().describe("Path parameters");
  }
  return z.object(shape).strict();
}

function toolName(spec: EndpointSpec): string {
  return spec.operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
}

function toolDescription(spec: EndpointSpec): string {
  const readable = spec.operationId.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2");
  return `${readable} — ${spec.method} ${spec.path} (LUIS Authoring API).`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface ParsedInput {
  params?: Record<string, string | number>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
  rawBody?: string;
  headers?: Record<string, string>;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec): McpTool => {
    const inputSchema = buildInputSchema(spec.path);
    return {
      name: toolName(spec),
      description: toolDescription(spec),
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const value = parsed.data as ParsedInput;
        try {
          const data = await client.callEndpoint(spec.method, spec.path, {
            params: value.params,
            query: value.query,
            body: value.body,
            rawBody: value.rawBody,
            headers: value.headers,
          });
          return textResult(data);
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
