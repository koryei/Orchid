/**
 * MCP tool factory and server: strict schemas, redacted errors and dispatch
 * onto the SDK client.
 */
import { z } from "zod";
import type { OrchidClientBase } from "./client-base";
import { buildSchema, OPERATIONS, type OperationDef } from "./operations";
import { ApiError } from "./transport";
import type { QueryValue } from "./types";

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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SECRET_PATTERNS: readonly (readonly [RegExp, string])[] = [
  [/(api[_-]?key["']?\s*[:=]\s*)["']?[^\s"',;]+/gi, "$1[REDACTED]"],
  [/(bearer\s+)[A-Za-z0-9._~+/=-]+/gi, "$1[REDACTED]"],
  [/((?:access|refresh|idv)[_-]?token["']?\s*[:=]\s*)["']?[^\s"',;]+/gi, "$1[REDACTED]"],
  [/(authorization["']?\s*[:=]\s*)["']?[^\s"',;]+/gi, "$1[REDACTED]"],
  [/(\b(?:sk|pk)_(?:live|test)_)[A-Za-z0-9]+/g, "$1[REDACTED]"],
];

function redact(text: string): string {
  let output = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) {
    output = output.replace(pattern, replacement);
  }
  return output;
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => issue.message).join("; ");
    return { content: [{ type: "text", text: redact(issues) }], isError: true };
  }
  const message = redact(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: Record<string, unknown>) => Promise<unknown>
): Promise<McpToolResult> {
  const result = schema.safeParse(input);
  if (!result.success) {
    return errorResult(result.error);
  }
  const parsed = result.data as Record<string, unknown>;
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function toQueryValue(value: unknown): QueryValue | readonly (string | number)[] {
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry)).join(",");
  }
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return undefined;
}

function makeTool(client: OrchidClientBase, def: OperationDef): McpTool {
  const schema = buildSchema(def);
  const pathKeys = Object.keys(def.pathParams ?? {});
  const queryKeys = Object.keys(def.queryParams ?? {});
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: schema,
    handler: (input) =>
      run(schema, input, async (values) => {
        const path: Record<string, string | number> = {};
        for (const key of pathKeys) {
          path[key] = String(values[key]);
        }
        const query: Record<string, QueryValue | readonly (string | number)[]> = {};
        for (const key of queryKeys) {
          query[key] = toQueryValue(values[key]);
        }
        return client.call(def.method, def.path, { path, query, body: values.body }, {
          background: values.background === true,
        });
      }),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClientBase): readonly McpTool[] {
  return OPERATIONS.map((def) => makeTool(client, def));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(
  client: OrchidClientBase,
  name: string,
  version: string
): McpServer {
  const tools = createMcpTools(client);
  return {
    name,
    version,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (toolName, input) => {
      const tool = tools.find((entry) => entry.name === toolName);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}
