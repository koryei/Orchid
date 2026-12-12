import { z } from "zod";
import { HttpbinClient } from "./client";
import { ApiError } from "./errors";
import { fillPath, isDangerousKey, redact, safeEntries } from "./guards";
import type { Query, QueryValue, ResponseKind } from "./types";

/** Longest accepted string in any MCP input. */
export const MAX_STRING = 4096;
/** Maximum entries in any accepted array or record. */
const MAX_ITEMS = 256;
/** Maximum keys in any accepted record. */
const MAX_KEYS = 128;
/** Maximum JSON nesting depth accepted in tool payloads. */
const MAX_DEPTH = 8;
/** Maximum length of a path parameter. */
const MAX_SEGMENT = 2048;

/** A record key that cannot pollute an object prototype. */
export const safeKey = z
  .string()
  .min(1)
  .max(256)
  .refine((key) => !isDangerousKey(key), { message: "Prototype-polluting key rejected" });

/** A bounded record whose keys are pollution-safe. */
export function safeRecord<T extends z.ZodTypeAny>(value: T): z.ZodType<Record<string, z.output<T>>> {
  return z
    .record(safeKey, value)
    .refine((record) => Object.keys(record).length <= MAX_KEYS, {
      message: `Too many keys (max ${MAX_KEYS})`,
    }) as z.ZodType<Record<string, z.output<T>>>;
}

/** Bounded JSON value schema; depth is capped so recursive inputs terminate. */
function jsonValueAt(depth: number): z.ZodType<unknown> {
  const scalar = z.union([z.string().max(MAX_STRING), z.number(), z.boolean(), z.null()]);
  if (depth <= 0) {
    return scalar;
  }
  return z.union([scalar, z.array(jsonValueAt(depth - 1)).max(MAX_ITEMS), safeRecord(jsonValueAt(depth - 1))]);
}

/** JSON value accepted in request bodies and echoed responses. */
export const jsonValue: z.ZodType<unknown> = jsonValueAt(MAX_DEPTH);

/** A bounded, non-empty path parameter. */
export const segment = (): z.ZodString => z.string().min(1).max(MAX_SEGMENT);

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

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: HttpbinClient;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context?: McpToolContext) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the httpbin.org API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

export const SERVER_NAME = "apisguru-apis-httpbin.org-0.9.2-openapi";
export const SERVER_VERSION = "0.9.2";

export function textResult(data: unknown): McpToolResult {
  let text: string;
  if (typeof data === "string") {
    text = data;
  } else if (data instanceof ArrayBuffer) {
    text = new TextDecoder().decode(data);
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

export function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = redact(message).slice(0, 512);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

export interface ToolConfig<Shape extends z.ZodRawShape> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly shape: Shape;
  readonly as?: ResponseKind;
  readonly redirect?: RequestRedirect;
  readonly form?: boolean;
  readonly queryKeys?: readonly string[];
  readonly headerKeys?: readonly string[];
}

export function makeTool<Shape extends z.ZodRawShape>(config: ToolConfig<Shape>): McpTool {
  const inputSchema = z.object(config.shape).strict();
  const queryKeys = new Set(config.queryKeys ?? []);
  const headerKeys = new Set(config.headerKeys ?? []);
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema,
    handler: async (input: unknown, context: McpToolContext = { client: new HttpbinClient() }) => {
      const validated = inputSchema.safeParse(input);
      if (!validated.success) {
        return errorResult(validated.error);
      }
      const rest: Record<string, unknown> = {};
      for (const [key, value] of safeEntries(validated.data as Record<string, unknown>)) {
        rest[key] = value;
      }
      const query: Query = {};
      for (const [key, value] of safeEntries(rest.query as Record<string, unknown> | undefined)) {
        query[key] = value as QueryValue;
      }
      const headers: Record<string, string> = {};
      for (const [key, value] of safeEntries(rest.headers as Record<string, unknown> | undefined)) {
        headers[key] = String(value);
      }
      const body = rest.body;
      delete rest.query;
      delete rest.headers;
      delete rest.body;

      const pathParams: Record<string, string | number> = {};
      for (const key of Object.keys(rest)) {
        const value = rest[key];
        if (value === undefined) {
          continue;
        }
        if (config.path.includes(`{${key}}`)) {
          pathParams[key] = value as string | number;
          delete rest[key];
        } else if (queryKeys.has(key)) {
          query[key] = value as QueryValue;
          delete rest[key];
        } else if (headerKeys.has(key)) {
          headers[key] = String(value);
          delete rest[key];
        }
      }

      let payload: unknown = body;
      if (config.form) {
        const params = new URLSearchParams();
        for (const [key, value] of safeEntries(rest)) {
          if (value !== undefined && value !== null) {
            params.set(key, String(value));
          }
        }
        payload = params.toString();
        headers["Content-Type"] = "application/x-www-form-urlencoded";
      }

      try {
        const data = await context.client.request(config.method, fillPath(config.path, pathParams), {
          query,
          headers,
          body: payload,
          as: config.as,
          redirect: config.redirect,
        });
        return textResult(data);
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function bindTools(catalogue: readonly McpTool[], client: HttpbinClient): readonly McpTool[] {
  return catalogue.map((tool) => ({
    ...tool,
    handler: (input: unknown) => tool.handler(input, { client }),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function buildServer(catalogue: readonly McpTool[], client: HttpbinClient = new HttpbinClient()): McpServer {
  const tools = bindTools(catalogue, client);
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
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
