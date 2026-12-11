import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { ENDPOINTS, pathParams, type EndpointSpec } from "./endpoints";
import { MAX_BODY_DEPTH, MAX_BODY_LENGTH, MAX_PARAM_LENGTH, isPrototypeKey } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Network Watcher API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** The MCP server identifier. */
export const SERVER_NAME = "apisguru-apis-azure.com-network-networkwatcher-2018-07-01-swagger";
/** The MCP server version. */
export const SERVER_VERSION = "0.0.1";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(?:\.\.|%2e|%2f|%5c|[\\/])/i;

/**
 * Reject prototype-polluting keys and payloads nested deeper than
 * {@link MAX_BODY_DEPTH}. Runs on the raw input so a `__proto__` key cannot be
 * swallowed by object construction before the check happens.
 */
function hasForbiddenKey(value: unknown, depth = 0): boolean {
  if (depth > MAX_BODY_DEPTH) {
    return true;
  }
  if (value === null || typeof value !== "object") {
    return false;
  }
  const entries: readonly (readonly [string, unknown])[] = Array.isArray(value)
    ? value.map((item: unknown, index: number): readonly [string, unknown] => [String(index), item])
    : Object.entries(value as Record<string, unknown>);
  for (const [key, child] of entries) {
    if (isPrototypeKey(key) || hasForbiddenKey(child, depth + 1)) {
      return true;
    }
  }
  return false;
}

function bodySize(value: unknown): number {
  try {
    const text = JSON.stringify(value);
    return typeof text === "string" ? text.length : Number.POSITIVE_INFINITY;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const jsonBody = z
  .custom<Record<string, unknown>>(
    (value) => isPlainObject(value) && !hasForbiddenKey(value) && bodySize(value) <= MAX_BODY_LENGTH,
    { message: "Invalid body: forbidden key, excessive nesting or oversized payload" }
  )
  .describe("JSON request body exactly as documented by the OpenAPI operation.");

/** Human description of each path placeholder used by this API. */
const PARAM_DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "The subscription credentials which uniquely identify the Microsoft Azure subscription.",
  resourceGroupName: "The name of the resource group.",
  networkWatcherName: "The name of the network watcher.",
  connectionMonitorName: "The name of the connection monitor.",
  packetCaptureName: "The name of the packet capture session.",
};

function pathParam(name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PARAM_LENGTH)
    .refine((value) => !CONTROL_CHARS.test(value), { message: `Illegal control character in ${name}` })
    .refine((value) => !TRAVERSAL.test(value), { message: `Illegal traversal sequence in ${name}` })
    .describe(PARAM_DESCRIPTIONS[name] ?? `The ${name} path parameter.`);
}

/** Operations that carry a request body. */
const BODYLESS = new Set(["GET", "DELETE", "HEAD"]);

/** Build the strict Zod input schema of one operation from its path template. */
export function buildInputSchema(endpoint: EndpointSpec): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const name of pathParams(endpoint.path)) {
    shape[name] = pathParam(name);
  }
  if (!BODYLESS.has(endpoint.method)) {
    shape.body = jsonBody.optional();
  }
  return z.object(shape).strict();
}

/** Tool name of an operation: `snake_case` of its `operationId`. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : data === undefined ? "ok" : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function scrubMessage(message: string): string {
  return message.replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const summary = error.issues
      .map((issue) => `${issue.path.length > 0 ? issue.path.join(".") : "input"}: ${issue.code}`)
      .join("; ");
    return { content: [{ type: "text", text: `Invalid input: ${summary}` }], isError: true };
  }
  const message = scrubMessage(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function toolFor(client: OrchidClient, endpoint: EndpointSpec): McpTool {
  const schema = buildInputSchema(endpoint);
  const names = pathParams(endpoint.path);
  const row = `${endpoint.method} ${endpoint.path}`;
  const hasBody = !BODYLESS.has(endpoint.method);
  return {
    name: toolName(endpoint.operationId),
    description: `${endpoint.operationId}: ${endpoint.method} ${endpoint.path}`,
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
      const args: unknown[] = names.map((name) => values[name]);
      if (hasBody && values.body !== undefined) {
        args.push(values.body);
      }
      try {
        return textResult(await client.invoke(row, args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ENDPOINTS.map((endpoint) => toolFor(client, endpoint));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({ name: entry.name, description: entry.description, inputSchema: entry.inputSchema })),
    callTool: async (name, input) => {
      const entry = tools.find((candidate) => candidate.name === name);
      if (!entry) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return entry.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
