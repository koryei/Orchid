/**
 * Table-driven MCP surface for the Twilio Serverless SDK.
 *
 * Each OpenAPI operation becomes one semantic tool whose Zod input schema is
 * generated from the operation's path parameters plus an optional table of
 * extra fields, so no schema is typed out by hand.
 */
import { z } from "zod";
import { ApiError } from "./engine";
import { assertSafeMcpInput, redactAuthPatterns, safeRecord } from "./guards";
import { camel, pathParams, snake } from "./names";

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

/** One OpenAPI operation as exposed by the SDK client and MCP server. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Extra (non-path) schema fields, keyed by operation id. */
export type ExtraFields = Readonly<Record<string, Record<string, z.ZodTypeAny>>>;

/** Callable SDK method shape the MCP handlers dispatch into. */
export type CallFn = (...args: unknown[]) => Promise<unknown>;

const SEGMENT_PATTERN = /^[^/\\\u0000-\u001f\u007f]+$/;

/** Reusable schema for a single URL path segment (a Twilio SID). */
export const SID = z
  .string()
  .min(1)
  .max(128)
  .regex(SEGMENT_PATTERN, "Must be a single URL path segment")
  .refine((value) => value !== "." && value !== "..", "Dot segments are not allowed");

/** Common Twilio list pagination fields. */
export const PAGE_SHAPE: Record<string, z.ZodTypeAny> = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).optional(),
  PageToken: z.string().min(1).max(1024).optional(),
};

/** Wrap a value as an MCP text result. */
export function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Wrap an error as an MCP error result, redacting leaked credentials. */
export function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactAuthPatterns(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Read a required non-empty string field from a parsed input object. */
export function str(values: Record<string, unknown>, key: string): string {
  const value = values[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required string parameter: ${key}`);
  }
  return value;
}

/** Build a strict object schema from path parameters and extra fields. */
export function buildSchema(
  params: readonly string[],
  extra: Record<string, z.ZodTypeAny>
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = Object.create(null) as Record<string, z.ZodTypeAny>;
  for (const name of params) {
    shape[name] = SID.describe(`Path parameter ${name}`);
  }
  for (const [key, value] of Object.entries(extra)) {
    shape[key] = value;
  }
  return z.object(shape).strict();
}

/** Copy only the named fields that are present in `values`. */
export function pick(
  values: Record<string, unknown>,
  keys: readonly string[]
): Record<string, unknown> {
  const out: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const key of keys) {
    if (values[key] !== undefined) {
      out[key] = values[key];
    }
  }
  return out;
}

/** Build one MCP tool from an endpoint row and a client method table. */
export function makeTool(
  entry: EndpointSpec,
  methods: Record<string, CallFn | undefined>,
  extraFields: ExtraFields = {}
): McpTool {
  const params = pathParams(entry.path);
  const extra = extraFields[entry.operationId] ?? {};
  const extraKeys = Object.keys(extra);
  const schema = buildSchema(params, extra);
  const call: CallFn = methods[camel(entry.operationId)] ?? (() => Promise.resolve(undefined));
  return {
    name: snake(entry.operationId),
    description: `${entry.operationId}: ${entry.method} ${entry.path}`,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        assertSafeMcpInput(input);
        parsed = schema.parse(input) as Record<string, unknown>;
      } catch (error) {
        return errorResult(error);
      }
      try {
        const args: unknown[] = params.map((name) => str(parsed, name));
        if (extraKeys.length > 0 || entry.method !== "DELETE") {
          args.push(pick(parsed, extraKeys));
        }
        return textResult(await call(...args));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue for every endpoint row. */
export function buildTools(
  endpoints: readonly EndpointSpec[],
  methods: Record<string, CallFn | undefined>,
  extraFields: ExtraFields = {}
): readonly McpTool[] {
  return endpoints.map((entry) => makeTool(entry, methods, extraFields));
}

/** Assemble a semantic MCP server around an already-built tool catalogue. */
export function buildServer(name: string, version: string, tools: readonly McpTool[]): McpServer {
  const registry = safeRecord(Object.fromEntries(tools.map((tool) => [tool.name, tool])));
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (toolName, input) => {
      const tool = registry[toolName];
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
