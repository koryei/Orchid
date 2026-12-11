import { z } from "zod";
import type { McpServer, McpTool, McpToolResult } from "./mcp";

/** Maximum allowed nesting depth of an MCP tool input. */
export const MAX_TOOL_DEPTH = 8;
/** Maximum allowed length of a single string inside an MCP tool input. */
export const MAX_TOOL_STRING = 64 * 1024;
/** Maximum allowed number of array items or object entries per level. */
export const MAX_TOOL_ITEMS = 512;

const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

interface Frame {
  readonly value: unknown;
  readonly depth: number;
}

/**
 * Walk a tool input iteratively (never recursively, so hostile nesting cannot
 * overflow the stack) and return the first refusal reason, or `null` when the
 * input is acceptable. This neutralises prototype-pollution keys, oversized
 * payloads and deep-nesting denial of service before any Zod schema runs.
 */
export function inspectInput(input: unknown): string | null {
  const stack: Frame[] = [{ value: input, depth: 0 }];
  while (stack.length > 0) {
    const frame = stack.pop();
    if (!frame) {
      break;
    }
    const { value, depth } = frame;
    if (depth > MAX_TOOL_DEPTH) {
      return "Tool input nesting too deep";
    }
    if (typeof value === "string") {
      if (value.length > MAX_TOOL_STRING) {
        return "Tool input string too large";
      }
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length > MAX_TOOL_ITEMS) {
        return "Tool input array too large";
      }
      for (const item of value) {
        stack.push({ value: item, depth: depth + 1 });
      }
      continue;
    }
    if (value !== null && typeof value === "object") {
      const entries = Object.entries(value as Record<string, unknown>);
      if (entries.length > MAX_TOOL_ITEMS) {
        return "Tool input object too large";
      }
      for (const [key, child] of entries) {
        if (FORBIDDEN_KEYS.has(key)) {
          return `Unsafe object key refused: ${key}`;
        }
        if (key.length > 256) {
          return "Tool input key too long";
        }
        stack.push({ value: child, depth: depth + 1 });
      }
    }
  }
  return null;
}

/** Wrap a Zod schema so hostile inputs are refused before shape validation. */
export function guardSchema<Schema extends z.ZodTypeAny>(
  schema: Schema
): z.ZodEffects<Schema, z.infer<Schema>, z.input<Schema>> {
  return schema.superRefine((value, ctx) => {
    const reason = inspectInput(value);
    if (reason !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: reason });
    }
  });
}

function refused(reason: string): McpToolResult {
  return { content: [{ type: "text", text: reason }], isError: true };
}

/** Harden one MCP tool: guarded schema plus a handler that refuses hostile input. */
export function guardTool(tool: McpTool): McpTool {
  return {
    ...tool,
    inputSchema: guardSchema(tool.inputSchema),
    handler: async (input: unknown): Promise<McpToolResult> => {
      const reason = inspectInput(input);
      if (reason !== null) {
        return refused(reason);
      }
      return tool.handler(input);
    },
  };
}

/** Harden every tool of an MCP server. */
export function guardServer(server: McpServer): McpServer {
  const tools = server.tools.map(guardTool);
  return {
    name: server.name,
    version: server.version,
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
        return refused(`Unknown tool: ${name}`);
      }
      return tool.handler(input);
    },
  };
}
