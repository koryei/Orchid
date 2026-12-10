/**
 * Hardened MCP tool surface.
 *
 * Wraps every tool from {@link MCP_TOOLS} with a pre-parse guard that rejects
 * denial-of-service payload shapes (deep nesting, oversized strings, huge
 * arrays/objects) and prototype-polluting keys before the strict Zod schema
 * ever sees them. The guard runs *before* the inner schema so a malicious
 * `__proto__` key can never be assigned onto a parsed object.
 */
import { z } from "zod";
import { MCP_TOOLS } from "./mcp";
import type { McpTool } from "./mcp";
import type { DirectoryClient } from "./client";
import { inspectPayload } from "./security";

/** Builds a schema that guards untrusted input, then validates it strictly. */
function guarded(schema: z.ZodTypeAny): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      const problem = inspectPayload(value);
      if (problem !== null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe MCP arguments: ${problem}` });
      }
    })
    .pipe(schema);
}

/**
 * Every MCP tool with a hardened `inputSchema` and `handler`.
 * One entry per OpenAPI `(METHOD, path)` pair, exactly like {@link MCP_TOOLS}.
 */
export const HARDENED_MCP_TOOLS: readonly McpTool[] = MCP_TOOLS.map((tool) => {
  const inputSchema = guarded(tool.inputSchema);
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    inputSchema,
    handler: (args: unknown, client: DirectoryClient): Promise<unknown> =>
      tool.handler(inputSchema.parse(args), client),
  };
});

/** Convenience map of hardened tool name to tool definition. */
export const HARDENED_MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  HARDENED_MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes a hardened MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown, the payload is hostile, or the arguments
 * fail strict schema validation.
 */
export async function callHardenedMcpTool(
  name: string,
  args: unknown,
  client: DirectoryClient
): Promise<unknown> {
  const tool = HARDENED_MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
