/**
 * Hostile-input guard for the MCP surface.
 *
 * The tool schemas in `mcp.ts` validate shapes; this module adds the
 * structural limits that keep a hostile payload from reaching Zod at all
 * (nesting depth, node count, string length, prototype-polluting keys) and
 * exposes a guarded dispatcher.
 */
import { z } from "zod";
import { MCP_TOOLS, callTool, type McpTool } from "./mcp";
import { guardToolInput } from "./security";
import type { EksClient, JsonObject } from "./client";

/** Returns the tool registered under `name`. */
function requireTool(tool: McpTool | undefined): McpTool {
  if (tool === undefined) {
    throw new Error("Unknown MCP tool");
  }
  return tool;
}

/** Looks a tool up and throws when it does not exist. */
export function requireToolNamed(name: string): McpTool {
  return requireTool(MCP_TOOLS.find((tool) => tool.name === name));
}

/**
 * Wraps a tool's Zod schema with a structural pre-check, so `safeParse`
 * reports a failure instead of recursing into a hostile payload.
 */
export function hardenedSchema(tool: McpTool): z.ZodTypeAny {
  const structural = z.unknown().superRefine((value, ctx) => {
    try {
      guardToolInput(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "Invalid MCP tool input",
      });
    }
  });
  return structural.pipe(tool.inputSchema);
}

/** The hardened schema registered under `name`. */
export function hardenedSchemaFor(name: string): z.ZodTypeAny {
  return hardenedSchema(requireToolNamed(name));
}

/**
 * Dispatches a tool call after rejecting hostile payload structure.
 *
 * @throws Error when the input is too deep, too large or pollutes a prototype.
 */
export async function callToolGuarded(
  name: string,
  input: JsonObject,
  client?: EksClient
): Promise<unknown> {
  guardToolInput(input);
  return callTool(name, input, client);
}
