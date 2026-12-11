/**
 * Zero-dependency TypeScript SDK for Netlify's API
 * (`apisguru-apis-netlify.com-2.16.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (path parameters, query values, headers, bodies) is
 * hardened in `./security` before it can reach the network.
 */
import {
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  SanitizeError,
} from "./security";
import { ROWS } from "./endpoints";
import type { ResponseTypes } from "./models";

export type { ResponseTypes } from "./models";
export { SanitizeError } from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object payload. */
export type Json = Record<string, unknown>;

/** OAuth token state handed to the refresh callback. */
export interface TokenState {
  readonly accessToken: string;
  readonly refreshToken?: string;
}

/** Refreshes an expired access token; called at most once per race window. */
export type RefreshHandler = (state: TokenState) => Promise<TokenState>;

/** Per-request options. */
export interface RequestOptions {
  query?: Record<string, QueryValue>;
  body?: unknown;
  contentType?: string;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  token?: string;
  refreshToken?: string;
  refresh?: RefreshHandler;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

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

/** One row of the operation table: `"METHOD /path operationId"`. */
export type Row = (typeof ROWS)[number];
/** Alias kept for backwards compatibility with the tuple-era API. */
export type EndpointTuple = Row;

type IdOf<R extends string> = R extends `${string} ${string} ${infer I}` ? I : never;
type PathOf<R extends string> = R extends `${string} ${infer P} ${string}` ? P : never;

function parseRow(row: string): EndpointSpec {
  const a = row.indexOf(" ");
  const b = row.indexOf(" ", a + 1);
  return { method: row.slice(0, a), path: row.slice(a + 1, b), operationId: row.slice(b + 1) };
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROWS.map(parseRow);

/** Path parameter names extracted from an OpenAPI path template. */
export type PathParamNames<P extends string> = P extends `${string}{${infer K}}${infer R}`
  ? K | PathParamNames<R>
  : never;

/** Parameters accepted by a generated operation method. */
export type CallParams<P extends string = string> = RequestOptions &
  ([PathParamNames<P>] extends [never]
    ? { path?: Record<string, string | number> }
    : { path: Record<PathParamNames<P>, string | number> });

/** The operation methods generated for every OpenAPI operation. */
export type Operations = {
  [R in Row as IdOf<R>]: (
    params?: CallParams<PathOf<R>>
  ) => Promise<IdOf<R> extends keyof ResponseTypes ? ResponseTypes[IdOf<R>] : unknown>;
};

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function fillPath(template: string, params?: Record<string, string | number>): string {
  return template.replace(/\{([^{}]+)\}/g, (_m: string, key: string): string => {
    const value = params?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return sanitizePathParam(key, value);
  });
}

/**
 * Typed client for Netlify's REST API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.NETLIFY_TOKEN });
 * const sites = await client.operations.listSites();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly operations: Operations;
  private t: string | undefined;
  private rt: string | undefined;
  private readonly rf: RefreshHandler | undefined;
  private readonly pend: { current: Promise<TokenState> | null } = { current: null };
  private readonly h: Readonly<Record<string, string>>;
  private readonly to: number;
  private readonly mr: number;
  private readonly bd: number;
  private readonly fx: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://api.netlify.com/api/v1";
    this.t = options.token;
    this.rt = options.refreshToken;
    this.rf = options.refresh;
    this.h = options.headers ?? {};
    this.to = options.timeoutMs ?? 15_000;
    this.mr = options.maxRetries ?? 2;
    this.bd = options.baseDelayMs ?? 50;
    this.fx = options.fetch ?? globalThis.fetch;
    this.operations = this.buildOperations();
  }

  /** Current access token (never included in error messages). */
  get accessToken(): string | undefined {
    return this.t;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (/[\r\n]/.test(path)) throw new SanitizeError("Invalid CRLF sequence in request path");
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SanitizeError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.username !== "" || url.password !== "") {
      throw new SanitizeError("Credentials in URL are not allowed");
    }
    if (url.origin !== new URL(base).origin) throw new SanitizeError("URL origin mismatch (SSRF blocked)");
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** Invoke an operation by HTTP method and path template. */
  async call<T>(
    method: string,
    template: string,
    params: CallParams = {},
    pathParams?: Record<string, string | number>
  ): Promise<T> {
    return this.request<T>(method, fillPath(template, pathParams ?? params.path), params);
  }

  /**
   * Refresh the access token at most once per race window: concurrent callers
   * share the single in-flight refresh instead of minting parallel tokens.
   */
  refreshAccessToken(): Promise<TokenState> {
    if (this.pend.current !== null) return this.pend.current;
    const handler = this.rf;
    if (handler === undefined) {
      return Promise.reject(new SanitizeError("No OAuth refresh handler configured"));
    }
    const state: TokenState = { accessToken: this.t ?? "", refreshToken: this.rt };
    const pending = handler(state).then((next) => {
      this.t = next.accessToken;
      this.rt = next.refreshToken;
      this.pend.current = null;
      return next;
    });
    this.pend.current = pending.catch(() => {
      this.pend.current = null;
      return state;
    });
    return pending;
  }

  /** Redact every known credential from a message. */
  redact(message: string): string {
    return redactSecrets(message, [this.t, this.rt]);
  }

  /** Low-level request with timeout, retry and abort handling. */
  async request<T>(method: string, path: string, o: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, o.query);
    if (o.body !== undefined && typeof o.body !== "string") assertSafePayload(o.body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.to);
      const forward = (): void => controller.abort();
      const last = attempt >= this.mr;
      o.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const source of [this.h, o.headers ?? {}]) {
          for (const [key, value] of Object.entries(source)) {
            headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
          }
        }
        if (this.t !== undefined) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.t)}`);
        headers.set("Accept", "application/json");
        let body: BodyInit | undefined;
        if (typeof o.body === "string" || o.body instanceof Blob) {
          body = o.body;
        } else if (o.body !== undefined) {
          body = JSON.stringify(o.body);
          headers.set("Content-Type", o.contentType ?? "application/json");
        }

        const response = await this.fx(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const status = response.status;
        const ok = response.ok;
        let parsed: unknown;
        if (text.length === 0) {
          parsed = undefined;
        } else {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (ok) throw new ApiError("Malformed JSON response", 200, text);
            parsed = text;
          }
        }

        if (ok) return parsed as T;
        if (status === 401 && this.rf !== undefined && !last) {
          await this.refreshAccessToken().catch(() => undefined);
          continue;
        }
        if ((status === 429 || status === 502 || status === 503 || status === 504) && !last) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await wait(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.bd * (attempt + 1));
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${status} for ${method} ${path}`), status, parsed);
      } catch (error) {
        if (last || error instanceof ApiError || error instanceof SanitizeError) throw error;
        await wait(this.bd * (attempt + 1));
      } finally {
        clearTimeout(timer);
        o.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private buildOperations(): Operations {
    const ops: Record<string, (params?: CallParams) => Promise<unknown>> = {};
    for (const e of SDK_ENDPOINTS) {
      ops[e.operationId] = (params?: CallParams) => this.call(e.method, e.path, params ?? {}, params?.path);
    }
    return ops as unknown as Operations;
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
