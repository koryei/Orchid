/**
 * Hardened façade over the semantic MCP tool catalogue.
 *
 * The tools produced by {@link hardenTool} keep the exact OpenAPI parity of
 * {@link MCP_TOOLS} but additionally:
 *
 * - bound the accepted input size and nesting depth before a Zod schema runs,
 *   so an oversized or deeply nested payload cannot exhaust memory or the
 *   stack inside a recursive consumer,
 * - re-validate the input with the bounded schema before dispatching, and
 * - redact anything that looks like an API credential from the tool output.
 */
import { z } from "zod";
import { MCP_SERVER, MCP_TOOLS, type McpServer, type McpTool, type McpToolResult } from "./mcp";
import { MAX_BODY_DEPTH, redactText } from "./security";

export { redactText };

/** Maximum accepted serialized size of one MCP tool input. */
export const MAX_MCP_INPUT_LENGTH = 65_536;

/**
 * Measure an untrusted value without recursing: total scalar/key size and
 * maximum container nesting depth. Cycles are visited once.
 */
export function inspectInput(value: unknown): { size: number; depth: number } {
  let size = 0;
  let depth = 0;
  const seen = new Set<unknown>();
  const stack: { node: unknown; level: number }[] = [{ node: value, level: 0 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (entry === undefined) {
      break;
    }
    if (entry.level > depth) {
      depth = entry.level;
    }
    if (depth > MAX_BODY_DEPTH || size > MAX_MCP_INPUT_LENGTH) {
      return { size, depth };
    }
    const node = entry.node;
    if (typeof node === "string") {
      size += node.length;
    } else if (typeof node === "number" || typeof node === "boolean") {
      size += 8;
    } else if (Array.isArray(node)) {
      if (seen.has(node)) {
        continue;
      }
      seen.add(node);
      for (const item of node) {
        stack.push({ node: item, level: entry.level + 1 });
      }
    } else if (node !== null && typeof node === "object") {
      if (seen.has(node)) {
        continue;
      }
      seen.add(node);
      for (const [key, item] of Object.entries(node as Record<string, unknown>)) {
        size += key.length;
        stack.push({ node: item, level: entry.level + 1 });
      }
    }
  }
  return { size, depth };
}

/**
 * Wrap a schema so oversized or deeply nested input is rejected before the
 * original (possibly expensive) validation runs.
 */
export function boundedSchema<S extends z.ZodTypeAny>(schema: S): z.ZodTypeAny {
  const guard = z.unknown().superRefine((value, ctx) => {
    const { size, depth } = inspectInput(value);
    if (size > MAX_MCP_INPUT_LENGTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload too large" });
    }
    if (depth > MAX_BODY_DEPTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Payload nesting too deep" });
    }
  });
  return guard.pipe(schema);
}

/** Wrap one tool with bounded validation and output redaction. */
export function hardenTool(tool: McpTool): McpTool {
  const inputSchema = boundedSchema(tool.inputSchema);
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    operationId: tool.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const checked = inputSchema.safeParse(input);
      if (!checked.success) {
        return { content: [{ type: "text", text: "Invalid tool input" }], isError: true };
      }
      const result = await tool.handler(input);
      return {
        ...result,
        content: result.content.map((entry) => ({
          type: "text" as const,
          text: redactText(entry.text),
        })),
      };
    },
  };
}

/** Hardened tool catalogue: same 100% OpenAPI parity, bounded input. */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map(hardenTool);

/** Hardened MCP server exposing the bounded tool catalogue. */
export const HARDENED_MCP_SERVER: McpServer = {
  name: MCP_SERVER.name,
  version: MCP_SERVER.version,
  tools: HARDENED_MCP_TOOLS,
  listTools: () =>
    HARDENED_MCP_TOOLS.map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: tool.inputSchema,
    })),
  callTool: async (name, input) => {
    const tool = HARDENED_MCP_TOOLS.find((entry) => entry.name === name);
    if (!tool) {
      return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
    }
    return tool.handler(input);
  },
};
