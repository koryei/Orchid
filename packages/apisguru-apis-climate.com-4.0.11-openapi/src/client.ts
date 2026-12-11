/**
 * Zero-dependency TypeScript SDK for the Climate FieldView Platform APIs
 * (`apisguru-apis-climate.com-4.0.11-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { OPS } from "./spec";
import { UK, assertSafeJson, hn, hv, parseBaseUrl, parseBody, redactSecrets, shape, sleep, type SendOptions } from "./http";
import type { ClientOptions, QueryValue, TokenProvider } from "./options";
import type { FetchLike } from "./options";
import type { BinaryResponse } from "./types";
import type { OrchidApi } from "./api";

export { SDK_ENDPOINTS, OPS } from "./spec";
export type { EndpointSpec, OperationRow } from "./spec";
export { assertSafeJson, redactSecrets } from "./http";
export type * from "./options";
export type * from "./types";
export type { OrchidApi } from "./api";

const U = "https://platform.climate.com";
const RS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE = /[\\?#]|(?:^|\/)\.\.?(?:\/|$)|%2e|%2f|%5c/i;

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

/**
 * Typed client for the Climate FieldView Platform APIs.
 *
 * Every request is pinned to the configured origin: path parameters are
 * validated and percent-encoded, header names and values are checked for
 * CRLF injection, JSON bodies are screened for prototype-pollution keys and
 * oversized/deeply nested payloads, and credentials are redacted from errors.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.CLIMATE_TOKEN });
 * const fields = await client.fetchFields({ xLimit: 10 });
 */
