import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  callEndpoint,
  redact,
  type ClientOptions,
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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Backup for GKE API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-gkebackup-v1-openapi";
const SERVER_VERSION = "0.0.1";

/** Maximum length of a full resource name accepted from a tool caller. */
const NAME_MAX = 2_048;
/** Maximum length of a free-form query string accepted from a tool caller. */
const TEXT_MAX = 8_192;
/** Maximum number of entries in a caller-supplied string array. */
const LIST_MAX = 1_000;
const CONTROL = /[\r\n\u0000]/;
const TRAVERSAL = /\.\.|%2e|%2f|%5c|\\/i;

const jsonObject = z.record(z.unknown());

/** A bounded string that cannot carry CRLF or NUL into a header or path. */
function safeText(max: number, label: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !CONTROL.test(value), `${label} must not contain control characters`);
}

/** A bounded resource name that cannot escape its path segment. */
function resourceName(key: string): z.ZodTypeAny {
  return safeText(NAME_MAX, `{${key}}`).refine((value) => !TRAVERSAL.test(value), `{${key}} must not contain traversal sequences`);
}

/** Google common query parameters accepted by every operation. */
const COMMON: Record<string, z.ZodTypeAny> = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: safeText(TEXT_MAX, "callback").optional().describe("JSONP callback name."),
  fields: safeText(TEXT_MAX, "fields").optional().describe("Fields to include in a partial response."),
  key: safeText(TEXT_MAX, "key").optional().describe("API key that identifies your project."),
  oauthToken: safeText(TEXT_MAX, "oauthToken").optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Pretty-print the response."),
  quotaUser: safeText(TEXT_MAX, "quotaUser").optional().describe("Opaque string used for quota purposes."),
  uploadProtocol: safeText(TEXT_MAX, "uploadProtocol").optional().describe("Upload protocol for media."),
  uploadType: safeText(TEXT_MAX, "uploadType").optional().describe("Legacy upload protocol for media."),
};
const COMMON_KEYS = Object.keys(COMMON);

const PAGE = {
  pageSize: z.number().int().min(0).max(1_000).optional().describe("Maximum number of results to return."),
  pageToken: safeText(TEXT_MAX, "pageToken").optional().describe("Token from a previous list call."),
};

const LIST = {
  filter: safeText(TEXT_MAX, "filter").optional().describe("Field match expression used to filter results."),
  orderBy: safeText(TEXT_MAX, "orderBy").optional().describe("Field by which to sort results."),
};

const QUERY_KEYS = [
  "pageSize",
  "pageToken",
  "filter",
  "orderBy",
  "etag",
  "force",
  "updateMask",
  "backupId",
  "backupPlanId",
  "restoreId",
  "restorePlanId",
];

