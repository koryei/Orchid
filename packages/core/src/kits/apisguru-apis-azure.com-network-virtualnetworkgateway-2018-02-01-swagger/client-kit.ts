/**
 * Shared client engine of the Azure Virtual Network Gateway SDK.
 *
 * One generic request function drives every endpoint-table row: origin pinning
 * (SSRF), path traversal, prototype pollution, CRLF/header injection, payload
 * amplification and secret-leak checks live here exactly once.
 */
import {
  UNSAFE_SEGMENT,
  POLLUTING,
  abortError,
  assertHeaderName,
  assertSafeBase,
  assertSafeValue,
  fillPath,
  isAborted,
  redactSecrets,
  sanitizeHeaderValue,
  sleep,
} from "./guards";
import { OPS, SDK_ENDPOINTS, BODY, OUTCOME, type EndpointSpec } from "./routes";
import type {
  CallOptions,
  ClientOptions,
  Dispatch,
  OpMethods,
  RequestOptions,
  TokenProvider,
} from "./models";

export { SDK_ENDPOINTS, assertSafeValue, redactSecrets, sanitizeHeaderValue, fillPath };
export type { CallOptions, ClientOptions, EndpointSpec, OpMethods, RequestOptions, TokenProvider };

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;
/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

const RETRYABLE: ReadonlySet<number> = new Set([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-02-01";

interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Mutable accumulator for the per-call transport options. */
interface CallDraft {
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

/** Normalized transport settings (short keys keep the bundle small). */
interface Transport {
  readonly k: string | undefined;
  readonly p: TokenProvider | undefined;
  readonly h: Readonly<Record<string, string>>;
  readonly to: number;
  readonly r: number;
  readonly d: number;
  readonly m: number;
  readonly f: FetchLike;
}

/**
 * Typed client for the Azure Virtual Network Gateway management API.
 *
 * Every operation is one row of the endpoint table dispatched through a single
 * request function, so the transport and its safety checks exist only once.
 */
export class VirtualNetworkGatewayClientCore {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly t: Transport;
  private pendingToken: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = assertSafeBase(options.baseUrl ?? DEFAULT_BASE_URL).toString().replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.t = {
      k: options.token,
      p: options.tokenProvider,
      h: options.headers ?? {},
      to: options.timeoutMs ?? 15_000,
      r: options.maxRetries ?? 2,
      d: options.baseDelayMs ?? 50,
      m: options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES,
      f: options.fetch ?? globalThis.fetch,
    };
    const methods = this as unknown as Record<string, Dispatch>;
    for (const [method, path, , name, param, query, mode] of OPS) {
      methods[name] = (subscriptionId, resourceGroupName, ...rest) => {
        const params: Record<string, string> = { subscriptionId, resourceGroupName };
        if (param !== undefined) params[param] = rest.shift() as string;
        const call: CallDraft = {};
        if (query) {
          const value = rest.shift() as QueryValue;
          if (value !== undefined && value !== null) call.query = { [query]: value };
        }
        if (mode !== undefined && (mode & BODY) !== 0) call.body = rest.shift();
        const perCall = rest.shift() as RequestOptions | undefined;
        if (perCall !== undefined) call.signal = perCall.signal;
        return mode !== undefined && (mode & OUTCOME) !== 0
          ? this.outcome(method, path, params, call)
          : this.call(method, path, params, call);
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/") || path.startsWith("//")) throw new Error("Endpoint path must be rooted and relative");
    if (UNSAFE_SEGMENT.test(path)) throw new Error("Path traversal segment rejected");
    const url = new URL(`${assertSafeBase(this.baseUrl).origin}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (POLLUTING.has(key)) throw new Error("Prototype pollution key rejected");
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  /**
   * Resolve the bearer token, de-duplicating concurrent refreshes.
   *
   * Single-flight contract: while one provider call is in flight every
   * concurrent caller awaits the same promise. A rejected refresh is cleared
   * (never cached) so the next caller retries instead of inheriting the error.
   */
  private async currentToken(): Promise<string | undefined> {
    if (this.t.p === undefined) return this.t.k;
    if (this.pendingToken === null) {
      this.pendingToken = Promise.resolve()
        .then(() => (this.t.p as TokenProvider)())
        .finally(() => {
          this.pendingToken = null;
        });
    }
    return this.pendingToken;
  }

  /** Execute one operation and decode its JSON payload. */
  async call<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    options: CallOptions = {}
  ): Promise<T> {
    const result = await this.sendRaw(method, fillPath(template, params), options);
    return result.data as T;
  }

  /** Execute one operation and keep the raw status plus optional payload. */
  async outcome<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    options: CallOptions = {}
  ): Promise<{ status: number; data?: T; location?: string; retryAfter?: string }> {
    const result = await this.sendRaw(method, fillPath(template, params), options);
    const location = result.headers.get("Location");
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      ...(result.data === undefined ? {} : { data: result.data as T }),
      ...(location === null ? {} : { location }),
      ...(retryAfter === null ? {} : { retryAfter }),
    };
  }

  private async sendRaw(method: string, path: string, options: CallOptions): Promise<RawResult> {
    const t = this.t;
    const body = options.body;
    if (body !== undefined) assertSafeValue(body, t.m);
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const callerSignal = options.signal;
    for (let attempt = 0; ; attempt += 1) {
      if (isAborted(callerSignal)) throw abortError();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), t.to);
      const forward = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(t.h)) {
          headers.set(assertHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) headers.set("Content-Type", "application/json");
        const bearer = await this.currentToken();
        if (bearer !== undefined && bearer.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(bearer)}`);
        }
        const response = await t.f(url, { method, headers, body: payload, signal: controller.signal });
        const raw = new Uint8Array(await response.arrayBuffer());
        if (raw.byteLength > t.m) throw new Error("Response body exceeds size limit");
        const text = new TextDecoder().decode(raw);
        const contentType = (response.headers.get("Content-Type") ?? "").toLowerCase();
        let parsed: unknown = text;
        if (text.length === 0) parsed = undefined;
        else if (contentType.includes("json")) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) throw new ApiError("Malformed JSON response", 200, text);
          }
        }
        if (response.ok) return { status: response.status, headers: response.headers, data: parsed };
        if (RETRYABLE.has(response.status) && attempt < t.r) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : t.d * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, redactSecrets(parsed));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (isAborted(callerSignal)) throw abortError();
        if (attempt >= t.r) throw error;
        await sleep(t.d * (attempt + 1));
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forward);
      }
    }
  }
}

/** One typed method per operation row plus the URL builder, generated from the endpoint table. */
export interface VirtualNetworkGatewayClient extends OpMethods, VirtualNetworkGatewayClientCore {}

/** Client constructor typed with the generated operation surface. */
export const VirtualNetworkGatewayClient: new (options?: ClientOptions) => VirtualNetworkGatewayClient =
  VirtualNetworkGatewayClientCore as unknown as new (options?: ClientOptions) => VirtualNetworkGatewayClient;

/** Convenience factory mirroring `new VirtualNetworkGatewayClient(options)`. */
export function createClient(options: ClientOptions = {}): VirtualNetworkGatewayClient {
  return new VirtualNetworkGatewayClient(options);
}