export class OrchidClient implements OrchidApi {
  readonly baseUrl: string;
  private readonly k: string | undefined;
  private readonly a: string | undefined;
  private readonly p: TokenProvider | undefined;
  private readonly H: Readonly<Record<string, string>>;
  private readonly T: number;
  private readonly R: number;
  private readonly D: number;
  private readonly M: number;
  private readonly F: FetchLike;
  private c: string | undefined;
  private w: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const baseUrl = options.baseUrl ?? U;
    parseBaseUrl(baseUrl);
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.k = options.apiKey;
    this.a = options.accessToken;
    this.p = options.tokenProvider;
    this.H = options.headers ?? {};
    this.T = options.timeoutMs ?? 15_000;
    this.R = options.maxRetries ?? 2;
    this.D = options.baseDelayMs ?? 50;
    this.M = options.maxDelayMs ?? 2_000;
    this.F = options.fetch ?? globalThis.fetch;
    const target = this as unknown as Record<string, unknown>;
    for (const op of OPS) {
      target[op.n] = async (...args: readonly unknown[]): Promise<unknown> => {
        const { path, o } = shape(op.f, op.p, args);
        return op.f & 16 ? this.b(path, o) : this.j(op.m, path, o);
      };
    }
  }

  /**
   * Build a same-origin URL for a known endpoint path. The origin can never
   * move because the relative path is always appended to the validated base
   * URL, and `//`, `?`, `#`, backslashes, dot segments and their encoded
   * forms are refused outright.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const rel = path.startsWith("/") ? path : `/${path}`;
    if (rel.startsWith("//") || UNSAFE.test(rel)) {
      throw new Error("Unsafe request path");
    }
    const url = new URL(`${this.baseUrl}${rel}`);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (UK.has(key)) {
        throw new Error(`Refusing unsafe query key: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** OAuth2 token currently cached by the client (after a refresh). */
  get currentToken(): string | undefined {
    return this.c ?? this.a;
  }

  /**
   * Force an OAuth2 token refresh.
   *
   * Single-flight: every concurrent caller (and every 401 retry issued while a
   * refresh is running) awaits the same in-flight promise, so a burst of
   * requests can never trigger more than one token exchange. A rejected
   * refresh clears the lock so the next call can retry, and a malformed token
   * is rejected instead of being cached.
   */
  refreshToken(): Promise<string> {
    if (this.w !== null) {
      return this.w;
    }
    if (!this.p) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const pending = this.p()
      .then((value) => {
        if (typeof value !== "string" || value.length === 0) {
          throw new Error("Token provider returned an empty token");
        }
        const safe = hv(value);
        this.c = safe;
        return safe;
      })
      .finally(() => {
        this.w = null;
      });
    this.w = pending;
    return pending;
  }

  private x(): readonly (string | undefined)[] {
    return [this.c, this.a, this.k];
  }

  private async j(method: string, path: string, o: SendOptions): Promise<unknown> {
    const response = await this.s(method, path, { ...o, h: { Accept: "application/json", ...o.h } });
    const text = await response.text();
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text) as unknown;
    } catch {
      throw new ApiError("Malformed JSON response", response.status, redactSecrets(text, this.x()));
    }
  }

  private async b(path: string, o: SendOptions): Promise<BinaryResponse> {
    const response = await this.s("GET", path, o);
    return {
      status: response.status,
      contentRange: response.headers.get("Content-Range"),
      nextToken: response.headers.get("X-Next-Token"),
      body: await response.arrayBuffer(),
    };
  }

  private async s(method: string, path: string, o: SendOptions): Promise<Response> {
    const url = this.buildUrl(path, o.q);
    if (o.j !== undefined) {
      assertSafeJson(o.j, "request body");
    }
    let attempt = 0;
    let refreshed = false;

    for (;;) {
      if (o.s?.aborted) {
        throw o.s.reason instanceof Error ? o.s.reason : new Error("Request aborted");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.T);
      const forward = (): void => controller.abort();
      o.s?.addEventListener("abort", forward, { once: true });
      try {
        const headers = await this.h(o.h);
        let body: BodyInit | undefined = o.b;
        if (o.j !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(o.j);
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
        }

        const response = await this.F(url, init);
        if (response.ok) {
          return response;
        }
        if (response.status === 401 && this.p !== undefined && !refreshed) {
          refreshed = true;
          await response.text();
          await this.refreshToken();
          continue;
        }
        if (RS.has(response.status) && attempt < this.R) {
          await response.text();
          await sleep(this.d(response, attempt), o.s);
          attempt += 1;
          continue;
        }
        const text = await response.text();
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          redactSecrets(text, this.x()) === text ? parseBody(text) : "[redacted]"
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (o.s?.aborted) {
          throw error;
        }
        if (attempt < this.R) {
          await sleep(this.D * (attempt + 1), o.s);
          attempt += 1;
          continue;
        }
        throw new Error(redactSecrets(error instanceof Error ? error.message : "Request failed", this.x()));
      } finally {
        clearTimeout(timer);
        o.s?.removeEventListener("abort", forward);
      }
    }
  }

  private async h(extra: Record<string, string | undefined> | undefined): Promise<Headers> {
    const headers = new Headers();
    let token = this.c ?? this.a;
    if (token === undefined && this.p !== undefined) {
      token = await this.refreshToken();
    }
    const all: Record<string, string | undefined> = {
      ...this.H,
      "X-Api-Key": this.k,
      ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
      ...extra,
    };
    for (const [key, value] of Object.entries(all)) {
      if (value !== undefined) {
        headers.set(hn(key), hv(value));
      }
    }
    return headers;
  }

  private d(response: Response, attempt: number): number {
    const raw = response.headers.get("Retry-After");
    if (raw !== null && raw.length > 0) {
      const seconds = Number(raw);
      if (Number.isFinite(seconds) && seconds >= 0) {
        return Math.min(seconds * 1000, this.M);
      }
      const date = Date.parse(raw);
      if (Number.isFinite(date)) {
        return Math.min(Math.max(date - Date.now(), 0), this.M);
      }
    }
    return this.D * (attempt + 1);
  }
}

/**
 * Declaration merge: the generated operation methods are installed on the
 * instance in the constructor, and this interface gives them their exact
 * parameter and response types.
 */
export interface OrchidClient extends OrchidApi {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
