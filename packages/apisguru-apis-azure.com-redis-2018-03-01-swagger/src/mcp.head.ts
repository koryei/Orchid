/**
 * MCP protocol envelope helpers: encode tool output and, above all, make sure
 * error text can never echo a bearer token or other credential.
 */
import { ApiError } from "./client";
import { redact } from "./security";
import type { McpToolResult } from "./mcp.types";

/** Matches any `Bearer <credential>` fragment, whatever the credential is. */
const BEARER = /Bearer\s+[^\s"',;]+/gi;

/** Strip bearer credentials and a known secret from a message. */
export function safeMessage(raw: string, secret?: string): string {
  return redact(raw, secret).replace(BEARER, "Bearer [REDACTED]");
}

/** Text result carrying a JSON encoded payload. */
export function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Error result that never echoes the bearer token or any other secret. */
export function errorResult(error: unknown, secret?: string): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = safeMessage(raw, secret);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}
