/**
 * Zero-dependency TypeScript SDK for the Azure Service Bus management API
 * (`apisguru-apis-azure.com-servicebus-2017-04-01-swagger`).
 */
import { ROUTES } from "./endpoints";
import { installMethods } from "./method-table";
import type { ClientMethods } from "./methods";
import {
  ApiError,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type PagingParams,
  type QueryValue,
  type RequestOptions,
} from "./types";
import { encodePathParam, ownValue, sanitizeHeaderValue } from "./security";

export * from "./types";

/** `[method, path, operationId]` of every OpenAPI operation. */
const TABLE: readonly (readonly string[])[] = ROUTES.map((row) => row.split(" "));

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method: method ?? "",
  path: path ?? "",
  operationId: operationId ?? "",
}));

const ROUTE_INDEX = new Map(TABLE.map((row, index) => [row[2], index]));

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-04-01";
const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const TEMPLATE = /\{(\w+)\}/g;

/** Substitute and percent-encode every `{placeholder}` of a route path. */
function fill(path: string, params: object): string {
  return path.replace(TEMPLATE, (_match: string, name: string) => {
    const value = ownValue(params, name);
    if (value === undefined || value === null || `${value}`.length === 0) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathParam(name, `${value}`);
  });
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

/** Typed client for the Azure Service Bus management API. */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly provider: { token?: string; getToken?: () => string | Promise<string> } | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly sleepFn: (ms: number) => Promise<void>;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private pendingToken: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.provider =
      options.tokenProvider ??
      (options.accessToken === undefined ? undefined : { token: options.accessToken });
    this.cachedToken = this.provider?.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.sleepFn = options.sleep ?? defaultSleep;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Bearer token resolved single-flight: concurrent callers share one refresh. */
  async accessToken(): Promise<string | undefined> {
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    const getToken = this.provider?.getToken;
    if (getToken === undefined) {
      return undefined;
    }
    if (this.pendingToken === undefined) {
      this.pendingToken = Promise.resolve()
        .then(() => getToken())
        .then(
          (token) => {
            this.cachedToken = token;
            this.pendingToken = undefined;
            return token;
          },
          (error: unknown) => {
            this.pendingToken = undefined;
            throw error;
          }
        );
    }
    return this.pendingToken;
  }

  /** Drop the cached token so the next call performs a fresh refresh. */
  invalidateToken(): void {
    this.cachedToken = undefined;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation id through the compact route table. */
  private async call<T>(
    operationId: string,
    params: object,
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const index = ROUTE_INDEX.get(operationId);
    const route = index === undefined ? undefined : TABLE[index];
    if (!route) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const paging = params as PagingParams;
    return this.request<T>(
      route[0] ?? "GET",
      fill(route[1] ?? "", params),
      {
        "api-version": paging.apiVersion ?? this.apiVersion,
        "$skip": paging.skip,
        "$top": paging.top,
      },
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const token = await this.accessToken();
    if (options.signal?.aborted) {
      throw options.signal.reason ?? new DOMException("The operation was aborted.", "AbortError");
    }
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await this.sleepFn(this.delay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (options.signal?.aborted && !isAbortError(error)) {
          throw error;
        }
        if (options.signal?.aborted || isAbortError(error) || attempt >= this.maxRetries) {
          throw error;
        }
        await this.sleepFn(Math.min(this.baseDelayMs * (attempt + 1), this.maxDelayMs));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }

  private delay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    const wait = retryAfter > 0 ? retryAfter * 1000 : this.baseDelayMs * (attempt + 1);
    return Math.min(wait, this.maxDelayMs);
  }
}

// The typed convenience methods are declared in ./methods and generated from the route table.
export interface OrchidClient extends ClientMethods {}

installMethods(OrchidClient.prototype, TABLE);

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
