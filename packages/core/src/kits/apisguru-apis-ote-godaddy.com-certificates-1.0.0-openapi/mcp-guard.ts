/**
 * Input hardening and result envelopes for the GoDaddy Certificates MCP server.
 *
 * Every tool call passes through the same three stages before it reaches the
 * SDK: a size ceiling, a structural walk that rejects prototype-polluting keys
 * and pathological nesting, and a strict Zod parse. Anything that fails is
 * turned into a redacted error result instead of an exception.
 */
import { ApiError } from "./transport";
import type { McpToolResult } from "./mcp-types";

/** Hard ceilings that keep hostile MCP inputs from exhausting memory or CPU. */
export const MAX_INPUT_BYTES = 1_048_576;
export const MAX_INPUT_DEPTH = 12;
const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

/** Walk an untrusted input tree, rejecting pollution keys and pathological nesting. */
export function inspectInput(value: unknown, depth = 0): void {
  if (depth > MAX_INPUT_DEPTH) {
    throw new Error("Input exceeds the maximum nesting depth of 12");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      inspectInput(item, depth + 1);
    }
    return;
  }
  if (typeof value === "object" && value !== null) {
    for (const key of Object.keys(value)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new Error(`Prototype pollution blocked: ${key}`);
      }
      inspectInput((value as Record<string, unknown>)[key], depth + 1);
    }
  }
}

/** Reject oversized payloads before any schema work happens. */
export function assertInputSize(input: unknown): void {
  let text: string;
  try {
    text = JSON.stringify(input ?? null) ?? "";
  } catch {
    throw new Error("Input is not serializable");
  }
  if (text.length > MAX_INPUT_BYTES) {
    throw new Error("Input exceeds the 1 MiB limit");
  }
}

/** Remove credentials from anything that may reach a caller or a log. */
export function redactText(text: string): string {
  return text
    .replace(/sso-key\s+\S+/gi, "sso-key [REDACTED]")
    .replace(/\b(bearer|basic)\s+\S+/gi, "$1 [REDACTED]");
}

/** Wrap a JSON payload as a redacted text result. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactText(text ?? "null") }] };
}

/** Wrap a thrown value as a redacted error result, keeping the HTTP status. */
export function errorResult(error: unknown): McpToolResult {
  const message = redactText(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}
