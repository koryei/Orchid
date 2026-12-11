import { z } from "zod";
import {
  ApiError,
  FORBIDDEN_KEYS,
  OrchidClient,
  SDK_ENDPOINTS,
  assertSafeKey,
  type EndpointSpec,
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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the ClickSend API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly {
    name: string;
    description: string;
    inputSchema: z.ZodTypeAny;
  }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-clicksend.com-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Hard ceilings that keep hostile MCP payloads from exhausting the worker. */
export const MAX_PATH_VALUE_LENGTH = 1024;
export const MAX_QUERY_KEY_LENGTH = 128;
export const MAX_QUERY_VALUE_LENGTH = 4096;
export const MAX_QUERY_ENTRIES = 128;
export const MAX_BODY_DEPTH = 32;
export const MAX_BODY_NODES = 5_000;
export const MAX_BODY_STRING = 100_000;

const CONTROL_OR_NEWLINE = /[\r\n\u0000]/;

const pathValue = z
  .union([z.string().max(MAX_PATH_VALUE_LENGTH), z.number()])
  .refine((value) => !CONTROL_OR_NEWLINE.test(String(value)), {
    message: "Path parameters must not contain control characters.",
  })
  .refine((value) => !String(value).includes("..") && !/[/\\]/.test(String(value)), {
    message: "Path parameters must not contain traversal sequences.",
  });

const queryValue = z.union([
  z.string().max(MAX_QUERY_VALUE_LENGTH),
  z.number(),
  z.boolean(),
  z.null(),
]);

function safeRecord<T extends z.ZodTypeAny>(value: T) {
  return z
    .record(z.string().max(MAX_QUERY_KEY_LENGTH), value)
    .refine((record) => Object.keys(record).length <= MAX_QUERY_ENTRIES, {
      message: `At most ${MAX_QUERY_ENTRIES} entries are allowed.`,
    })
    .refine((record) => Object.keys(record).every((key) => !FORBIDDEN_KEYS.has(key)), {
      message: "Prototype-polluting keys are rejected.",
    });
}

const safeBody = z.unknown().superRefine((value, ctx) => {
  if (value === undefined) {
    return;
  }
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body is too large." });
      return;
    }
    if (current.depth > MAX_BODY_DEPTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body is nested too deeply." });
      return;
    }
    const node = current.node;
    if (typeof node === "string") {
      if (node.length > MAX_BODY_STRING) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Body string is too long." });
        return;
      }
    } else if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, child] of Object.entries(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Prototype-polluting key rejected." });
          return;
        }
        stack.push({ node: child, depth: current.depth + 1 });
      }
    }
  }
});

/** Placeholder names of a path template (`{}` and `?k=` style included). */
export function pathParamNames(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const raw = (match[1] ?? "").trim();
    const name = raw.split("?")[0]?.split("&")[0] ?? raw;
    if (name.length > 0 && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const names = pathParamNames(endpoint.path);
  const shape: z.ZodRawShape = {};
  if (names.length > 0) {
    const pathShape: z.ZodRawShape = {};
    for (const name of names) {
      pathShape[name] = pathValue.describe(`Path parameter "${name}".`);
    }
    shape.pathParams = z.object(pathShape).strict().describe("Values for the path placeholders.");
  } else {
    shape.pathParams = safeRecord(pathValue)
      .optional()
      .describe("No path placeholders are required for this operation.");
  }
  shape.query = safeRecord(queryValue)
    .optional()
    .describe("Query-string parameters, including those embedded in the path template.");
  if (endpoint.method !== "GET" && endpoint.method !== "HEAD") {
    shape.body = safeBody.describe("JSON request body.");
  }
  return z.object(shape).strict();
}

function toolName(endpoint: EndpointSpec, index: number): string {
  const slug = endpoint.path
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .toLowerCase();
  return `${endpoint.method.toLowerCase()}_${slug || "root"}_${index}`;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, client: OrchidClient): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = client.redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

interface ParsedArgs {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | null>;
  body?: unknown;
}

function checkedPathParams(
  pathParams: Record<string, string | number> | undefined
): Record<string, string | number> | undefined {
  if (pathParams === undefined) {
    return undefined;
  }
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(pathParams)) {
    assertSafeKey(key, "pathParams");
    out[key] = value;
  }
  return out;
}

function checkedQuery(
  query: Record<string, string | number | boolean | null> | undefined
): Record<string, string | number | boolean | null> | undefined {
  if (query === undefined) {
    return undefined;
  }
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key, "query");
    out[key] = value;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint, index) => {
    const inputSchema = buildInputSchema(endpoint);
    return {
      name: toolName(endpoint, index),
      description: `${endpoint.method} ${endpoint.path} — ${endpoint.operationId} (ClickSend REST API v3).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input ?? {});
        if (!parsed.success) {
          const issues = parsed.error.issues.map((issue) => issue.message).join("; ");
          return errorResult(new Error(issues || "Invalid tool input"), client);
        }
        const args = parsed.data as ParsedArgs;
        try {
          const result = await client.call(endpoint.method, endpoint.path, {
            pathParams: checkedPathParams(args.pathParams),
            query: checkedQuery(args.query),
            body: args.body,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error, client);
        }
      },
    } satisfies McpTool;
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
        return {
          content: [{ type: "text", text: `Unknown tool: ${client.redact(name)}` }],
          isError: true,
        };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
