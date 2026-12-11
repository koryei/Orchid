import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type EndpointSpec,
} from "./client";
import { MAX_JSON_DEPTH, MAX_PATH_PARAM_LENGTH, redact } from "./security";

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

/** Semantic MCP server exposing every operation of the Azure Data Share RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-datashare-datashare-2019-11-01-swagger";
const SERVER_VERSION = "0.0.1";
const PATH_PARAM = /\{([^}]+)\}/g;
const MAX_QUERY_VALUE = 2048;
const MAX_NODES = 5000;
const POLLUTION_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** A path parameter value: bounded, single-line, separator free, not a traversal hop. */
const segmentSchema = z
  .string()
  .min(1)
  .max(MAX_PATH_PARAM_LENGTH)
  .refine((value) => !/[\u0000-\u001F\u007F]/.test(value), "control characters are not allowed")
  .refine((value) => !/[/\\?#]/.test(value), "path separators are not allowed")
  .refine((value) => value !== "." && value !== "..", "path traversal is not allowed");

const apiVersionSchema = z
  .string()
  .min(1)
  .max(32)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(?:-preview)?$/, "must look like 2019-11-01")
  .optional()
  .describe("API version query parameter; defaults to 2019-11-01 when omitted.");

const skipTokenSchema = z
  .string()
  .min(1)
  .max(MAX_QUERY_VALUE)
  .optional()
  .describe("Continuation token returned by a previous page of results.");

function depthOf(value: unknown): number {
  const pending: { node: unknown; depth: number }[] = [{ node: value, depth: 0 }];
  let deepest = 0;
  let visited = 0;
  while (pending.length > 0) {
    const current = pending.pop();
    if (current === undefined) {
      break;
    }
    visited += 1;
    if (visited > MAX_NODES) {
      return Number.POSITIVE_INFINITY;
    }
    deepest = Math.max(deepest, current.depth);
    if (current.depth > MAX_JSON_DEPTH) {
      return current.depth;
    }
    const node = current.node;
    if (Array.isArray(node)) {
      for (const item of node) {
        pending.push({ node: item, depth: current.depth + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        pending.push({ node: record[key], depth: current.depth + 1 });
      }
    }
  }
  return deepest;
}

function hasPollutionKey(value: unknown): boolean {
  const pending: unknown[] = [value];
  while (pending.length > 0) {
    const node = pending.pop();
    if (Array.isArray(node)) {
      pending.push(...node);
    } else if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (POLLUTION_KEYS.has(key)) {
          return true;
        }
        pending.push(record[key]);
      }
    }
  }
  return false;
}

/** JSON body schema: bounded depth and size, free of prototype-pollution keys. */
const jsonBodySchema = z
  .unknown()
  .superRefine((value, ctx) => {
    if (hasPollutionKey(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "body must not contain prototype keys" });
    }
    if (depthOf(value) > MAX_JSON_DEPTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `body must not nest deeper than ${MAX_JSON_DEPTH}` });
    }
  })
  .pipe(z.record(z.unknown()))
  .describe("JSON request body as defined by the Data Share resource provider.");

const synchronizeBodySchema = z
  .object({ synchronizationMode: z.enum(["Incremental", "FullSync"]).optional() })
  .strict()
  .describe("Synchronization mode; incremental by default.");

const accountUpdateBodySchema = z
  .object({ tags: z.record(z.string().max(256)).optional() })
  .strict()
  .describe("Account tags to patch.");

const BODY_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Accounts_Update: accountUpdateBodySchema,
  ShareSubscriptions_Synchronize: synchronizeBodySchema,
};

/** Path parameters declared by an endpoint template. */
export function pathParamsOf(spec: EndpointSpec): readonly string[] {
  return [...spec.path.matchAll(PATH_PARAM)]
    .map((match) => match[1] ?? "")
    .filter((name) => name.length > 0);
}

/** Build the strict Zod input schema for one endpoint from its path template. */
export function schemaFor(spec: EndpointSpec): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamsOf(spec)) {
    shape[name] = segmentSchema.describe(`Path parameter ${name}.`);
  }
  shape["apiVersion"] = apiVersionSchema;
  if (spec.operationId.includes("List")) {
    shape["skipToken"] = skipTokenSchema;
  }
  if (spec.method !== "GET" && spec.method !== "DELETE") {
    shape["body"] = BODY_SCHEMAS[spec.operationId] ?? jsonBodySchema;
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown, secrets: readonly (string | undefined)[] = []): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw, secrets);
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

/** Convert an `operationId` such as `Accounts_Get` into a snake_case tool name. */
export function toolNameOf(operationId: string): string {
  return operationId
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/_+/g, "_")
    .toLowerCase();
}

function describeEndpoint(spec: EndpointSpec): string {
  const params = pathParamsOf(spec);
  const suffix = params.length > 0 ? ` Path parameters: ${params.join(", ")}.` : "";
  return `${spec.operationId} calls ${spec.method} ${spec.path} on the Azure Data Share resource provider.${suffix}`;
}

/** Build one MCP tool for an endpoint, wired to the SDK client. */
export function toolFor(client: OrchidClient, spec: EndpointSpec): McpTool {
  const schema = schemaFor(spec);
  const params = pathParamsOf(spec);
  return {
    name: toolNameOf(spec.operationId),
    description: describeEndpoint(spec),
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      const values = parsed.data as Record<string, unknown>;
      const path: Record<string, string> = {};
      for (const name of params) {
        path[name] = String(values[name]);
      }
      const query: Record<string, string> = {};
      if (values["apiVersion"] !== undefined) {
        query["api-version"] = String(values["apiVersion"]);
      }
      if (values["skipToken"] !== undefined) {
        query["$skipToken"] = String(values["skipToken"]);
      }
      try {
        return textResult(await client.invoke(spec.operationId, { path, query, body: values["body"] }));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((spec) => toolFor(client, spec));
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
      if (tool === undefined) {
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
