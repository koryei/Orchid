/**
 * Semantic MCP server for the Azure Batch service.
 *
 * Every OpenAPI operation is exposed as an MCP tool with a strict Zod input
 * schema and an executable handler wired to the {@link BatchClient} SDK.
 *
 * Schemas are bounded on purpose: string lengths, JSON depth and node counts
 * are capped so hostile payloads cannot exhaust the process, and prototype
 * pollution keys are rejected before a handler ever runs.
 */
import { z } from "zod";
import {
  ApiError,
  BatchClient,
  SDK_ENDPOINTS,
  redact,
  type BatchOptions,
  type CallSpec,
  type ClientOptions,
  type PathParams,
  type QueryValue,
  type RequestOptions,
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

/** Semantic MCP server exposing every operation of the Azure Batch service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-batch-batchservice-2019-06-01.9.0-swagger";
const SERVER_VERSION = "0.0.1";
const MAX_TEXT_LENGTH = 8_192;
const MAX_PATH_PARAM_LENGTH = 1_024;
const MAX_BODY_DEPTH = 8;
const MAX_BODY_NODES = 2_048;
const MAX_BODY_STRING = 65_536;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

function hasNoCrlf(value: string): boolean {
  return !/[\r\n\u0000]/.test(value);
}

const headerText = (description: string): z.ZodType<string> =>
  z
    .string()
    .min(1)
    .max(MAX_TEXT_LENGTH)
    .refine(hasNoCrlf, { message: "Header values must not contain CRLF or NUL characters" })
    .describe(description);

const queryText = (description: string): z.ZodType<string> =>
  z
    .string()
    .max(MAX_TEXT_LENGTH)
    .refine(hasNoCrlf, { message: "Query values must not contain CRLF or NUL characters" })
    .describe(description);

/** True when a JSON-like value is shallow, small and free of prototype keys. */
export function isBoundedJson(value: unknown): boolean {
  let nodes = 0;
  const walk = (node: unknown, depth: number): boolean => {
    if (depth > MAX_BODY_DEPTH) {
      return false;
    }
    nodes += 1;
    if (nodes > MAX_BODY_NODES) {
      return false;
    }
    if (typeof node === "string") {
      return node.length <= MAX_BODY_STRING;
    }
    if (node === null || typeof node !== "object") {
      return true;
    }
    if (Array.isArray(node)) {
      return node.every((item) => walk(item, depth + 1));
    }
    const proto = Object.getPrototypeOf(node);
    if (proto !== Object.prototype && proto !== null) {
      return false;
    }
    return Object.entries(node).every(([key, item]) => !FORBIDDEN_KEYS.has(key) && walk(item, depth + 1));
  };
  return walk(value, 0);
}

const sharedShape = {
  apiVersion: z.string().min(1).max(64).optional().describe("Client API version override"),
  timeout: z.number().int().positive().max(3_600).optional().describe("Server-side timeout in seconds"),
  clientRequestId: z.string().min(1).max(256).optional().describe("Caller-generated request identity (GUID)"),
  returnClientRequestId: z.boolean().optional().describe("Echo client-request-id in the response"),
  ocpDate: headerText("RFC 1123 date-time of the request").optional(),
  ifMatch: headerText("ETag If-Match precondition").optional(),
  ifNoneMatch: headerText("ETag If-None-Match precondition").optional(),
  ifModifiedSince: headerText("If-Modified-Since precondition").optional(),
  ifUnmodifiedSince: headerText("If-Unmodified-Since precondition").optional(),
  filter: queryText("OData $filter clause").optional(),
  select: queryText("OData $select clause").optional(),
  expand: queryText("OData $expand clause").optional(),
  maxResults: z.number().int().min(1).max(1000).optional().describe("Maximum number of items to return"),
  recursive: z.boolean().optional().describe("Recurse into directories"),
  ocpRange: headerText("Byte range, e.g. bytes=0-1023").optional(),
  startTime: queryText("Earliest aggregation time for usage metrics").optional(),
  endTime: queryText("Latest aggregation time for usage metrics").optional(),
  body: z
    .unknown()
    .optional()
    .refine((value) => value === undefined || isBoundedJson(value), {
      message: "Body must be bounded JSON without prototype pollution keys",
    })
    .describe("JSON request body"),
};

/** Extract the `{param}` names of an OpenAPI path template. */
export function pathParamNames(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter((name) => name.length > 0);
}

/** Convert an operation id such as `Job_Add` to a snake_case tool name. */
export function toolName(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/[^A-Za-z0-9]+/g, "_")
    .toLowerCase()
    .replace(/^_+|_+$/g, "");
}

