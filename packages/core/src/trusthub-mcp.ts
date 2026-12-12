/**
 * Generic, table-driven MCP tool registry for Trusthub-style SDKs.
 *
 * Every OpenAPI operation becomes exactly one MCP tool with a strict Zod input
 * schema and an executable handler wired to the generated client. The registry
 * is derived from the package endpoint table, so path parameter schemas come
 * straight from each row's path template instead of being typed out by hand.
 */
import { z } from "zod";
import { assertSafeKey, encodeSegment, inspectJson } from "./trusthub-security";
import {
  pathParamNames,
  wireName,
  type ClientConfig,
  type EndpointRowShape,
  type FormValue,
  type HttpMethod,
  type JsonValue,
  type ParamKind,
  type RequestOptions,
  type ResourceResult,
} from "./trusthub-sdk";

export type { ClientConfig, ParamKind, JsonValue, FormValue } from "./trusthub-sdk";

/** Maximum nesting depth accepted for a free-form MCP JSON argument. */
export const MAX_ARG_DEPTH = 8;
/** Maximum length accepted for a free-form MCP JSON string. */
export const MAX_ARG_STRING = 10_000;
/** Maximum number of entries accepted for a free-form MCP JSON array. */
export const MAX_ARG_ITEMS = 256;
/** Maximum length accepted for a free-form MCP JSON object key. */
export const MAX_ARG_KEY = 128;
/** Maximum length accepted for one path parameter. */
export const MAX_PATH_PARAM = 64;

/**
 * Depth-limited schema for a free-form JSON argument.
 *
 * The recursion is driven by the schema depth, not by the payload, so a
 * hostile deeply nested document can never exhaust the call stack.
 */
function jsonAtDepth(depth: number): z.ZodType<JsonValue> {
  const leaf = z.union([z.string().max(MAX_ARG_STRING), z.number().finite(), z.boolean(), z.null()]);
  if (depth <= 0) return leaf as z.ZodType<JsonValue>;
  const nested = jsonAtDepth(depth - 1);
  const branch = z.union([
    leaf,
    z.array(nested).max(MAX_ARG_ITEMS),
    z.record(z.string().max(MAX_ARG_KEY), nested),
  ]);
  return branch as z.ZodType<JsonValue>;
}

/** Depth-limited schema for a free-form JSON argument. */
export const jsonValueSchema: z.ZodType<JsonValue> = jsonAtDepth(MAX_ARG_DEPTH);

/** Reject non JSON shapes, forbidden keys and oversized payloads before parsing. */
export function guarded<T>(schema: z.ZodType<T>): z.ZodType<T> {
  const check = z.unknown().superRefine((value, ctx) => {
    const problem = inspectJson(value);
    if (problem !== undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
  });
  return check.pipe(schema) as z.ZodType<T>;
}

/** The callable subset of a generated client used by tool handlers. */
export interface McpClient {
  request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T>;
}

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: McpClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

/** Lower camel case tool input name of a path parameter. */
function paramKey(name: string): string {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

/** Whether a value is safe to interpolate as a single URL path segment. */
function isSafePathValue(value: string): boolean {
  try {
    encodeSegment(value);
    return true;
  } catch {
    return false;
  }
}

/** Strict schema of one path parameter: bounded and traversal free. */
export function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM)
    .refine(isSafePathValue, { message: `Unsafe ${name} path parameter` })
    .describe(`The ${name} path parameter.`);
}

/**
 * Re-check one parsed tool value on its way to the wire: a structured value is
 * walked by {@link inspectJson} so forbidden keys and oversized documents are
 * refused, and a scalar string is length bounded.
 */
function assertFormValue(key: string, value: unknown): FormValue {
  if (value === undefined || value === null) return value;
  if (typeof value === "string") {
    if (value.length > MAX_ARG_STRING) throw new Error(`Unsafe parameter value for ${key}`);
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") return value;
  const problem = inspectJson(value);
  if (problem !== undefined) throw new Error(`${problem} (parameter ${key})`);
  return value as FormValue;
}

/** Request options of one row, derived from the parsed tool input. */
function optionsFor(
  kind: ParamKind | undefined,
  rest: ReadonlyArray<readonly [string, unknown]>
): RequestOptions {
  if (kind === "list") {
    const query: Record<string, string> = {};
    for (const [key, value] of rest) query[assertSafeKey(wireName(key))] = String(value);
    return { query };
  }
  if (kind === "body") {
    const form: Record<string, FormValue> = {};
    for (const [key, value] of rest) form[assertSafeKey(wireName(key))] = assertFormValue(key, value);
    return { form };
  }
  return {};
}

/** Extra schema fragments merged into the input schema of a row. */
export interface ToolSchemaShapes {
  /** Extra fields accepted by list operations (filters and paging). */
  readonly list?: z.ZodRawShape;
  /** Extra fields accepted by body operations. */
  readonly body?: z.ZodRawShape;
}

/** Input schema of one row: path parameters plus the row's payload shape. */
export function schemaFor(
  path: string,
  kind: ParamKind | undefined,
  shapes: ToolSchemaShapes = {}
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) shape[paramKey(name)] = pathParamSchema(name);
  if (kind === "list") return guarded(z.object({ ...shape, ...shapes.list }).strict());
  if (kind === "body") return guarded(z.object({ ...shape, ...shapes.body }).catchall(jsonValueSchema));
  return guarded(z.object(shape).strict());
}

/** Build one MCP tool per endpoint row, each with a real handler. */
export function buildTrusthubTools(
  rows: readonly EndpointRowShape[],
  toolPrefix: string,
  shapes: ToolSchemaShapes = {}
): readonly McpTool[] {
  return rows.map(([method, path, operationId, kind]) => {
    const names = pathParamNames(path).map(paramKey);
    const inputSchema = schemaFor(path, kind, shapes);
    return {
      name: `${toolPrefix}_${operationId}`,
      description: `${method} ${path}`,
      method,
      path,
      operationId,
      inputSchema,
      handler: async (input: unknown, context: McpToolContext): Promise<unknown> => {
        const parsed = inputSchema.parse(input) as Record<string, unknown>;
        const pathParams: Record<string, string> = {};
        for (const name of names) pathParams[wireName(name)] = String(parsed[name]);
        const rest = Object.entries(parsed).filter(([key]) => !names.includes(key));
        return context.client.request<ResourceResult>(
          method as HttpMethod,
          path,
          pathParams,
          optionsFor(kind, rest)
        );
      },
    };
  });
}

/** Create a tool context backed by a fresh client instance. */
export function createToolContext<T extends McpClient>(
  ctor: new (config?: ClientConfig) => T,
  config: ClientConfig = {}
): McpToolContext {
  return { client: new ctor(config) };
}

/** Invoke a registered MCP tool by name. */
export async function callTool(
  tools: readonly McpTool[],
  name: string,
  input: unknown,
  context: McpToolContext
): Promise<unknown> {
  const tool = tools.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

/** List the registered tools in MCP `tools/list` shape. */
export function listTools(
  tools: readonly McpTool[]
): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
