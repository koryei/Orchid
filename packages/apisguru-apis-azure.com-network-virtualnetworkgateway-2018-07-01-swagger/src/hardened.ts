/**
 * Defence-in-depth wrappers around the SDK client and the MCP tool catalogue.
 *
 * The wrappers are additive: they never weaken the behaviour of the underlying
 * client, they only refuse hostile input before it reaches the network or a
 * schema parser.
 */
import { OrchidClient, type ClientOptions, type FetchLike } from "./client";
import { type McpTool, type McpToolResult } from "./mcp";
import {
  assertHeaderName,
  assertNoControlChars,
  assertNoTraversal,
  assertSameOrigin,
  checkBoundedInput,
  redact,
  sanitizeJson,
} from "./security";

/** ARM management endpoint used when no base URL is configured. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

function toUrl(input: string | URL | Request): URL {
  if (input instanceof URL) {
    return new URL(input.toString());
  }
  if (typeof input === "string") {
    return new URL(input);
  }
  return new URL(input.url);
}

/**
 * Refuses `.` / `..` (plain, percent-encoded or double-encoded) inside any
 * request path segment.
 */
export function assertSafePath(url: URL): URL {
  for (const segment of url.pathname.split("/")) {
    if (segment.length === 0) {
      continue;
    }
    assertNoTraversal(segment, "request path");
  }
  return url;
}

/** Rebuilds the header list, rejecting invalid names and CRLF values. */
export function hardenHeaders(headers: HeadersInit): Headers {
  const entries: [string, string][] = [];
  if (headers instanceof Headers) {
    headers.forEach((value, name) => entries.push([name, value]));
  } else if (Array.isArray(headers)) {
    for (const [name, value] of headers) {
      entries.push([name, value]);
    }
  } else {
    for (const [name, value] of Object.entries(headers)) {
      entries.push([name, value]);
    }
  }
  const target = new Headers();
  for (const [name, value] of entries) {
    target.set(assertHeaderName(name), assertNoControlChars(value, `header ${name}`));
  }
  return target;
}

/** Strips prototype-poisoning keys from a JSON request body. */
export function hardenBody(body: BodyInit | null | undefined): BodyInit | null | undefined {
  if (typeof body !== "string" || body.length === 0) {
    return body;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return body;
  }
  return JSON.stringify(sanitizeJson(parsed));
}

/**
 * Wraps a fetch implementation with the origin, traversal, header and body
 * guards, and scrubs a secret from any error message it produces.
 */
export function hardenFetch(
  inner: FetchLike,
  baseUrl: string = DEFAULT_BASE_URL,
  secret?: string
): FetchLike {
  return async (input, init) => {
    const url = assertSafePath(assertSameOrigin(baseUrl, toUrl(input)));
    const next: RequestInit = { ...init };
    if (init?.headers !== undefined) {
      next.headers = hardenHeaders(init.headers);
    }
    if (init?.body !== undefined) {
      next.body = hardenBody(init.body) as RequestInit["body"];
    }
    try {
      return await inner(url, next);
    } catch (error) {
      const message = error instanceof Error ? error.message : "request failed";
      if (secret !== undefined && secret.length >= 4 && message.includes(secret)) {
        throw new Error(redact(message, secret));
      }
      throw error;
    }
  };
}

/** SDK client that refuses traversal before a request leaves the process. */
export class HardenedClient extends OrchidClient {
  private readonly rawFetch: FetchLike;
  private readonly origin: string;

  constructor(options: ClientOptions = {}) {
    const inner: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    super({ ...options, fetch: inner });
    this.origin = options.baseUrl ?? DEFAULT_BASE_URL;
    this.rawFetch = hardenFetch(inner, this.origin, options.accessToken);
  }

  /** Same request pipeline as the SDK, with hostile paths refused up front. */
  protected override send(
    method: string,
    url: URL,
    headers: Headers,
    body: string | undefined,
    signal: AbortSignal
  ): Promise<Response> {
    assertSafePath(assertSameOrigin(this.origin, url));
    const init: RequestInit = { method, headers, signal };
    if (body !== undefined) {
      init.body = hardenBody(body);
    }
    return this.rawFetch(url, init);
  }
}

/** Concurrent-safe bearer token holder. */
export interface TokenSource {
  get(): Promise<string>;
  refresh(): Promise<string>;
  invalidate(): void;
  refreshCount(): number;
}

/**
 * Creates a token source that collapses concurrent refreshes into one provider
 * call, so a burst of 429s can never rotate the refresh token twice.
 *
 * Provider failures are reported without their message: a refresh error often
 * embeds the token itself.
 */
export function createTokenSource(provider: () => Promise<string>): TokenSource {
  let cached: string | null = null;
  let inflight: Promise<string> | null = null;
  let epoch = 0;
  let count = 0;

  const load = async (): Promise<string> => {
    const mine = (epoch += 1);
    count += 1;
    let token: string;
    try {
      token = await provider();
    } catch {
      throw new Error("Token refresh failed");
    }
    if (typeof token !== "string" || token.length === 0) {
      throw new Error("Token refresh returned an empty token");
    }
    if (mine !== epoch) {
      throw new Error("Stale token refresh discarded");
    }
    cached = token;
    return token;
  };

  const get = (): Promise<string> => {
    if (cached !== null) {
      return Promise.resolve(cached);
    }
    if (inflight === null) {
      inflight = load().finally(() => {
        inflight = null;
      });
    }
    return inflight;
  };

  return {
    get,
    refresh: () => {
      cached = null;
      return get();
    },
    invalidate: () => {
      cached = null;
      epoch += 1;
    },
    refreshCount: () => count,
  };
}

/** Wraps one MCP tool with the bounded-input guard. */
export function guardTool(tool: McpTool): McpTool {
  return {
    ...tool,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const reason = checkBoundedInput(input);
      if (reason !== null) {
        return { content: [{ type: "text", text: `Invalid input: ${reason}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Wraps a whole MCP tool catalogue with the bounded-input guard. */
export function guardTools(tools: readonly McpTool[]): readonly McpTool[] {
  return tools.map(guardTool);
}
