/**
 * Hardened wrappers around the MCP tool surface.
 *
 * MCP tool input is the least trusted data in the system: it arrives as
 * arbitrary JSON from a model or a remote peer. {@link hardenTool} bounds its
 * shape before any schema runs and makes sure no value from the input can be
 * echoed back inside an error message.
 */
import { MCP_TOOLS, findTool, type McpTool } from "./mcp";
import type { JsonObject, Route53Client } from "./client";
import {
  assertSafeStructure,
  describeError,
  redactSecrets,
  type StructureLimits,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-route53-2013-04-01-openapi/security";

/** Smallest input string that is treated as a possible secret. */
const MIN_SECRET_LENGTH = 8;

/**
 * Collects every string value of an input payload so error messages can be
 * redacted against them.
 */
export function collectInputStrings(value: unknown): string[] {
  const out: string[] = [];
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (typeof node === "string") {
      if (node.length >= MIN_SECRET_LENGTH) {
        out.push(node);
      }
      continue;
    }
    if (Array.isArray(node)) {
      for (const item of node) {
        stack.push(item);
      }
      continue;
    }
    if (typeof node === "object" && node !== null) {
      for (const item of Object.values(node as Record<string, unknown>)) {
        stack.push(item);
      }
    }
  }
  return out.sort((a, b) => b.length - a.length);
}

/**
 * Returns a copy of `tool` whose handler rejects unsafe keys, over-deep or
 * over-wide payloads, and oversized strings before validation, and redacts
 * input values out of any error it throws.
 */
export function hardenTool(tool: McpTool, limits: StructureLimits = {}): McpTool {
  return {
    name: tool.name,
    description: tool.description,
    method: tool.method,
    path: tool.path,
    inputSchema: tool.inputSchema,
    handler: async (input: unknown, client?: Route53Client): Promise<unknown> => {
      assertSafeStructure(input, limits);
      try {
        return await tool.handler(input, client);
      } catch (error) {
        const secrets = collectInputStrings(input);
        throw new Error(redactSecrets(describeError(error), secrets));
      }
    },
  };
}

/** Every MCP tool, hardened against hostile payloads. */
export const SAFE_MCP_TOOLS: McpTool[] = MCP_TOOLS.map((tool) => hardenTool(tool));

/** Returns the hardened tool registered under `name`, if any. */
export function findSafeTool(name: string): McpTool | undefined {
  const tool = findTool(name);
  return tool === undefined ? undefined : hardenTool(tool);
}

/**
 * Invokes a hardened tool by name with raw input.
 *
 * @throws Error when the tool is unknown, the payload is hostile, or the tool
 * itself fails; messages never contain input values.
 */
export async function callToolSafely(
  name: string,
  input: JsonObject,
  client?: Route53Client
): Promise<unknown> {
  const tool = findSafeTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}