/** Split a camelCase identifier into snake_case. */
function snake(value: string): string {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Placeholder names used by a path template. */
function paramsOf(path: string): string[] {
  const out: string[] = [];
  for (const match of path.matchAll(/\{(\w+)\}/g)) {
    out.push(match[1] ?? "");
  }
  return out.filter((name) => name.length > 0);
}

/** Last path segment of a template. */
function tailOf(path: string): string {
  const parts = path.split("/");
  return parts[parts.length - 1] ?? "";
}

/** Singular resource name of a collection segment. */
function resourceOf(tail: string): string {
  return tail.replace(/s$/, "");
}

/** Semantic tool name derived from the operation, e.g. `list_backup_plans`. */
function toolName(path: string, operationId: string): string {
  const tail = tailOf(path);
  if (tail.includes(":")) {
    return snake(tail.slice(tail.indexOf(":") + 1));
  }
  const segments = operationId.split(".");
  const verb = (segments[segments.length - 1] ?? "").replace(/[A-Z].*$/, "");
  const resource = tail.startsWith("{") ? segments[segments.length - 2] ?? "" : tail;
  return `${verb}_${snake(verb === "list" ? resource : resourceOf(resource))}`;
}

/** Zod shape generated from the path parameters and the operation semantics. */
function shapeFor(method: string, path: string): Record<string, z.ZodTypeAny> {
  const shape: Record<string, z.ZodTypeAny> = { ...COMMON };
  for (const key of paramsOf(path)) {
    shape[key] = resourceName(key).describe(`Full resource name bound to {${key}}.`);
  }
  const tail = tailOf(path);
  if (path.endsWith(":getIamPolicy")) {
    shape.requestedPolicyVersion = z.number().int().min(0).max(100).optional().describe("Maximum policy version to format.");
  } else if (path.endsWith(":setIamPolicy")) {
    shape.policy = jsonObject.describe("Policy to apply.");
    shape.updateMask = safeText(TEXT_MAX, "updateMask").optional().describe("Policy field mask.");
  } else if (path.endsWith(":testIamPermissions")) {
    shape.permissions = z.array(safeText(512, "permission")).max(LIST_MAX).describe("Permissions to check.");
  } else if (path.endsWith(":cancel")) {
    shape.body = jsonObject.optional().describe("CancelOperation request body.");
  } else if (method === "GET" && !tail.startsWith("{")) {
    Object.assign(shape, PAGE, LIST);
  } else if (method === "DELETE") {
    shape.etag = safeText(TEXT_MAX, "etag").optional().describe("Optimistic concurrency etag.");
    shape.force = z.boolean().optional().describe("Delete child resources too.");
  } else if (method === "PATCH") {
    shape.updateMask = safeText(TEXT_MAX, "updateMask").optional().describe("Fields to overwrite.");
    shape.restore = jsonObject.describe("Restore resource body.");
  } else if (method === "POST") {
    const key = resourceOf(tail);
    shape[key] = jsonObject.describe(`${key} resource body.`);
    shape[`${key}Id`] = safeText(256, `${key}Id`).optional().describe(`Client-provided short name for the ${key}.`);
  }
  return shape;
}

/** Request body assembled from the validated tool input. */
function bodyFor(method: string, path: string, input: Record<string, unknown>): unknown {
  if (path.endsWith(":setIamPolicy")) {
    return { policy: input.policy, updateMask: input.updateMask };
  }
  if (path.endsWith(":testIamPermissions")) {
    return { permissions: input.permissions };
  }
  if (path.endsWith(":cancel")) {
    return input.body ?? {};
  }
  if (method === "PATCH") {
    return input.restore;
  }
  if (method === "POST") {
    return input[resourceOf(tailOf(path))];
  }
  return undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? redact(data) : JSON.stringify(data ?? {});
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build one MCP tool from an endpoint-table row. */
function makeTool(client: OrchidClient, entry: { method: string; path: string; operationId: string }): McpTool {
  const schema = z.object(shapeFor(entry.method, entry.path)).strict();
  const params = paramsOf(entry.path);
  return {
    name: toolName(entry.path, entry.operationId),
    description: `${entry.operationId}: ${entry.method} ${entry.path}.`,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: schema,
    handler: async (input) => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const data = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const key of params) {
        pathParams[key] = String(data[key]);
      }
      const query: Record<string, QueryValue> = {};
      for (const key of [...COMMON_KEYS, ...QUERY_KEYS]) {
        const value = data[key];
        if (value !== undefined) {
          query[key] = value as QueryValue;
        }
      }
      if (data.requestedPolicyVersion !== undefined) {
        query["options.requestedPolicyVersion"] = data.requestedPolicyVersion as number;
      }
      try {
        const result = await callEndpoint(
          client,
          entry.method,
          entry.path,
          pathParams,
          query,
          bodyFor(entry.method, entry.path, data)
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
  return SDK_ENDPOINTS.map((entry) => makeTool(client, entry));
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
        return { content: [{ type: "text", text: `Unknown tool: ${redact(name)}` }], isError: true };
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
