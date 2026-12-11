import { z } from "zod";
import {
  ApiError,
  BatchClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
  type QueryValue,
} from "./client";
import { SecurityError, assertSafeKey, ownField, redactSecret, safeHeaderValue, safePathParam } from "./security";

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
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Azure Batch API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-windows.net-batch-batchservice-2016-07-01.3.1-swagger";
const SERVER_VERSION = "0.0.1";

const PATH_PARAM = /\{([^{}]+)\}/g;

/** Maximum accepted length for an OData or free-text query value. */
const MAX_QUERY_LENGTH = 2048;

/** Maximum accepted depth of a raw tool input object. */
const MAX_INPUT_DEPTH = 8;

/** Control characters, including CR and LF, that enable header injection. */
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;

/** Property names that must never reach an object merge. */
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

/** Schema key to wire query parameter name. */
const QUERY_KEYS: Readonly<Record<string, string>> = {
  timeout: "timeout",
  filter: "$filter",
  select: "$select",
  expand: "$expand",
  maxResults: "maxresults",
  recursive: "recursive",
};

/** Schema key to wire header name. */
const HEADER_KEYS: Readonly<Record<string, string>> = {
  clientRequestId: "client-request-id",
  returnClientRequestId: "return-client-request-id",
  ocpDate: "ocp-date",
  ifMatch: "If-Match",
  ifNoneMatch: "If-None-Match",
  ifModifiedSince: "If-Modified-Since",
  ifUnmodifiedSince: "If-Unmodified-Since",
  ocpRange: "ocp-range",
};

interface ToolMeta {
  readonly endpoint: EndpointSpec;
  readonly pathParams: readonly string[];
  readonly queryFields: readonly string[];
  readonly headerFields: readonly string[];
  readonly hasBody: boolean;
}

/** Reject hostile property names, cycles and absurd nesting in raw tool input. */
function assertSafeInput(input: unknown): void {
  if (input === null || typeof input !== "object") {
    return;
  }
  const seen = new Set<object>();
  const walk = (value: unknown, depth: number): void => {
    if (depth > MAX_INPUT_DEPTH) {
      throw new SecurityError(`Tool input nesting exceeds ${MAX_INPUT_DEPTH} levels`);
    }
    if (typeof value !== "object" || value === null) {
      return;
    }
    if (seen.has(value)) {
      throw new SecurityError("Tool input contains a cycle");
    }
    seen.add(value);
    if (Array.isArray(value)) {
      for (const item of value) walk(item, depth + 1);
    } else {
      const record = value as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        assertSafeKey(key);
        walk(record[key], depth + 1);
      }
    }
    seen.delete(value);
  };
  walk(input, 1);
}

/** Check a free-text query value for header injection and length abuse. */
function safeQueryValue(text: string): string {
  if (text.length > MAX_QUERY_LENGTH) {
    throw new SecurityError("Query value too long");
  }
  if (CONTROL_CHARS.test(text)) {
    throw new SecurityError("Control character in query value");
  }
  return text;
}

/** Own-property read that never falls through to a polluted prototype. */
function field(source: unknown, key: string): unknown {
  if (FORBIDDEN_KEYS.has(key)) {
    return undefined;
  }
  return ownField(source, key);
}