function pathParamSchema(name: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM_LENGTH)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), { message: `Path parameter ${name} contains control characters` })
    .refine((value) => name !== "filePath" || !value.split(/[\\/]/).some((segment) => segment === "." || segment === ".."), {
      message: "Path traversal is not allowed in filePath",
    })
    .describe(`Path parameter ${name}`);
}

/** Build the strict Zod schema for an operation. */
export function schemaFor(template: string, allowsBody: boolean): z.ZodObject<z.ZodRawShape> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(template)) {
    shape[name] = pathParamSchema(name);
  }
  const shared: Record<string, z.ZodTypeAny> = { ...sharedShape };
  if (!allowsBody) {
    delete shared.body;
  }
  return z.object({ ...shape, ...shared }).strict();
}

function toRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return {};
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return {};
  }
  return value as Record<string, unknown>;
}

function optString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function optNumber(value: unknown): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function optBoolean(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function describeOperation(operationId: string, method: string, path: string): string {
  const readable = operationId.replace(/_/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").toLowerCase();
  return `${readable.charAt(0).toUpperCase()}${readable.slice(1)} (${method} ${path})`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: BatchClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint): McpTool => {
    const paramNames = pathParamNames(endpoint.path);
    const allowsBody = endpoint.method === "POST" || endpoint.method === "PUT" || endpoint.method === "PATCH";
    const inputSchema = schemaFor(endpoint.path, allowsBody);
    return {
      name: toolName(endpoint.operationId),
      description: describeOperation(endpoint.operationId, endpoint.method, endpoint.path),
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        let parsed: unknown;
        try {
          parsed = inputSchema.parse(input);
        } catch (error) {
          return errorResult(error);
        }
        const values = toRecord(parsed);
        try {
          const pathParams: PathParams = {};
          for (const name of paramNames) {
            pathParams[name] = String(values[name] ?? "");
          }
          const options: BatchOptions = {
            apiVersion: optString(values.apiVersion),
            timeout: optNumber(values.timeout),
            clientRequestId: optString(values.clientRequestId),
            returnClientRequestId: optBoolean(values.returnClientRequestId),
            ocpDate: optString(values.ocpDate),
            ifMatch: optString(values.ifMatch),
            ifNoneMatch: optString(values.ifNoneMatch),
            ifModifiedSince: optString(values.ifModifiedSince),
            ifUnmodifiedSince: optString(values.ifUnmodifiedSince),
          };
          const query: Record<string, QueryValue> = {
            "$filter": optString(values.filter),
            "$select": optString(values.select),
            "$expand": optString(values.expand),
            maxresults: optNumber(values.maxResults),
            recursive: optBoolean(values.recursive),
            starttime: optString(values.startTime),
            endtime: optString(values.endTime),
          };
          const headers: Record<string, string> = {};
          const range = optString(values.ocpRange);
          if (range !== undefined) {
            headers["ocp-range"] = range;
          }
          const spec: CallSpec = {
            method: endpoint.method,
            path: endpoint.path,
            options,
            query,
            headers,
            body: allowsBody ? values.body : undefined,
          };
          if (paramNames.length > 0) {
            spec.pathParams = pathParams;
          }
          const request: RequestOptions = {};
          const response = await client.call(spec, request);
          return textResult({ status: response.status, data: response.data });
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: BatchClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
