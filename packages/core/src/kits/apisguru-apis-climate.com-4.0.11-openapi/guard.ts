/**
 * Hostile-input screening for MCP tool calls of the Climate FieldView server.
 */
import { z } from "zod";
import type { McpTool, McpToolResult } from "./mcp-schemas";
import { createMcpServer, createMcpTools } from "./mcp";
import type { McpServer } from "./mcp";
import type { OrchidClient } from "./client";

/** Resource limits applied to untrusted MCP tool input before Zod parses it. */
export interface InputLimits {
  readonly maxDepth?: number;
  readonly maxNodes?: number;
  readonly maxBytes?: number;
  readonly maxStringLength?: number;
}

const DEFAULT_LIMITS: Required<InputLimits> = {
  maxDepth: 16,
  maxNodes: 10_000,
  maxBytes: 1024 * 1024,
  maxStringLength: 65_536,
};

const UNSAFE_KEYS: ReadonlySet<string> = new Set<string>(["__proto__", "constructor", "prototype"]);

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Invalid input";
  return { content: [{ type: "text", text: message }], isError: true };
}

function hasUnsafeKey(input: unknown): boolean {
  return (
    input !== null &&
    typeof input === "object" &&
    Object.keys(input as Record<string, unknown>).some((key) => UNSAFE_KEYS.has(key))
  );
}

/**
 * Reject prototype-pollution keys, oversized strings, and deeply nested or
 * huge payloads before they reach a Zod schema or a tool handler.
 *
 * The walk is iterative (an explicit stack) so a hostile 10,000-level nested
 * document cannot overflow the call stack, and it never evaluates a
 * user-supplied regular expression.
 */
export function assertSafeMcpInput(input: unknown, limits: InputLimits = {}): void {
  const resolved = { ...DEFAULT_LIMITS, ...limits };
  const stack: { node: unknown; depth: number }[] = [{ node: input, depth: 0 }];
  let nodes = 0;
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    const { node, depth } = entry;
    nodes += 1;
    if (nodes > resolved.maxNodes) {
      throw new Error("Refusing oversized input (too many nodes)");
    }
    if (depth > resolved.maxDepth) {
      throw new Error("Refusing deeply nested input");
    }
    if (typeof node === "string") {
      if (node.length > resolved.maxStringLength) {
        throw new Error("Refusing oversized input (string too long)");
      }
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push({ node: item, depth: depth + 1 });
      }
      continue;
    }
    if (node !== null && typeof node === "object") {
      const record = node as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        if (UNSAFE_KEYS.has(key)) {
          throw new Error(`Refusing unsafe key in input: ${key}`);
        }
        stack.push({ node: record[key], depth: depth + 1 });
      }
    }
  }
  const bytes = JSON.stringify(input) ?? "";
  if (bytes.length > resolved.maxBytes) {
    throw new Error("Refusing oversized input");
  }
}

/** Wrap a tool so every handler call screens its input against the limits first. */
export function hardenTool(tool: McpTool, limits: InputLimits = {}): McpTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema: tool.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertSafeMcpInput(input, limits);
      } catch (error) {
        return errorResult(error);
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the SDK client with hostile-input screening enabled. */
export function createHardenedMcpTools(client: OrchidClient, limits: InputLimits = {}): readonly McpTool[] {
  return createMcpTools(client).map((tool) => hardenTool(tool, limits));
}

/** Semantic MCP server that screens every tool call before Zod or the SDK runs. */
export function createHardenedMcpServer(client: OrchidClient, limits: InputLimits = {}): McpServer {
  const base = createMcpServer(client);
  const tools = base.tools.map((tool) => hardenTool(tool, limits));
  return {
    name: base.name,
    version: base.version,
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

/**
 * Bounded replacement for `z.record(jsonValueSchema)` in MCP schemas.
 *
 * The raw input is screened first (Zod's record parser assigns keys, so a
 * `__proto__` key would otherwise be swallowed by the prototype setter),
 * then the keys are length-capped before the value schema runs.
 */
export function safeRecord<Value extends z.ZodTypeAny>(
  valueSchema: Value
): z.ZodType<Record<string, z.infer<Value>>> {
  const guard = z.unknown().superRefine((input, ctx) => {
    if (hasUnsafeKey(input)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Unsafe object key" });
    }
  });
  const record = z.record(z.string().max(1024), valueSchema);
  return guard.pipe(record) as unknown as z.ZodType<Record<string, z.infer<Value>>>;
}
