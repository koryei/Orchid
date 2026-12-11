/**
 * Empty-body (HTTP 204) and token-provider glue kept out of the request hot path.
 */

/** A source of OAuth access tokens the client can refresh on demand. */
export interface AccessTokenProvider {
  /** Resolve a currently valid access token. */
  getToken(): Promise<string>;
  /** Drop any cached token after a 401 so the next call refreshes. */
  invalidate?(): void;
}

/** Render an SDK/MCP payload as text, tolerating empty (204) responses. */
export function payloadText(data: unknown): string {
  if (data === undefined) {
    return "";
  }
  if (typeof data === "string") {
    return data;
  }
  const encoded = JSON.stringify(data);
  return encoded === undefined ? "" : encoded;
}