/** Convert a validated tool input member to a query value. */
function toQueryValue(value: unknown): QueryValue {
  if (typeof value === "string") {
    return safeQueryValue(value);
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

/** Result envelope for a refused or failed call, with any credential stripped. */
function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecret(raw, secret);
  const status = error instanceof ApiError ? error.status : 0;
  const code = error instanceof ApiError && error.code ? `${redactSecret(error.code, secret)} ` : "";
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${code}${message}` : message }],
    isError: true,
  };
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function pathParamsOf(path: string): string[] {
  const names: string[] = [];
  for (const match of path.matchAll(PATH_PARAM)) {
    const name = match[1];
    if (name !== undefined) names.push(name);
  }
  return names;
}

function metaFor(endpoint: EndpointSpec): ToolMeta {
  const operationId = endpoint.operationId;
  const isList = operationId.includes("List");
  const isRead = endpoint.method === "GET" || endpoint.method === "HEAD";
  const isFile = operationId.startsWith("File_");
  const queryFields: string[] = ["timeout"];
  if (isList) {
    queryFields.push("filter", "maxResults");
  }
  if (isList && !operationId.startsWith("File_List")) {
    queryFields.push("select");
  }
  if (
    isList &&
    (operationId.startsWith("Pool_List") ||
      operationId.startsWith("Job_List") ||
      operationId.startsWith("Task_List") ||
      operationId.startsWith("JobSchedule_List"))
  ) {
    queryFields.push("expand");
  }
  if (endpoint.method === "GET" && !isList && (operationId.endsWith("_Get") || operationId.endsWith("Subtasks"))) {
    queryFields.push("select");
  }
  if (isFile && endpoint.method === "DELETE") {
    queryFields.push("recursive");
  }
  if (isFile && operationId.startsWith("File_List")) {
    queryFields.push("recursive");
  }
  const headerFields: string[] = [
    "clientRequestId",
    "returnClientRequestId",
    "ocpDate",
    "ifMatch",
    "ifNoneMatch",
    "ifModifiedSince",
    "ifUnmodifiedSince",
  ];
  if (isFile && endpoint.method === "GET" && operationId.includes("Get")) {
    headerFields.push("ocpRange");
  }
  return {
    endpoint,
    pathParams: pathParamsOf(endpoint.path),
    queryFields,
    headerFields,
    hasBody: !isRead,
  };
}

function buildSchema(meta: ToolMeta): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of meta.pathParams) {
    shape[name] = z
      .string()
      .min(1)
      .max(1024)
      .refine((value) => !/[\u0000-\u001f\u007f\\]/.test(value), "Control character or backslash in path parameter")
      .refine((value) => !/%2e|%2f|%5c|%00/i.test(value), "Encoded traversal sequence in path parameter")
      .refine(
        (value) => value.split("/").every((segment) => segment !== "." && segment !== ".."),
        "Path traversal in path parameter"
      )
      .describe(`Path parameter \`${name}\` substituted into ${meta.endpoint.path}.`);
  }
  for (const key of meta.queryFields) {
    const wire = QUERY_KEYS[key] ?? key;
    if (key === "timeout") {
      shape[key] = z
        .number()
        .int()
        .positive()
        .max(86_400)
        .optional()
        .describe(`Server-side processing budget in seconds (query \`${wire}\`).`);
    } else if (key === "filter" || key === "select" || key === "expand") {
      shape[key] = z
        .string()
        .max(2048)
        .refine((value) => !CONTROL_CHARS.test(value), "Control character in query value")
        .optional()
        .describe(`OData \`${wire}\` clause.`);
    } else if (key === "maxResults") {
      shape[key] = z
        .number()
        .int()
        .min(1)
        .max(1000)
        .optional()
        .describe(`Maximum items to return (query \`${wire}\`, 1-1000).`);
    } else {
      shape[key] = z.boolean().optional().describe(`Recurse into directories (query \`${wire}\`).`);
    }
  }
  for (const key of meta.headerFields) {
    const wire = HEADER_KEYS[key] ?? key;
    if (key === "returnClientRequestId") {
      shape[key] = z.boolean().optional().describe(`Echo \`${wire}\` in the response.`);
    } else if (key === "ifModifiedSince" || key === "ifUnmodifiedSince" || key === "ocpDate") {
      shape[key] = z
        .string()
        .max(1024)
        .refine((value) => !CONTROL_CHARS.test(value), "Control character in header value")
        .optional()
        .describe(`RFC 1123 date-time for \`${wire}\`.`);
    } else {
      shape[key] = z
        .string()
        .max(4096)
        .refine((value) => !CONTROL_CHARS.test(value), "Control character in header value")
        .optional()
        .describe(`Request header \`${wire}\`.`);
    }
  }
  if (meta.hasBody) {
    shape["body"] = z
      .record(z.string(), z.unknown())
      .optional()
      .describe("JSON request body; the service validates required members for write operations.");
  }
  return z.object(shape).strict();
}

function toolName(operationId: string): string {
  return operationId.toLowerCase();
}

function describeTool(meta: ToolMeta): string {
  const params = meta.pathParams.length > 0 ? ` Path parameters: ${meta.pathParams.join(", ")}.` : "";
  const body = meta.hasBody ? " Accepts an optional JSON request body." : "";
  return `Azure Batch ${meta.endpoint.operationId} (${meta.endpoint.method} ${meta.endpoint.path}).${params}${body}`;
}

function buildTool(client: BatchClient, meta: ToolMeta): McpTool {
  const schema = buildSchema(meta);
  return {
    name: toolName(meta.endpoint.operationId),
    description: describeTool(meta),
    method: meta.endpoint.method,
    path: meta.endpoint.path,
    operationId: meta.endpoint.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertSafeInput(input);
      } catch (error) {
        return errorResult(error);
      }
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      const data: unknown = parsed.data;
      const pathParams: Record<string, string> = {};
      for (const name of meta.pathParams) {
        const value = field(data, name);
        if (value !== undefined) pathParams[name] = safePathParam(name, String(value));
      }
      const query: Record<string, QueryValue> = {};
      for (const key of meta.queryFields) {
        const value = toQueryValue(field(data, key));
        if (value !== undefined) query[QUERY_KEYS[key] ?? key] = value;
      }
      const headers: Record<string, string | undefined> = {};
      for (const key of meta.headerFields) {
        const value = field(data, key);
        if (value !== undefined) headers[HEADER_KEYS[key] ?? key] = safeHeaderValue(String(value));
      }
      const body = field(data, "body");
      try {
        const result = await client.invoke(meta.endpoint.operationId, {
          pathParams,
          query,
          headers,
          body,
        });
        return textResult(result);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BatchClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => buildTool(client, metaFor(endpoint)));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BatchClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new BatchClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new BatchClient());

export type { ClientOptions };
