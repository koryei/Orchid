/**
 * MCP tool result envelopes.
 *
 * Every tool handler answers with a `McpToolResult`: either JSON text for a
 * successful call or a redacted, classified error. Error text is scrubbed of
 * bearer tokens, shared-access keys and signed URLs before it leaves the
 * process, so a failing upstream call can never leak credentials into an MCP
 * transcript or a log.
 */
import { ApiError, redactSecrets } from "./hardening";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** Wraps a successful SDK payload as a JSON text result. */
export function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: JSON.stringify({ status: "ok" }) }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

/** Wraps a failure as a redacted, status-prefixed error result. */
export function errorResult(error: unknown): McpToolResult {
  const message = redactSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}
