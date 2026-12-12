/**
 * MCP tool framework shared by the Adyen Terminal API (v1) server.
 *
 * A tool is one row: a name, a description, a strict Zod schema and a handler
 * that dispatches to the SDK method of the same name. The framework validates
 * hostile input (bounded, pollution-free, `safeParse`) before any request is
 * sent and reports issue paths and codes only, never the rejected values.
 */
import { z } from "zod";
import { MAX_JSON_DEPTH, SecurityError, sanitizeJson } from "./security";
import { TerminalApiClient } from "./client";
import type { JsonObject } from "./models";

/** Largest serialized tool input accepted. */
const MAX_INPUT_CHARS = 1_000_000;

/** Longest tool name accepted by {@link findTool}. */
const MAX_TOOL_NAME_LENGTH = 64;

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: TerminalApiClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: TerminalApiClient) => Promise<unknown>;
}

/** Declaration of one MCP tool: everything except the generated handler. */
export interface ToolRow {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly schema: z.ZodTypeAny;
}

let sharedClient: TerminalApiClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): TerminalApiClient {
  if (sharedClient === null) {
    sharedClient = new TerminalApiClient();
  }
  return sharedClient;
}

/** Reports at most a handful of issue locations and codes, never the values. */
export function describeIssues(error: z.ZodError): string {
  const shown = error.issues.slice(0, 5).map((issue) => {
    const where = issue.path.length > 0 ? issue.path.join(".").slice(0, 120) : "(root)";
    return `${where}:${issue.code}`;
  });
  const hidden = error.issues.length - shown.length;
  const suffix = hidden > 0 ? ` (+${hidden} more)` : "";
  return `Invalid MCP tool input: ${shown.join(", ")}${suffix}`;
}

/**
 * Validates raw tool input:
 * 1. bounded, pollution-free copy of the value (depth, count, size),
 * 2. schema validation with `safeParse`,
 * 3. a value-free error on failure.
 */
export function parseToolInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const safe = sanitizeJson(input, MAX_JSON_DEPTH);
  const serialized = JSON.stringify(safe);
  if (typeof serialized === "string" && serialized.length > MAX_INPUT_CHARS) {
    throw new SecurityError("MCP tool input exceeds the maximum payload size");
  }
  const result = schema.safeParse(safe);
  if (!result.success) {
    throw new SecurityError(describeIssues(result.error));
  }
  return result.data as z.infer<S>;
}

/** Wraps one row into a tool whose handler calls the same-named SDK method. */
export function defineTool(row: ToolRow): McpTool {
  return {
    name: row.name,
    description: row.description,
    method: row.method,
    path: row.path,
    inputSchema: row.schema,
    handler: (input: unknown, client?: TerminalApiClient): Promise<unknown> => {
      const parsed = parseToolInput(row.schema, input) as JsonObject;
      const active = client ?? getSharedClient();
      const slots = active as unknown as Record<
        string,
        ((body: JsonObject) => Promise<unknown>) | undefined
      >;
      const call = slots[row.name];
      if (call === undefined) {
        throw new Error(`Unknown SDK method: ${row.name}`);
      }
      return call.apply(active, [parsed]);
    },
  };
}

/** Builds every tool of a server from its row table. */
export function buildTools(rows: readonly ToolRow[]): McpTool[] {
  return rows.map(defineTool);
}

/** Returns the tool registered under `name`, if any. */
export function findTool(tools: readonly McpTool[], name: string): McpTool | undefined {
  if (typeof name !== "string" || name.length === 0 || name.length > MAX_TOOL_NAME_LENGTH) {
    return undefined;
  }
  return tools.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  tools: readonly McpTool[],
  name: string,
  input: JsonObject,
  client?: TerminalApiClient
): Promise<unknown> {
  const tool = findTool(tools, name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${String(name).slice(0, MAX_TOOL_NAME_LENGTH)}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(
  tools: readonly McpTool[]
): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
