/**
 * Hardened entry points for the semantic MCP surface.
 *
 * The tool definitions in `./mcp` describe the wire contract; this module adds
 * the hostile-input defences: bounded argument depth and size, prototype-safe
 * keys, resource names that can never traverse a path, and secret-free errors.
 */
import { z } from "zod";
import type { CloudIdentityClient } from "./client";
import { MCP_TOOLS, type McpTool } from "./mcp";
import { MCP_ARGUMENT_BOUNDS, assertBoundedPlainData, encodeResourcePath } from "./security";

/** Maximum accepted length of an MCP resource-name argument. */
export const MAX_RESOURCE_NAME_LENGTH = 1024;

/** True when a value is safe to interpolate as a resource-name path parameter. */
export function isSafeResourceName(value: string): boolean {
  try {
    encodeResourcePath(value);
    return true;
  } catch {
    return false;
  }
}

/**
 * Google resource name that cannot escape the configured API origin:
 * no dot segments, encoded separators, backslashes or control characters.
 */
export const safeResourceName = z
  .string()
  .min(1)
  .max(MAX_RESOURCE_NAME_LENGTH)
  .refine(isSafeResourceName, {
    message: "Resource name must not contain dot segments, encoded separators or control characters",
  })
  .describe("Google resource name, for example groups/{group} or devices/{device}/deviceUsers/{user}");

/** Extracts the `{placeholder}` names of a path template. */
export function pathParamNames(pathTemplate: string): string[] {
  const names: string[] = [];
  for (const match of pathTemplate.matchAll(/\{([^}]+)\}/g)) {
    if (match[1] !== undefined) {
      names.push(match[1]);
    }
  }
  return names;
}

/**
 * Wraps a tool schema so untrusted arguments are bounded before validation:
 * deep nesting, oversized structures and prototype-polluting keys are refused.
 * When `pathParams` is given, those arguments must also be traversal-safe.
 */
export function hardenInputSchema(schema: z.ZodTypeAny, pathParams: readonly string[] = []): z.ZodTypeAny {
  return schema.superRefine((value: unknown, ctx: z.RefinementCtx) => {
    try {
      assertBoundedPlainData(value, MCP_ARGUMENT_BOUNDS);
    } catch (err) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: err instanceof Error ? err.message : "MCP arguments are not acceptable",
      });
      return;
    }
    if (value === null || typeof value !== "object" || pathParams.length === 0) {
      return;
    }
    const record = value as Record<string, unknown>;
    for (const name of pathParams) {
      const raw = record[name];
      if (typeof raw !== "string") {
        continue;
      }
      if (!isSafeResourceName(raw)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: [name],
          message: `Path parameter "${name}" must not contain dot segments, encoded separators or control characters`,
        });
      }
    }
  });
}

/** A tool whose input schema is hardened against hostile arguments. */
export interface HardenedMcpTool extends McpTool {
  readonly pathParams: readonly string[];
}

/** Every MCP tool with its input schema bounded against denial-of-service input. */
export const MCP_TOOLS_HARDENED: readonly HardenedMcpTool[] = MCP_TOOLS.map((tool) => {
  const pathParams = pathParamNames(tool.path);
  return { ...tool, pathParams, inputSchema: hardenInputSchema(tool.inputSchema, pathParams) };
});

/** Hardened tools indexed by name. */
export const MCP_TOOLS_HARDENED_BY_NAME: ReadonlyMap<string, HardenedMcpTool> = new Map(
  MCP_TOOLS_HARDENED.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 *
 * Arguments are bounded and traversal-checked first, then validated by the
 * hardened Zod schema, and any validation failure surfaces as an error that
 * only carries schema messages - never the argument values, which may hold
 * credentials.
 */
export async function callMcpToolHardened(name: string, args: unknown, client: CloudIdentityClient): Promise<unknown> {
  const tool = MCP_TOOLS_HARDENED_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  const parsed = tool.inputSchema.safeParse(args);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`Invalid arguments for MCP tool "${name}": ${issues}`);
  }
  return tool.handler(parsed.data, client);
}
