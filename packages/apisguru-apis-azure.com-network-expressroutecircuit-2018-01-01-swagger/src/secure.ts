/**
 * Hardened entry points for the ExpressRoute SDK and MCP server.
 *
 * `HardenedExpressRouteCircuitClient` applies the defensive checks from
 * {@link ./guards} on top of the zero-dependency transport: base-URL and
 * origin pinning, path-traversal rejection, header-injection rejection,
 * prototype-pollution and depth/size limits on JSON payloads, plus secret
 * redaction in every surfaced error.
 */
import {
  ApiError,
  ExpressRouteCircuitClient,
  type ClientOptions,
  type QueryValue,
  type RequestOptions,
} from "./client";
import {
  FORBIDDEN_KEYS,
  assertBaseUrl,
  assertHeaderName,
  assertHeaderValue,
  assertQueryValue,
  assertSafeInput,
  redactSecret,
} from "./guards";
import type { McpTool, McpToolResult } from "./mcp";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const TRAVERSAL = /(^|[\\/])\.\.([\\/]|$)/;
const ENCODED_TRAVERSAL = /%2e|%2f|%5c|%252e|%c0%ae|%e0%80%ae/i;
const MAX_PATH_LENGTH = 2048;

/** Abort error raised before any network attempt when the signal is already aborted. */
function abortError(method: string, path: string): Error {
  const error = new Error(`Request aborted before dispatch: ${method} ${path}`);
  error.name = "AbortError";
  return error;
}

/** SDK client with all red-team hardening enabled. */
export class HardenedExpressRouteCircuitClient extends ExpressRouteCircuitClient {
  private readonly token: string | undefined;

  constructor(options: ClientOptions = {}) {
    if (options.baseUrl !== undefined) {
      assertBaseUrl(options.baseUrl);
    }
    if (options.accessToken !== undefined) {
      assertHeaderValue(options.accessToken);
    }
    for (const [name, value] of Object.entries(options.headers ?? {})) {
      assertHeaderName(name);
      assertHeaderValue(value);
    }
    super(options);
    this.token = options.accessToken;
  }

  /** Build a URL only for a same-origin, traversal-free request path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    if (CONTROL_CHARS.test(path)) {
      throw new Error("Control character in request path");
    }
    if (path.length > MAX_PATH_LENGTH) {
      throw new Error("Request path too long");
    }
    if (path.startsWith("//")) {
      throw new Error("Protocol-relative path rejected");
    }
    if (TRAVERSAL.test(path) || ENCODED_TRAVERSAL.test(path)) {
      throw new Error("Path traversal sequence rejected");
    }
    for (const [key, value] of Object.entries(query)) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error("Prototype pollution key rejected");
      }
      assertQueryValue(key, "query name");
      if (value !== undefined && value !== null) {
        assertQueryValue(String(value), key);
      }
    }
    return super.buildUrl(path, query);
  }

  /** Validate the outgoing payload and never surface secrets in errors. */
  protected async send<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    if (body !== undefined) {
      assertSafeInput(body);
    }
    if (options.signal?.aborted === true) {
      throw abortError(method, path);
    }
    try {
      return await super.send<T>(method, path, query, body, options);
    } catch (error) {
      throw this.scrub(error);
    }
  }

  private scrub(error: unknown): Error {
    if (error instanceof ApiError) {
      return new ApiError(redactSecret(error.message, this.token), error.status, error.body);
    }
    if (error instanceof Error) {
      const scrubbed = new Error(redactSecret(error.message, this.token));
      scrubbed.name = error.name;
      return scrubbed;
    }
    return new Error("Request failed");
  }
}

/** Options for {@link TokenProvider}. */
export interface TokenProviderOptions {
  /** Performs the (expensive) token refresh. */
  refresh: () => Promise<string>;
}

/**
 * Single-flight token cache.
 *
 * Concurrent callers share exactly one in-flight refresh, so a burst of
 * parallel requests can never race two refreshes and invalidate each other's
 * token. Failures clear the in-flight slot so the next caller can retry, and
 * {@link TokenProvider.invalidate} abandons any refresh that is still in
 * flight so a late response can never resurrect a token that was just
 * discarded after a 401.
 */
export class TokenProvider {
  private readonly refreshFn: () => Promise<string>;
  private current: string | undefined;
  private inFlight: Promise<string> | null = null;
  private generation = 0;
  private refreshCount = 0;

  constructor(options: TokenProviderOptions) {
    this.refreshFn = options.refresh;
  }

  /** How many times the underlying refresh actually ran. */
  get refreshes(): number {
    return this.refreshCount;
  }

  /** The cached token, if any (never triggers a refresh). */
  get cached(): string | undefined {
    return this.current;
  }

  /** Return a cached token, or join/start the single in-flight refresh. */
  async getToken(): Promise<string> {
    if (this.current !== undefined) {
      return this.current;
    }
    const pending = this.inFlight;
    if (pending !== null) {
      return pending;
    }
    const started = this.startRefresh();
    this.inFlight = started;
    return started;
  }

  /** Drop the cached token and abandon any refresh that is in flight. */
  invalidate(): void {
    this.current = undefined;
    this.inFlight = null;
    this.generation += 1;
  }

  private startRefresh(): Promise<string> {
    const generation = this.generation;
    this.refreshCount += 1;
    const pending: Promise<string> = this.refreshFn().then(
      (token) => {
        if (generation === this.generation) {
          this.current = token;
          if (this.inFlight === pending) {
            this.inFlight = null;
          }
        }
        return token;
      },
      (error: unknown) => {
        if (generation === this.generation && this.inFlight === pending) {
          this.inFlight = null;
        }
        throw error;
      }
    );
    return pending;
  }
}

/** Wrap an MCP tool so hostile payloads are rejected before Zod/transport. */
export function hardenMcpTool(tool: McpTool): McpTool {
  const guardedHandler = async (input: unknown): Promise<McpToolResult> => {
    try {
      assertSafeInput(input);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid input";
      return { content: [{ type: "text", text: message }], isError: true };
    }
    return tool.handler(input);
  };
  return { ...tool, handler: guardedHandler };
}

/** Harden an entire MCP tool catalogue. */
export function hardenMcpTools(tools: readonly McpTool[]): readonly McpTool[] {
  return tools.map((tool) => hardenMcpTool(tool));
}

/** Convenience factory for the hardened client. */
export function createSecureClient(options: ClientOptions = {}): HardenedExpressRouteCircuitClient {
  return new HardenedExpressRouteCircuitClient(options);
}
