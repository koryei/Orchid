/**
 * Hardened wrappers around the SDK client and the MCP server.
 *
 * Every entry point validates untrusted input *before* it reaches the
 * network: base URLs cannot be overridden, path parameters cannot traverse,
 * JSON payloads cannot pollute prototypes or exhaust the stack, headers
 * cannot be split, and secrets are redacted from surfaced errors.
 */

import { OrchidClient, type ClientOptions, type QueryValue } from "./client";
import { createMcpServer, type McpServer, type McpToolResult } from "./mcp";
import {
  assertPayloadSize,
  assertSafeBaseUrl,
  assertSafeJson,
  assertSafeKey,
  redactSecrets,
  safePathSegment,
  sanitizeHeaderName,
  sanitizeHeaderValue,
} from "./security";

const DEFAULT_BASE_URL = "https://api.presalytics.io/story";

/** Control characters are never valid inside a query value. */
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

/**
 * SDK client that rejects host overrides, path traversal, unsafe query keys,
 * control characters and header injection before building a request.
 */
export class HardenedOrchidClient extends OrchidClient {
  constructor(options: ClientOptions = {}) {
    const baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    assertSafeBaseUrl(baseUrl);
    const headers: Record<string, string> = {};
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      headers[sanitizeHeaderName(name)] = sanitizeHeaderValue(value);
    }
    if (options.token !== undefined) {
      sanitizeHeaderValue(options.token);
    }
    super({ ...options, baseUrl, headers });
  }

  /** Build a URL, refusing traversal markers and unsafe query keys first. */
  override buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    if (/\.\.|%2e|%2f|%5c|[\r\n\u0000]/i.test(path)) {
      throw new Error("Invalid endpoint path");
    }
    for (const value of Object.values(pathParams)) {
      safePathSegment(value);
    }
    for (const [key, value] of Object.entries(query)) {
      assertSafeKey(key);
      if (typeof value === "string" && CONTROL_CHARACTERS.test(value)) {
        throw new Error("Invalid query value");
      }
    }
    return super.buildUrl(path, pathParams, query);
  }
}

/**
 * Validate then serialize a JSON request body: no prototype-polluting keys,
 * bounded nesting depth and a bounded payload size.
 */
export function safeJsonBody(value: unknown): string {
  assertSafeJson(value);
  const serialized = JSON.stringify(value);
  assertPayloadSize(serialized);
  return serialized;
}

function assertMcpInput(input: unknown): void {
  assertSafeJson(input);
  assertPayloadSize(JSON.stringify(input ?? null));
}

function failure(message: string): McpToolResult {
  return { content: [{ type: "text", text: message }], isError: true };
}

/**
 * MCP server that bounds and sanitises tool input before the Zod schema sees
 * it, so oversized or deeply nested payloads cannot exhaust the process.
 */
export function createHardenedMcpServer(client: OrchidClient): McpServer {
  const server = createMcpServer(client);
  return {
    name: server.name,
    version: server.version,
    tools: server.tools,
    listTools: () => server.listTools(),
    callTool: async (name, input) => {
      try {
        assertMcpInput(input);
      } catch (error) {
        return failure(error instanceof Error ? error.message : "Invalid tool input");
      }
      return server.callTool(name, input);
    },
  };
}

/**
 * Single-flight OAuth token refresher.
 *
 * Concurrent callers share one in-flight refresh instead of racing several
 * refreshes (which can burn a rotating refresh token). Errors are redacted and
 * the slot is released so a later caller can retry.
 */
export class TokenRefreshGuard {
  private readonly refreshFn: () => Promise<string>;
  private readonly secret: string | undefined;
  private inflight: Promise<string> | null = null;

  constructor(refreshFn: () => Promise<string>, secret?: string) {
    this.refreshFn = refreshFn;
    this.secret = secret;
  }

  /** True while a refresh is in flight. */
  get pending(): boolean {
    return this.inflight !== null;
  }

  /** Resolve a token, coalescing concurrent callers onto one refresh. */
  getToken(): Promise<string> {
    if (this.inflight === null) {
      this.inflight = this.refreshFn()
        .then((token) => {
          sanitizeHeaderValue(token);
          return token;
        })
        .catch((error: unknown) => {
          const message = error instanceof Error ? error.message : "token refresh failed";
          throw new Error(redactSecrets(message, [this.secret]));
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    return this.inflight;
  }
}
