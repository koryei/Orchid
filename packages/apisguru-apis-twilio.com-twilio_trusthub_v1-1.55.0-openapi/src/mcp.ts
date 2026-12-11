/**
 * Semantic MCP server for the Twilio Trusthub v1 REST API.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link TrusthubClient}. The
 * registry is generated from {@link ENDPOINT_ROWS}, so path parameter schemas
 * come straight from each row's path template.
 *
 * Untrusted tool input is bounded before it is parsed: path parameters refuse
 * traversal and control characters, free-form JSON is depth, size and key
 * limited, and prototype-polluting keys are rejected outright.
 */
import { z } from "zod";
import {
  ENDPOINT_ROWS,
  TrusthubClient,
  pathParamNames,
  type ClientConfig,
  type FormValue,
  type JsonValue,
  type RequestOptions,
} from "./client.js";
import { assertSafeKey, encodeSegment, inspectJson } from "./security.js";

/** Maximum nesting depth accepted for a free-form MCP JSON argument. */
const MAX_ARG_DEPTH = 8;
/** Maximum length accepted for a free-form MCP JSON string. */
const MAX_ARG_STRING = 10_000;
/** Maximum number of entries accepted for a free-form MCP JSON array. */
const MAX_ARG_ITEMS = 256;
/** Maximum length accepted for a free-form MCP JSON object key. */
const MAX_ARG_KEY = 128;
/** Maximum length accepted for one path parameter. */
const MAX_PATH_PARAM = 64;

const pageShape = {
  pageSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .optional()
    .describe("How many resources to return in each list page. Default 50, maximum 1000."),
  page: z.number().int().min(0).optional().describe("The page index. This value is simply for client state."),
  pageToken: z.string().max(1024).optional().describe("The page token, provided by the API."),
};

const listFilterShape = {
  status: z.string().max(64).optional().describe("Only return resources with the given verification status."),
  friendlyName: z.string().max(256).optional().describe("The string that you assigned to describe the resource."),
  policySid: z.string().max(64).optional().describe("The unique string of a policy associated with the resource."),
  channelEndpointSid: z.string().max(64).optional().describe("The SID of a channel endpoint."),
  channelEndpointSids: z.string().max(2048).optional().describe("Comma separated list of channel endpoint SIDs."),
};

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

const jsonValueSchema = jsonAtDepth(MAX_ARG_DEPTH);

/** Reject non JSON shapes, forbidden keys and oversized payloads before parsing. */
function guarded<T>(schema: z.ZodType<T>): z.ZodType<T> {
  const check = z.unknown().superRefine((value, ctx) => {
    const problem = inspectJson(value);
    if (problem !== undefined) ctx.addIssue({ code: z.ZodIssueCode.custom, message: problem });
  });
  return check.pipe(schema) as z.ZodType<T>;
}

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TrusthubClient;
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

/** Camel case SDK parameter name to the wire name used by the API. */
function wireName(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1);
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

function pathParamSchema(name: string): z.ZodTypeAny {
  return z
    .string()
    .min(1)
    .max(MAX_PATH_PARAM)
    .refine(isSafePathValue, { message: `Unsafe ${name} path parameter` })
    .describe(`The ${name} path parameter.`);
}

function schemaFor(path: string, kind: "list" | "body" | undefined): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(path)) shape[paramKey(name)] = pathParamSchema(name);
  if (kind === "list") return guarded(z.object({ ...shape, ...listFilterShape, ...pageShape }).strict());
  if (kind === "body") return guarded(z.object(shape).catchall(jsonValueSchema));
  return guarded(z.object(shape).strict());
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

/** Build the request options of one row from the parsed tool input. */
function optionsFor(
  kind: "list" | "body" | undefined,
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

/** Every OpenAPI operation as one MCP tool with a real handler. */
export const MCP_TOOLS: readonly McpTool[] = ENDPOINT_ROWS.map(([method, path, operationId, kind]) => {
  const names = pathParamNames(path).map(paramKey);
  const inputSchema = schemaFor(path, kind);
  return {
    name: `trusthub_${operationId}`,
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
      return context.client.request(method, path, pathParams, optionsFor(kind, rest));
    },
  };
});

/** Create a tool context backed by a fresh {@link TrusthubClient}. */
export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new TrusthubClient(config) };
}

/** Invoke a registered MCP tool by name. */
export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

/** List the registered tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
