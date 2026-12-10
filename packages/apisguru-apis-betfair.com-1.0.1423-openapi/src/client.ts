/**
 * Zero-dependency TypeScript SDK for the Betfair Exchange Streaming API.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`,
 * `TextDecoder` and `ReadableStream`. No runtime npm dependencies.
 *
 * The API is a CRLF-delimited JSON socket protocol described as a single
 * OpenAPI operation (`POST /request`); this SDK exposes it both as a plain
 * request/response call and as an incremental message stream.
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-betfair.com-1.0.1423-openapi.json`.
 */
import type { AllRequestTypesExample, AllResponseTypesExample } from "./types";

export type {
  AllRequestTypesExample,
  AllResponseTypesExample,
  AuthenticationMessage,
  ConnectionMessage,
  HeartbeatMessage,
  MarketChange,
  MarketChangeMessage,
  MarketDataFilter,
  MarketDefinition,
  MarketFilter,
  MarketSubscriptionMessage,
  Order,
  OrderChangeMessage,
  OrderFilter,
  OrderMarketChange,
  OrderRunnerChange,
  OrderSubscriptionMessage,
  PriceLadderDefinition,
  RequestMessage,
  ResponseMessage,
  RunnerChange,
  RunnerDefinition,
  StatusMessage,
  StrategyMatchChange,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link BetfairStreamClient}. */
export interface BetfairStreamClientOptions {
  /** API root, defaults to `https://stream-api.betfair.com/api`. */
  baseUrl?: string;
  /** Betfair application key, sent as `X-Application`. */
  appKey?: string;
  /** Session token, sent as `X-Authentication` and inside auth messages. */
  sessionToken?: string;
  /** Async session supplier, invoked before every request. */
  getSessionToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: BodyInit | unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Error thrown for any non-2xx response or transport failure. */
export class BetfairStreamError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BetfairStreamError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://stream-api.betfair.com/api";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof BetfairStreamError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Betfair Exchange Streaming API. */
export class BetfairStreamClient {
  readonly baseUrl: string;
  private readonly appKey?: string;
  private readonly sessionToken?: string;
  private readonly getSessionToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: BetfairStreamClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.appKey = options.appKey;
    this.sessionToken = options.sessionToken;
    this.getSessionToken = options.getSessionToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof BetfairStreamError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async resolveSession(): Promise<string | undefined> {
    return this.sessionToken ?? (this.getSessionToken ? await this.getSessionToken() : undefined);
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    if (this.appKey) {
      headers.set("X-Application", rejectHeaderInjection(this.appKey));
    }
    const session = await this.resolveSession();
    if (session) {
      headers.set("X-Authentication", rejectHeaderInjection(session));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof FormData || opts.body instanceof URLSearchParams) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onExternalAbort = (): void => controller.abort();
    opts.signal?.addEventListener("abort", onExternalAbort);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new BetfairStreamError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
      opts.signal?.removeEventListener("abort", onExternalAbort);
    }
  }

  // ---- stream -------------------------------------------------------------

  /**
   * `POST /request` - Sends a request over the stream socket and returns the
   * first response message. The OpenAPI document describes this path as a
   * CRLF-delimited JSON socket protocol rather than plain HTTP.
   */
  sendMessage(body: AllRequestTypesExample): Promise<AllResponseTypesExample> {
    return this.request<AllResponseTypesExample>("POST", "/request", { body });
  }

  /**
   * `POST /request` - Opens the stream and yields every CRLF-delimited JSON
   * response message as it arrives, decoding partial chunks safely.
   */
  async *streamMessages(
    body: AllRequestTypesExample,
    opts: { signal?: AbortSignal } = {}
  ): AsyncGenerator<AllResponseTypesExample, void, undefined> {
    const url = buildUrl(this.baseUrl, "/request");
    const headers = new Headers({ Accept: "application/json", "Content-Type": "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (this.appKey) {
      headers.set("X-Application", rejectHeaderInjection(this.appKey));
    }
    const session = await this.resolveSession();
    if (session) {
      headers.set("X-Authentication", rejectHeaderInjection(session));
    }
    const response = await this.fetchFn(url, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: opts.signal,
    });
    if (!response.ok) {
      throw new BetfairStreamError(
        `HTTP ${response.status} for POST ${url}`,
        response.status,
        parseBody(await response.text())
      );
    }
    if (!response.body) {
      return;
    }
    const decoder = new TextDecoder();
    let buffer = "";
    for await (const chunk of response.body as unknown as AsyncIterable<Uint8Array>) {
      buffer += decoder.decode(chunk, { stream: true });
      let newline = buffer.indexOf("\r\n");
      while (newline >= 0) {
        const line = buffer.slice(0, newline).trim();
        buffer = buffer.slice(newline + 2);
        if (line.length > 0) {
          yield JSON.parse(line) as AllResponseTypesExample;
        }
        newline = buffer.indexOf("\r\n");
      }
    }
    const tail = (buffer + decoder.decode()).trim();
    if (tail.length > 0) {
      yield JSON.parse(tail) as AllResponseTypesExample;
    }
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/request", operationId: "sendMessage" },
];
