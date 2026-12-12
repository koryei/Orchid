/**
 * Generic MCP tool machinery for table-driven SDKs: the payload guard that
 * rejects denial-of-service and prototype-pollution hazards, the tool result
 * envelopes, and the loop that turns one schema row into a validated tool
 * whose handler is wired to the SDK request function.
 */
import { z } from "zod";
import { ApiError } from "./types";
import type { OperationInput, QueryValue } from "./types";
import { redactSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of an API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** The request surface an MCP handler needs from its SDK client. */
export interface RequestingClient {
  request<T>(method: string, pathTemplate: string, input?: OperationInput): Promise<T>;
}

/** One operation described for {@link buildMcpTools}. */
export interface McpToolSpec {
  readonly name: string;
  readonly summary: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly param: string;
  readonly schema: z.ZodTypeAny;
  readonly hasBody: boolean;
}

/** Maximum length of one string value accepted in a tool payload. */
export const MAX_STRING_CHARS = 8192;

/** Maximum number of values accepted in one tool payload. */
const MAX_INPUT_NODES = 5000;
/** Maximum nesting depth accepted in a tool payload. */
const MAX_INPUT_DEPTH = 16;
/** Maximum number of issues reported for one rejected payload. */
const MAX_ISSUES = 3;
/** Keys that would mutate an object prototype when merged. */
const UNSAFE_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);

/** Name of the request body field of a tool input. */
export const BODY_KEY = "body";

/** Wrap a successful value as a text tool result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Wrap a failure as a redacted, bounded error tool result. */
export function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw).slice(0, 2000);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Narrow an untrusted value to a plain record. */
export function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

/**
 * Walk an untrusted value once and report every denial-of-service or
 * prototype-pollution hazard: oversized trees, deep nesting, huge strings,
 * unsafe keys and polluted prototypes.
 */
export function payloadIssues(value: unknown): string[] {
  const issues: string[] = [];
  let nodes = 0;
  const walk = (node: unknown, depth: number): void => {
    if (issues.length >= MAX_ISSUES) return;
    nodes += 1;
    if (nodes > MAX_INPUT_NODES) {
      issues.push("Payload too large");
      return;
    }
    if (depth > MAX_INPUT_DEPTH) {
      issues.push("Payload nesting too deep");
      return;
    }
    if (typeof node === "string") {
      if (node.length > MAX_STRING_CHARS) {
        issues.push("String value too long");
      }
      return;
    }
    if (node === null || typeof node !== "object") return;
    if (Array.isArray(node)) {
      for (const item of node) walk(item, depth + 1);
      return;
    }
    const proto: unknown = Object.getPrototypeOf(node);
    if (proto !== Object.prototype && proto !== null) {
      issues.push("Unsafe object prototype rejected");
      return;
    }
    for (const [key, nested] of Object.entries(node)) {
      if (UNSAFE_KEYS.has(key)) {
        issues.push(`Unsafe object key rejected: ${key}`);
        continue;
      }
      walk(nested, depth + 1);
    }
  };
  walk(value, 0);
  return issues;
}

/** Add the payload guard to any tool schema without changing its output type. */
export function harden<Schema extends z.ZodTypeAny>(schema: Schema): z.ZodEffects<Schema> {
  return schema.superRefine((value, ctx) => {
    for (const message of payloadIssues(value)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    }
  });
}

/** Collect the scalar query parameters of a validated tool payload. */
export function queryOf(data: Record<string, unknown>, param: string): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(data)) {
    if (key === param || key === BODY_KEY) continue;
    if (UNSAFE_KEYS.has(key)) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

/** Build the MCP tool catalogue of one API bound to a specific SDK client. */
export function buildMcpTools(client: RequestingClient, specs: readonly McpToolSpec[]): readonly McpTool[] {
  return specs.map((spec): McpTool => {
    const schema = spec.schema;
    return {
      name: spec.name,
      description: `${spec.summary} (${spec.method} ${spec.path}).`,
      method: spec.method,
      path: spec.path,
      operationId: spec.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          const messages = parsed.error.issues
            .slice(0, MAX_ISSUES)
            .map((issue) => `${issue.path.join(".")}: ${issue.message}`);
          return errorResult(new Error(`Invalid input: ${messages.join("; ")}`));
        }
        const data = asRecord(parsed.data);
        const id = data[spec.param];
        if (id === undefined || id === null || id === "") {
          return errorResult(new Error(`Missing required path parameter: ${spec.param}`));
        }
        try {
          const result = await client.request<unknown>(spec.method, spec.path, {
            path: { [spec.param]: String(id) },
            query: queryOf(data, spec.param),
            body: spec.hasBody ? data[BODY_KEY] : undefined,
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function buildMcpServer(
  client: RequestingClient,
  specs: readonly McpToolSpec[],
  name: string,
  version: string
): McpServer {
  const tools = buildMcpTools(client, specs);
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
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${toolName}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
