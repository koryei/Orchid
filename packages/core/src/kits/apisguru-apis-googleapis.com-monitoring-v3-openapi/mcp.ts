/**
 * Semantic MCP server for the Google Cloud Monitoring API v3.
 *
 * The whole tool catalogue is table-driven: one tool per row of the endpoint
 * manifest, with its strict Zod input schema generated from the row's path
 * parameters and HTTP method instead of being typed out by hand.
 */
import { z } from "zod";
import { ApiError, MonitoringClient, SDK_ENDPOINTS, type JsonObject, type Params } from "./engine";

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

/** Semantic MCP server exposing every operation of the Cloud Monitoring API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-monitoring-v3-openapi";
const SERVER_VERSION = "v3";
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 24;
const MAX_NODES = 20_000;
const MAX_STRING = 1_000_000;
const MAX_ERROR_TEXT = 2_000;

/** Iterative (stack-safe) size/depth guard for free-form JSON payloads. */
function bounded(value: unknown): boolean {
  const stack: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) {
      break;
    }
    nodes += 1;
    if (nodes > MAX_NODES || current.depth > MAX_DEPTH) {
      return false;
    }
    const node = current.node;
    if (typeof node === "string") {
      if (node.length > MAX_STRING) {
        return false;
      }
    } else if (Array.isArray(node)) {
      for (const entry of node) {
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      for (const [key, entry] of Object.entries(node)) {
        if (FORBIDDEN_KEYS.has(key)) {
          return false;
        }
        stack.push({ node: entry, depth: current.depth + 1 });
      }
    }
  }
  return true;
}

/** JSON-safe object schema for free-form Google API payloads. */
const jsonObject = z
  .record(z.string().max(512).regex(/^(?!__proto__$)(?!constructor$)(?!prototype$).*$/s), z.unknown())
  .refine(bounded, "Payload is too large or too deeply nested")
  .describe("Free-form JSON payload");

const resourceName = (label: string): z.ZodString =>
  z.string().min(1).max(1_024).describe(`${label}, e.g. projects/my-project`);

const pageSize = z.number().int().min(0).max(100_000).optional().describe("Maximum results in a single page.");
const pageToken = z.string().max(4_096).optional().describe("nextPageToken from a previous call.");
const filter = z.string().max(8_192).optional().describe("Filter expression (sorting-and-filtering syntax).");
const orderBy = z.string().max(8_192).optional().describe("Comma-separated list of fields to sort by.");
const view = z.string().max(64).optional().describe("View of the returned resources.");
const code = z.string().min(1).max(256).describe("Verification code delivered to the channel.");

/** Query parameters accepted by read operations. */
const queryShape: Record<string, z.ZodTypeAny> = { filter, orderBy, pageSize, pageToken, view };

/** `{placeholder}` names of a path template, in declaration order. */
function pathKeys(path: string): readonly string[] {
  return [...path.matchAll(/\{(\w+)\}/g)].map((match) => String(match[1]));
}

function snake(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Derive a stable tool name from an operation id, e.g. `monitoring.projects.snoozes.create` -> `snoozes_create`. */
function toolName(operationId: string): string {
  const parts = operationId.split(".").slice(1).filter((part) => part !== "projects");
  const tail = parts.length > 2 ? parts.slice(parts.length - 2) : parts;
  const names = tail[0] === "members" ? ["group", ...tail] : tail;
  return names.map(snake).join("_");
}

/** Build the strict Zod input schema of one operation from its path template and HTTP method. */
function schemaFor(method: string, path: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const key of pathKeys(path)) {
    shape[key] = resourceName(key === "parent" ? "Parent resource name" : "Resource name");
  }
  const tail = path.includes(":") ? path.slice(path.lastIndexOf(":")) : "";
  if (method === "GET") {
    Object.assign(shape, queryShape);
    return z.object(shape).strict();
  }
  if (tail === ":verify") {
    shape.code = code;
    return z.object(shape).strict();
  }
  if (tail === ":getVerificationCode") {
    shape.expireTime = z.string().max(64).optional().describe("Desired expiration time (RFC 3339).");
    shape.body = jsonObject.optional();
    return z.object(shape).strict();
  }
  if (tail === ":sendVerificationCode") {
    return z.object(shape).strict();
  }
  shape.body = jsonObject.optional();
  return z.object(shape).strict();
}

/** Bounds error text, strips control characters and redacts credential-shaped runs. */
function scrub(text: string): string {
  const withoutControls = text.replace(/[\u0000-\u001f\u007f]/g, " ");
  const withoutBearer = withoutControls.replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/g, "Bearer [REDACTED]");
  const withoutLongRuns = withoutBearer.replace(/([A-Za-z0-9._~+/-]{32,})/g, "[REDACTED]");
  return withoutLongRuns.slice(0, MAX_ERROR_TEXT);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = scrub(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const checked = schema.safeParse(input);
  if (!checked.success) {
    const issues = checked.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
    return errorResult(new Error(issues));
  }
  try {
    return textResult(await execute(checked.data));
  } catch (error) {
    return errorResult(error);
  }
}

function fillPath(template: string, values: Record<string, unknown>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => encodeURIComponent(String(values[key] ?? "")));
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MonitoringClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = schemaFor(endpoint.method, endpoint.path);
    const keys = pathKeys(endpoint.path);
    return {
      name: toolName(endpoint.operationId),
      description: `${endpoint.method} ${endpoint.path} (${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: (input) =>
        run(schema, input, async (parsed) => {
          const values = parsed as Record<string, unknown>;
          const rest: Record<string, unknown> = { ...values };
          for (const key of keys) {
            delete rest[key];
          }
          const body = rest.body as JsonObject | undefined;
          delete rest.body;
          const path = fillPath(endpoint.path, values);
          const isRead = endpoint.method === "GET";
          const query = isRead ? (rest as Params) : {};
          const payload = body ?? (isRead || Object.keys(rest).length === 0 ? undefined : (rest as JsonObject));
          return client.call(endpoint.method, path, query, payload, {});
        }),
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MonitoringClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${scrub(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MonitoringClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MonitoringClient());
