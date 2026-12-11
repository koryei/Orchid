import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type JsonObject,
  type PathParams,
  type QueryParams,
  type RequestBody,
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

/** Semantic MCP server exposing every operation of the Google Play EMM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-androidenterprise-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted nesting depth of an MCP tool argument tree. */
const MAX_INPUT_DEPTH = 16;
/** Maximum accepted node count of an MCP tool argument tree. */
const MAX_INPUT_NODES = 5_000;
/** Maximum accepted length of a single path or query string value. */
const MAX_STRING_LENGTH = 2_048;
/** Maximum accepted length of any text echoed back to the MCP caller. */
const MAX_RESULT_TEXT = 65_536;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const TRAVERSAL = /(?:^|[\\/])\.\.(?:[\\/]|$)|%2e|%2f|%5c|%00/i;

/**
 * Inspect the raw argument tree before Zod rebuilds it: a `__proto__` key
 * would otherwise be silently swallowed while Zod copies record entries.
 */
function unsafeInput(value: unknown): string | null {
  const budget = { nodes: 0 };
  const walk = (node: unknown, depth: number): string | null => {
    budget.nodes += 1;
    if (budget.nodes > MAX_INPUT_NODES) {
      return "input exceeds maximum node count";
    }
    if (depth > MAX_INPUT_DEPTH) {
      return "input exceeds maximum nesting depth";
    }
    if (node === null || typeof node !== "object") {
      return null;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem !== null) {
          return problem;
        }
      }
      return null;
    }
    const record = node as Record<string, unknown>;
    for (const key of Object.keys(record)) {
      if (FORBIDDEN_KEYS.has(key)) {
        return `forbidden key: ${key}`;
      }
      const problem = walk(record[key], depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  };
  return walk(value, 0);
}

function guarded<T extends z.ZodTypeAny>(inner: T, label: string): z.ZodType<z.output<T>> {
  const check = z.unknown().superRefine((value, ctx) => {
    const problem = unsafeInput(value);
    if (problem !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `${label}: ${problem}` });
    }
  });
  return check.pipe(inner) as z.ZodType<z.output<T>>;
}

const queryValueSchema = z.union([z.string().max(MAX_STRING_LENGTH), z.number().finite(), z.boolean()]);
const querySchema = guarded(z.record(queryValueSchema), "query");
const bodySchema = guarded(z.record(z.unknown()), "body");

function safeText(text: string): string {
  return text
    .replace(CONTROL_CHARS, "")
    .slice(0, MAX_RESULT_TEXT)
    .replace(/(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]")
    .replace(/([?&](?:key|access_token|token)=)[^&\s]+/gi, "$1[REDACTED]");
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text: safeText(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = safeText(raw);
  const status = error instanceof ApiError ? error.status : 0;
  const label = status >= 400 ? `${status}: ` : "";
  return { content: [{ type: "text", text: `${label}${message}` }], isError: true };
}

function toolName(operationId: string): string {
  const normalized = operationId.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  return normalized.length > 0 ? normalized.toLowerCase() : "operation";
}

function pathParamNames(path: string): readonly string[] {
  const names: string[] = [];
  for (const match of path.matchAll(/\{([^{}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}
function buildTool(endpoint: EndpointSpec, client: OrchidClient): McpTool {
  const paramNames = pathParamNames(endpoint.path);
  const shape: z.ZodRawShape = {};
  for (const name of paramNames) {
    shape[name] = z
      .string()
      .min(1)
      .max(MAX_STRING_LENGTH)
      .refine((value) => !TRAVERSAL.test(value), { message: "path traversal sequences are not allowed" })
      .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: "control characters are not allowed" })
      .describe(`Path parameter ${name}`);
  }
  shape.query = querySchema.optional().describe("Query string parameters (see the OpenAPI document)");
  shape.body = bodySchema.optional().describe("JSON request body for operations that accept one");
  const schema = z.object(shape).strict();

  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId})`,
    method: endpoint.method,
    path: endpoint.path,
    operationId: endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: PathParams = {};
      for (const name of paramNames) {
        pathParams[name] = String(values[name]);
      }
      const query = values.query as QueryParams | undefined;
      const body = values.body as RequestBody;
      try {
        const data: JsonObject = await client.call<JsonObject>(endpoint.method, endpoint.path, {
          pathParams,
          query,
          body,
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
  return SDK_ENDPOINTS.map((endpoint) => buildTool(endpoint, client));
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
        return { content: [{ type: "text", text: `Unknown tool: ${safeText(name)}` }], isError: true };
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
