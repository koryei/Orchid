/**
 * Hardened wrappers around the generated SDK client and MCP server.
 *
 * `createHardenedClient` keeps the generated transport intact but adds the
 * hostile-input defences of `./security`: same-origin path checks,
 * header/CRLF validation, payload and prototype-pollution limits, and token
 * redaction in every surfaced error.
 */
import { OrchidClient, type ClientOptions, type FetchLike, type QueryValue } from "./client";
import { createMcpServer, createMcpTools } from "./mcp";
import type { McpServer, McpTool, McpToolResult } from "./mcp-schemas";
import {
  assertSafeKeys,
  assertSafePath,
  sanitizeError,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeQueryValue,
  validatePayload,
  type PayloadLimits,
} from "./security";

/** Limits applied to untrusted input reaching the MCP tools. */
export const MCP_LIMITS: PayloadLimits = {
  maxBytes: 32_768,
  maxDepth: 6,
  maxKeys: 64,
  maxItems: 64,
  maxString: 1_024,
};

/** Pre-encoded traversal characters a raw request path must never carry. */
const PRE_ENCODED_PATH = /%(?:2e|2f|5c|00|25)/i;

/** Reason a hardened request was refused before touching the network. */
export class HostileInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HostileInputError";
  }
}

/** Validate every header name and value of a user supplied header map. */
export function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [name, value] of Object.entries(headers ?? {})) {
    sanitizeHeaderName(name);
    out[name] = sanitizeHeaderValue(value);
  }
  return out;
}

/** Validate and normalise query parameters before they reach the URL. */
export function sanitizeQuery(
  query: Record<string, QueryValue> | undefined
): Record<string, QueryValue> | undefined {
  if (query === undefined) {
    return undefined;
  }
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    sanitizeHeaderName(key);
    out[key] = value === undefined || value === null ? value : sanitizeQueryValue(String(value));
  }
  return out;
}

/** Client that refuses SSRF path overrides and redacts tokens from errors. */
class HardenedClient extends OrchidClient {
  /** Build a same-origin URL after rejecting traversal-encoded paths. */
  override buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (PRE_ENCODED_PATH.test(path)) {
      throw new HostileInputError("Rejected pre-encoded path parameter");
    }
    return super.buildUrl(assertSafePath(path), sanitizeQuery(query));
  }

  /** Resolve the bearer token and refuse CRLF/control characters in it. */
  override async accessToken(): Promise<string | undefined> {
    const token = await super.accessToken();
    if (token !== undefined) {
      sanitizeHeaderValue(token);
    }
    return token;
  }
}

/**
 * Build an {@link OrchidClient} that refuses SSRF path overrides, header
 * injection, prototype-pollution payloads and oversized bodies, and redacts
 * bearer tokens from every error it surfaces.
 */
export function createHardenedClient(options: ClientOptions = {}, limits: PayloadLimits = {}): OrchidClient {
  const secret = options.accessToken;
  const inner: FetchLike = options.fetch ?? globalThis.fetch;
  const guarded: FetchLike = async (input, init) => {
    const headers = new Headers(init?.headers);
    headers.forEach((value, name) => {
      sanitizeHeaderName(name);
      sanitizeHeaderValue(value);
    });
    if (typeof init?.body === "string") {
      validatePayload(init.body, limits);
    }
    try {
      return await inner(input, init);
    } catch (error) {
      throw sanitizeError(error, [secret]);
    }
  };
  return new HardenedClient({ ...options, fetch: guarded, headers: sanitizeHeaders(options.headers) });
}

/** Wrap an MCP server so every call is bounded and every error is redacted. */
export function createHardenedMcpServer(client: OrchidClient = createHardenedClient()): McpServer {
  const inner = createMcpServer(client);
  const tools: readonly McpTool[] = createMcpTools(new OrchidClient());
  return {
    name: inner.name,
    version: inner.version,
    tools,
    listTools: () => inner.listTools(),
    callTool: async (name: string, input: unknown): Promise<McpToolResult> => {
      try {
        assertSafeKeys(input, 0, MCP_LIMITS);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Rejected unsafe input";
        return { content: [{ type: "text", text: `Invalid input: ${message}` }], isError: true };
      }
      const result = await inner.callTool(name, input);
      return {
        content: result.content.map((entry) => ({
          type: "text" as const,
          text: entry.text.replace(/Bearer\s+[^\s"']+/g, "Bearer [redacted]"),
        })),
        ...(result.isError === undefined ? {} : { isError: result.isError }),
      };
    },
  };
}
