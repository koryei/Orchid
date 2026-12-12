import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type InvokeOptions,
  type PathValue,
  type QueryValue,
} from "./client";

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
  readonly inputSchema: z.ZodType<McpToolInput>;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Parsed input accepted by every generated MCP tool. */
export interface McpToolInput {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
}

/** Semantic MCP server exposing every operation of the Billing API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodType<McpToolInput> }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-billing-2019-10-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

/** Nesting, size and count limits that keep hostile payloads cheap to reject. */
const MAX_DEPTH = 6;
const MAX_STRING = 8_192;
const MAX_KEYS = 256;
const MAX_ITEMS = 512;
const MAX_QUERY_KEYS = 64;
const MAX_PATH_LENGTH = 256;

/** Object keys that can rewrite a prototype when merged downstream. */
const UNSAFE_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Reject path values that could escape their segment (`..`, encoded or raw). */
function isSafePathValue(text: string): boolean {
  if (text.length === 0 || text.length > MAX_PATH_LENGTH) {
    return false;
  }
  if (/[\u0000-\u001f]/.test(text) || text.includes("\\")) {
    return false;
  }
  return text.split(/[\\/]+/).every((segment) => segment !== "." && segment !== "..");
}

const safeKeySchema = z
  .string()
  .min(1)
  .max(200)
  .refine((key) => !UNSAFE_KEYS.has(key), { message: "Unsafe object key rejected" })
  .refine((key) => !/[\r\n\u0000]/.test(key), { message: "Invalid control character in key" });

const queryValueSchema = z.union([
  z.string().max(MAX_STRING).refine((value) => !/[\r\n\u0000]/.test(value), {
    message: "Invalid CRLF sequence in query value",
  }),
  z.number(),
  z.boolean(),
]);

const querySchema = z
  .record(safeKeySchema, queryValueSchema)
  .refine((record) => Object.keys(record).length <= MAX_QUERY_KEYS, {
    message: "Too many query parameters",
  })
  .optional();

/** Bounded JSON value schema; the depth is finite so parsing never recurses unbounded. */
function jsonValueSchema(depth: number): z.ZodType<unknown> {
  const scalar = z.union([z.string().max(MAX_STRING), z.number(), z.boolean(), z.null()]);
  if (depth <= 0) {
    return scalar;
  }
  const inner = jsonValueSchema(depth - 1);
  return z.union([
    scalar,
    z.array(inner).max(MAX_ITEMS),
    z.record(safeKeySchema, inner).refine((record) => Object.keys(record).length <= MAX_KEYS, {
      message: "Object has too many keys",
    }),
  ]);
}

const bodySchema = jsonValueSchema(MAX_DEPTH).optional();

/** Iteratively measure a payload so hostile input is rejected before any recursion. */
function assertBounded(value: unknown): void {
  const stack: { value: unknown; depth: number }[] = [{ value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_ITEMS * MAX_KEYS) {
      throw new Error("Payload is too large");
    }
    if (entry.depth > MAX_DEPTH) {
      throw new Error("Payload nesting is too deep");
    }
    const current = entry.value;
    if (typeof current === "string") {
      if (current.length > MAX_STRING) {
        throw new Error("Payload string is too long");
      }
      continue;
    }
    if (Array.isArray(current)) {
      if (current.length > MAX_ITEMS) {
        throw new Error("Payload array is too long");
      }
      for (const item of current) {
        stack.push({ value: item, depth: entry.depth + 1 });
      }
      continue;
    }
    if (current !== null && typeof current === "object") {
      const keys = Object.keys(current);
      if (keys.length > MAX_KEYS) {
        throw new Error("Payload object has too many keys");
      }
      for (const key of keys) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Unsafe object key rejected: ${key}`);
        }
        stack.push({ value: (current as Record<string, unknown>)[key], depth: entry.depth + 1 });
      }
    }
  }
}

/** Extract `{placeholder}` names from an OpenAPI path template. */
function pathParamNames(template: string): readonly string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

/** Build a strict schema requiring every path placeholder of `template`. */
function pathParamsSchema(template: string): z.ZodType<Record<string, PathValue> | undefined> {
  const names = pathParamNames(template);
  if (names.length === 0) {
    return z.undefined();
  }
  const shape: Record<string, z.ZodType<PathValue>> = {};
  for (const name of names) {
    shape[name] = z
      .union([
        z
          .string()
          .min(1)
          .max(MAX_PATH_LENGTH)
          .refine(isSafePathValue, { message: "Unsafe path parameter rejected" }),
        z.number().finite(),
      ])
      .describe(`Path parameter ${name}`);
  }
  return z.object(shape).strict();
}

/** Strict, per-operation input schema. */
function buildInputSchema(endpoint: EndpointSpec): z.ZodType<McpToolInput> {
  const pathSchema = pathParamsSchema(endpoint.path);
  const fields: Record<string, z.ZodType<unknown>> = { query: querySchema };
  if (pathParamNames(endpoint.path).length > 0) {
    fields["pathParams"] = pathSchema;
  }
  if (endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "PATCH") {
    fields["body"] = bodySchema;
  }
  return z.object(fields).strict() as z.ZodType<McpToolInput>;
}

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Turn an `operationId` into a snake_case tool name. */
function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase();
}

function describe(endpoint: EndpointSpec): string {
  return `${endpoint.operationId}: ${endpoint.method} ${endpoint.path} on the Azure Billing Management API.`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint.operationId),
      description: describe(endpoint),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        try {
          assertBounded(input);
        } catch (error) {
          return errorResult(error);
        }
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const options: InvokeOptions = {
          pathParams: parsed.data.pathParams,
          query: parsed.data.query,
          body: parsed.data.body,
        };
        try {
          return textResult(await client.invoke(endpoint.operationId, options));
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

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
