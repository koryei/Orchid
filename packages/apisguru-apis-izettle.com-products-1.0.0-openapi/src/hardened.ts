/**
 * Hardened entry points layered on top of the generated SDK and MCP server.
 *
 * The generated code stays small and dependency-free; the hostile-input
 * defences (origin pinning, prototype-pollution rejection, payload bounds,
 * credential redaction and a single-flight token refresh) live here so they
 * can be audited and tested on their own.
 */

import { ProductLibraryClient, type ClientOptions, type PathValue, type QueryParams } from "./client";
import type { McpServer, McpToolResult } from "./mcp";
import {
  assertSafeInput,
  parseBaseUrl,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

const TOOL_NAME = /^[a-z0-9_]{1,64}$/;

/**
 * SDK client that re-validates its API root on every URL build.
 *
 * Blocks the origin-override trick `https://api.example.com@evil.test`,
 * embedded credentials, control characters and non-HTTP(S) schemes before
 * the request is ever sent.
 */
export class HardenedProductLibraryClient extends ProductLibraryClient {
  override buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: QueryParams
  ): URL {
    const base = parseBaseUrl(this.baseUrl);
    const url = super.buildUrl(path, pathParams, query);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }
}

/** Convenience factory mirroring `new HardenedProductLibraryClient(options)`. */
export function createHardenedClient(options: ClientOptions = {}): HardenedProductLibraryClient {
  return new HardenedProductLibraryClient(options);
}

/** Validate a caller-supplied header pair before it reaches `Headers`. */
export function safeHeader(name: string, value: string): [string, string] {
  return [sanitizeHeaderName(name), sanitizeHeaderValue(value)];
}

function toolError(message: string): McpToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

/**
 * Call an MCP tool with the untrusted input vetted first.
 *
 * Rejects oversized, deeply nested or prototype-polluting payloads before any
 * Zod schema or regular expression sees them, and redacts credentials from
 * whatever the tool reports back.
 */
export async function callToolSafely(
  server: McpServer,
  name: string,
  input: unknown
): Promise<McpToolResult> {
  if (!TOOL_NAME.test(name)) {
    return toolError("Invalid tool name");
  }
  try {
    assertSafeInput(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid input";
    return toolError(redactSecrets(message, []));
  }
  const result = await server.callTool(name, input);
  return {
    content: result.content.map((block) => ({ type: "text" as const, text: redactSecrets(block.text, []) })),
    isError: result.isError,
  };
}

/** Options of {@link TokenRefreshCoordinator}. */
export interface TokenRefreshOptions {
  /** Clock, injectable for tests (default `Date.now`). */
  now?: () => number;
  /** Lifetime of a refreshed token in milliseconds (default 60000). */
  ttlMs?: number;
}

/**
 * Single-flight OAuth token refresh.
 *
 * Concurrent callers that observe an expired token share one in-flight
 * refresh instead of stampeding the identity provider, and a rejected
 * refresh is never cached.
 */
export class TokenRefreshCoordinator {
  private readonly refreshFn: () => Promise<string>;
  private readonly now: () => number;
  private readonly ttlMs: number;
  private token: string | undefined;
  private expiresAt = 0;
  private inflight: Promise<string> | undefined;
  /** Number of refreshes actually executed (one per race, not per caller). */
  refreshCount = 0;

  constructor(refreshFn: () => Promise<string>, options: TokenRefreshOptions = {}) {
    this.refreshFn = refreshFn;
    this.now = options.now ?? Date.now;
    this.ttlMs = options.ttlMs ?? 60_000;
  }

  /** Current token, refreshing at most once across concurrent callers. */
  async getToken(): Promise<string> {
    if (this.token !== undefined && this.now() < this.expiresAt) {
      return this.token;
    }
    if (this.inflight !== undefined) {
      return this.inflight;
    }
    const pending: Promise<string> = this.refreshFn()
      .then((token) => {
        if (token.length === 0) {
          throw new Error("Empty access token");
        }
        this.token = token;
        this.expiresAt = this.now() + this.ttlMs;
        this.refreshCount += 1;
        return token;
      })
      .finally(() => {
        this.inflight = undefined;
      });
    this.inflight = pending;
    return pending;
  }

  /** Drop the cached token, e.g. after a 401. */
  invalidate(): void {
    this.token = undefined;
    this.expiresAt = 0;
  }
}
