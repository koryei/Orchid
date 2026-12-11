/**
 * Hardened request/credential layer for the ExaVault SDK and MCP server.
 *
 * The plain {@link ExaVaultClient} stays a thin, zero-dependency transport. This
 * module wraps it with the defences a hostile deployment needs:
 *
 * - SSRF / origin pinning for every outgoing URL
 * - traversal-proof path segments (raw, encoded and double-encoded)
 * - prototype-pollution and payload-budget screening for JSON bodies
 * - CRLF / NUL rejection for header and query values
 * - credential redaction in failures and single-flight token refresh
 */
import { ExaVaultClient, type ClientConfig, type FetchLike } from "./client.js";
import type { McpTool, McpToolContext } from "./mcp.js";
import {
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePayload,
  assertSafeQueryValue,
  redactSecrets,
} from "./security.js";

const DEFAULT_BASE_URL = "https://accountname.exavault.com/api/v2";
const DEFAULT_MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_DECODE_PASSES = 4;

/** Header names whose values are treated as credentials. */
export const SENSITIVE_HEADERS: readonly string[] = [
  "ev-api-key",
  "ev-access-token",
  "authorization",
  "cookie",
  "proxy-authorization",
];

export interface SecureClientOptions {
  /** Upper bound for serialized request bodies. */
  readonly maxBodyBytes?: number;
  /** Extra hosts that requests may target (defaults to the base URL host only). */
  readonly allowedHosts?: readonly string[];
}

function collectSecrets(config: ClientConfig): string[] {
  const secrets: string[] = [];
  if (config.apiKey) secrets.push(config.apiKey);
  if (config.accessToken) secrets.push(config.accessToken);
  for (const [name, value] of Object.entries(config.headers ?? {})) {
    if (SENSITIVE_HEADERS.includes(name.toLowerCase()) && value.length >= 4) secrets.push(value);
  }
  return secrets;
}

function toHeaders(input: RequestInit["headers"]): Headers {
  try {
    return new Headers(input);
  } catch {
    throw new Error("Unsafe request headers");
  }
}

function decodeRepeatedly(value: string): string {
  let current = value;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return current;
    }
    if (next === current) return current;
    current = next;
  }
  return current;
}

/** Rejects dot-segments, encoded separators and control characters in a path. */
export function assertSafePathname(pathname: string): void {
  const decoded = decodeRepeatedly(pathname);
  if (
    decoded.includes("\\") ||
    decoded.includes("\0") ||
    decoded.includes("\r") ||
    decoded.includes("\n") ||
    /(^|\/)\.\.?(\/|$)/.test(decoded) ||
    /(^|\/)\.\./.test(decoded)
  ) {
    throw new Error("Unsafe request path");
  }
}

/**
 * Wraps a fetch implementation with origin pinning, header/body screening and
 * credential redaction of error responses.
 */
export function createSecureFetch(
  baseUrl: string,
  inner: FetchLike,
  options: SecureClientOptions = {},
  secrets: readonly string[] = []
): FetchLike {
  const pinned = assertSafeBaseUrl(baseUrl);
  const allowedHosts = new Set(options.allowedHosts ?? [pinned.hostname]);
  allowedHosts.add(pinned.hostname);
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES;

  return async (input, init) => {
    let target: URL;
    try {
      target = new URL(input);
    } catch {
      throw new Error("Invalid request URL");
    }
    if (target.origin !== pinned.origin || !allowedHosts.has(target.hostname)) {
      throw new Error("Request escaped the configured origin");
    }
    assertSafePathname(target.pathname);
    for (const [key, value] of target.searchParams) {
      assertSafeQueryValue(key);
      assertSafeQueryValue(value);
    }

    const headers = toHeaders(init?.headers);
    for (const [name, value] of headers) {
      assertSafeHeader(name, value);
    }

    const body = init?.body;
    if (typeof body === "string") {
      if (body.length > maxBodyBytes) throw new Error("Request body exceeds the maximum size");
      const contentType = headers.get("content-type") ?? "";
      if (contentType.includes("json") && body.length > 0) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(body);
        } catch {
          throw new Error("Malformed JSON request body");
        }
        assertSafePayload(parsed);
      }
    }

    let response: Response;
    try {
      response = await inner(input, init);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Request failed";
      throw new Error(redactSecrets(message, secrets));
    }
    if (response.ok) return response;

    const text = await response.text();
    return new Response(redactSecrets(text, secrets), {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  };
}

/** Validates and pins a client configuration before it reaches the transport. */
export function hardenClientConfig(config: ClientConfig, options: SecureClientOptions = {}): ClientConfig {
  const baseUrl = assertSafeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL).toString();
  const headers: { [key: string]: string } = {};
  for (const [name, value] of Object.entries(config.headers ?? {})) {
    headers[name] = assertSafeHeader(name, value);
  }
  const secrets = collectSecrets(config);
  const inner = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
  return {
    ...config,
    baseUrl,
    headers,
    apiKey: config.apiKey === undefined ? undefined : assertSafeHeader("ev-api-key", config.apiKey),
    accessToken:
      config.accessToken === undefined ? undefined : assertSafeHeader("ev-access-token", config.accessToken),
    fetch: createSecureFetch(baseUrl, inner, options, secrets),
  };
}

/** An {@link ExaVaultClient} whose configuration and transport are hardened. */
export class SecureExaVaultClient extends ExaVaultClient {
  constructor(config: ClientConfig = {}, options: SecureClientOptions = {}) {
    super(hardenClientConfig(config, options));
  }
}

export function createSecureClient(config: ClientConfig = {}, options: SecureClientOptions = {}): ExaVaultClient {
  return new SecureExaVaultClient(config, options);
}

/** A refreshable credential source with single-flight (mutex) semantics. */
export interface TokenRefresher {
  getToken(): Promise<string>;
  invalidate(): void;
}

/**
 * Coalesces concurrent refreshes into one in-flight request so a burst of
 * parallel calls cannot stampede the token endpoint or race on the stored token.
 */
export function createSingleFlightToken(
  factory: () => Promise<string>,
  secrets: readonly string[] = []
): TokenRefresher {
  let inflight: Promise<string> | null = null;
  let cached: string | null = null;
  return {
    getToken(): Promise<string> {
      if (cached !== null) return Promise.resolve(cached);
      if (inflight === null) {
        inflight = factory().then(
          (token) => {
            cached = token;
            inflight = null;
            return token;
          },
          (error: unknown) => {
            inflight = null;
            const message = error instanceof Error ? error.message : "Token refresh failed";
            throw new Error(redactSecrets(message, secrets));
          }
        );
      }
      return inflight;
    },
    invalidate(): void {
      cached = null;
    },
  };
}

/** Wraps MCP tools so every input is screened before the Zod schema sees it. */
export function secureTools(tools: readonly McpTool[]): readonly McpTool[] {
  return tools.map((tool) => ({
    ...tool,
    handler: async (input: unknown, context: McpToolContext) => {
      assertSafePayload(input);
      return tool.handler(input, context);
    },
  }));
}

export function createSecureToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: createSecureClient(config) };
}
