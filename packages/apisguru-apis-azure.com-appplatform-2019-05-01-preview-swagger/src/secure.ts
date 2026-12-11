/**
 * Hardened entry points for untrusted callers.
 *
 * `HardenedClient` keeps every SDK endpoint of {@link OrchidClient} but adds
 * SSRF, traversal, prototype-pollution and header-injection guards before a
 * request is built, plus a single-flight OAuth token refresh.
 * `safeCallTool` wraps an MCP server with payload limits and token redaction.
 */
import { OrchidClient, type ClientOptions, type PathValue, type QueryValue } from "./client";
import { type McpServer, type McpToolResult } from "./mcp";
import {
  MAX_CHARS,
  MAX_DEPTH,
  assertSafeBaseUrl,
  assertSafeInput,
  cleanPathValue,
  cleanQueryKey,
  cleanQueryValue,
  redact,
} from "./safety";

/** Options accepted by {@link HardenedClient}. */
export type HardenedClientOptions = ClientOptions & { subscriptionId?: string };

/** Token refresh callback. */
export type TokenRefresh = () => string | Promise<string>;

/**
 * Coalesce concurrent refreshes into one call and cache the result briefly.
 * Prevents a refresh stampede (and token churn) when many requests start at
 * once, and redacts secrets from refresh failures.
 */
export function singleFlightToken(source: string, ttlMs?: number): string;
export function singleFlightToken(source: TokenRefresh, ttlMs?: number): () => Promise<string>;
export function singleFlightToken(
  source: TokenRefresh | string,
  ttlMs = 30_000
): (() => Promise<string>) | string {
  if (typeof source === "string") {
    return source;
  }
  let cached: { readonly value: string; readonly expiresAt: number } | undefined;
  let inFlight: Promise<string> | undefined;
  return async (): Promise<string> => {
    if (cached !== undefined && cached.expiresAt > Date.now()) {
      return cached.value;
    }
    if (inFlight !== undefined) {
      return inFlight;
    }
    const pending = (async (): Promise<string> => {
      try {
        const value = await source();
        cached = { value, expiresAt: Date.now() + ttlMs };
        return value;
      } catch (error) {
        const message = error instanceof Error ? error.message : "Token refresh failed";
        throw new Error(redact(message));
      } finally {
        inFlight = undefined;
      }
    })();
    inFlight = pending;
    return pending;
  };
}

function hardenedTokenSource(accessToken: ClientOptions["accessToken"]): ClientOptions["accessToken"] {
  if (typeof accessToken === "function") {
    return singleFlightToken(accessToken);
  }
  return accessToken ?? "";
}

/**
 * SDK client that refuses hostile input before it reaches the network.
 *
 * @example
 * const client = new HardenedClient({ accessToken, subscriptionId });
 */
export class HardenedClient extends OrchidClient {
  constructor(options: HardenedClientOptions = {}) {
    if (options.baseUrl !== undefined) {
      assertSafeBaseUrl(options.baseUrl);
    }
    super({ ...options, accessToken: hardenedTokenSource(options.accessToken) });
  }

  /** Build a URL after validating every path and query component. */
  override buildUrl(
    template: string,
    params: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    assertSafeBaseUrl(this.baseUrl);
    const safeParams: Record<string, PathValue> = {};
    for (const [key, value] of Object.entries(params)) {
      if (value === undefined) {
        continue;
      }
      cleanPathValue(value);
      safeParams[key] = value;
    }
    const safeQuery: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(query)) {
      cleanQueryKey(key);
      if (value === undefined || value === null) {
        safeQuery[key] = value;
      } else if (Array.isArray(value)) {
        const items = value as readonly string[];
        safeQuery[key] = items.map((item) => cleanQueryValue(item));
      } else {
        safeQuery[key] = cleanQueryValue(String(value));
      }
    }
    return super.buildUrl(template, safeParams, safeQuery);
  }
}

/** Validate and serialise a request body, refusing polluted or oversized payloads. */
export function safeJsonBody(
  body: unknown,
  maxDepth: number = MAX_DEPTH,
  maxChars: number = MAX_CHARS
): string | undefined {
  if (body === undefined) {
    return undefined;
  }
  assertSafeInput(body, maxDepth, maxChars);
  return JSON.stringify(body);
}

/** Call an MCP tool after rejecting oversized/polluted input and redacting secrets. */
export async function safeCallTool(
  server: McpServer,
  name: string,
  input: unknown,
  maxDepth: number = MAX_DEPTH,
  maxChars: number = MAX_CHARS
): Promise<McpToolResult> {
  try {
    assertSafeInput(input, maxDepth, maxChars);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid input";
    return { content: [{ type: "text", text: redact(message) }], isError: true };
  }
  const result = await server.callTool(name, input);
  return {
    ...result,
    content: result.content.map((block) => ({ type: "text" as const, text: redact(block.text) })),
  };
}
