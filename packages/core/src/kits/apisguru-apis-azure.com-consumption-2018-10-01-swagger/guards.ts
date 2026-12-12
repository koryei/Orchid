/**
 * Hostile-input guards shared by the hardened SDK client and the MCP server.
 *
 * Each helper either returns a safe value or throws, so callers never re-check
 * the result. The bounds themselves live in ./security.
 */
import { ApiError } from "./transport";
import type { Query } from "./transport";
import type { McpTool, McpToolResult } from "./mcp-tools";
import {
  MAX_BODY_DEPTH,
  MAX_BODY_NODES,
  MAX_TEXT_LENGTH,
  assertSafePathParam,
  findForbiddenKey,
  hasControlChars,
  isForbiddenKey,
  measureJson,
  redactSecrets,
} from "./security";

/** Collect every string leaf and key of a JSON value without recursion. */
function collectStrings(value: unknown): string[] {
  const out: string[] = [];
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (typeof current === "string") {
      out.push(current);
    } else if (Array.isArray(current)) {
      for (const item of current) {
        stack.push(item);
      }
    } else if (current !== null && typeof current === "object") {
      for (const [key, child] of Object.entries(current)) {
        out.push(key);
        stack.push(child);
      }
    }
  }
  return out;
}

/** Reason an MCP tool input was rejected, or `null` when it is acceptable. */
export function inspectToolInput(input: unknown): string | null {
  const shape = measureJson(input, MAX_BODY_NODES);
  if (shape.nodes > MAX_BODY_NODES) {
    return `input exceeds ${MAX_BODY_NODES} nodes`;
  }
  if (shape.depth > MAX_BODY_DEPTH) {
    return `input exceeds nesting depth ${MAX_BODY_DEPTH}`;
  }
  const forbidden = findForbiddenKey(input);
  if (forbidden !== null) {
    return `forbidden key: ${forbidden}`;
  }
  for (const text of collectStrings(input)) {
    if (text.length > MAX_TEXT_LENGTH) {
      return `string exceeds ${MAX_TEXT_LENGTH} characters`;
    }
    if (hasControlChars(text)) {
      return "control character in input";
    }
  }
  return null;
}

/** Validate path parameters, keeping the raw value for single encoding. */
export function sanitizePathParams(
  params: Record<string, string> | undefined
): Record<string, string> | undefined {
  if (params === undefined) {
    return undefined;
  }
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(params)) {
    assertSafePathParam(name, value);
    out[name] = value;
  }
  return out;
}

/** Reject control characters, polluting keys and oversized query values. */
export function sanitizeQuery(query: Query | undefined): Query | undefined {
  if (query === undefined) {
    return undefined;
  }
  const out: Query = {};
  for (const [key, value] of Object.entries(query)) {
    if (isForbiddenKey(key)) {
      throw new Error(`Forbidden query parameter: ${key}`);
    }
    if (hasControlChars(key)) {
      throw new Error("Invalid control character in query parameter name");
    }
    if (value === undefined || value === null) {
      out[key] = value;
      continue;
    }
    const text = String(value);
    if (hasControlChars(text)) {
      throw new Error(`Invalid control character in query parameter: ${key}`);
    }
    if (text.length > MAX_TEXT_LENGTH) {
      throw new Error(`Query parameter too long: ${key}`);
    }
    out[key] = value;
  }
  return out;
}

/** Strip credentials from an error before it reaches a caller or a log. */
export function redactError(error: unknown): Error {
  if (error instanceof ApiError) {
    return new ApiError(redactSecrets(error.message), error.status, error.body);
  }
  if (error instanceof Error) {
    return new Error(redactSecrets(error.message));
  }
  return new Error(redactSecrets(String(error)));
}

/** Redact credentials from every text block of an MCP tool result. */
export function redactResult(result: McpToolResult): McpToolResult {
  return {
    ...result,
    content: result.content.map((block) => ({ ...block, text: redactSecrets(block.text) })),
  };
}

/** Wrap one MCP tool with the hostile-input guard. */
export function guardTool(tool: McpTool): McpTool {
  return {
    ...tool,
    inputSchema: tool.inputSchema.refine((value) => inspectToolInput(value) === null, {
      message: "Input rejected by hostile-input guard",
    }),
    handler: async (input) => {
      const reason = inspectToolInput(input);
      if (reason !== null) {
        return { content: [{ type: "text", text: `Invalid input: ${reason}` }], isError: true };
      }
      return redactResult(await tool.handler(input));
    },
  };
}
