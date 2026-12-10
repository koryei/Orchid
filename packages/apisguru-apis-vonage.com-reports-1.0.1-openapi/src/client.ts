/**
 * Zero-dependency TypeScript SDK for the Vonage Business Cloud Reports API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`), so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type CallDirection = "Inbound" | "Outbound";

/** A single call log record returned by the Reports API. */
export interface CallLog {
  readonly id?: string;
  readonly direction?: string;
  readonly from?: string;
  readonly to?: string;
  readonly start?: string;
  readonly end?: string;
  readonly length?: number;
  readonly rate?: number;
  readonly charge?: number;
  readonly result?: string;
  readonly recorded?: boolean;
  readonly international?: boolean;
  readonly in_network?: boolean;
  readonly source_user?: string;
  readonly source_user_full_name?: string;
  readonly source_extension?: number;
  readonly source_device_name?: string;
  readonly source_sip_id?: string;
  readonly destination_user?: string;
  readonly destination_user_full_name?: string;
  readonly destination_extension?: number;
  readonly destination_device_name?: string;
  readonly destination_sip_id?: string;
}

export interface CallLogsEmbeddedObject {
  readonly call_logs?: CallLog[];
}

export interface HrefLink {
  readonly href?: string;
}

export interface Links {
  readonly first?: HrefLink;
  readonly next?: HrefLink;
  readonly prev?: HrefLink;
  readonly self?: HrefLink;
}

/** HAL-style paginated response of call logs. */
export interface CallLogsHalResponse {
  readonly _embedded?: CallLogsEmbeddedObject;
  readonly _links?: Links;
  readonly page?: number;
  readonly page_size?: number;
  readonly total_items?: number;
  readonly total_page?: number;
}

export interface DetailedInvalidParam {
  readonly name?: string;
  readonly reason?: string;
}

export interface ValidationErrorsResponse {
  readonly instance?: string;
  readonly invalid_parameters?: DetailedInvalidParam[];
  readonly status?: number;
  readonly title?: string;
}

export interface ErrorResponse {
  readonly msg?: string;
  readonly status?: number;
}

/** Query parameters accepted by the call log listing operation. */
export interface CallLogsQuery {
  /** Filter records by start date (greater or equal). Required by the API. */
  readonly "start:gte": string;
  /** Filter records by start date (less or equal). Required by the API. */
  readonly "start:lte": string;
  /** Number of records per page. Required by the API. */
  readonly page_size: number;
  /** Current page number. Required by the API. */
  readonly page: number;
  readonly "end:gte"?: string;
  readonly "end:lte"?: string;
  readonly to?: string;
  readonly from?: string;
  readonly source_user?: string;
  readonly destination_user?: string;
  readonly direction?: CallDirection;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

const DEFAULT_BASE_URL = "https://api.vonage.com/t/vbc.prod/reports";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolve a path template against a base URL, encoding path parameters and
 * appending query parameters. Rejects any attempt to escape the base origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/accounts/{account_id}/call-logs", operationId: "getCallLogs" },
];

export class VonageReportsClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Vonage Reports request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  /**
   * Retrieve call logs for an account.
   *
   * `GET /accounts/{account_id}/call-logs`
   */
  getCallLogs(accountId: string, query: CallLogsQuery): Promise<CallLogsHalResponse> {
    return this.request<CallLogsHalResponse>("GET", "/accounts/{account_id}/call-logs", { account_id: accountId }, {
      query: {
        "start:gte": query["start:gte"],
        "start:lte": query["start:lte"],
        "end:gte": query["end:gte"],
        "end:lte": query["end:lte"],
        page_size: query.page_size,
        page: query.page,
        to: query.to,
        from: query.from,
        source_user: query.source_user,
        destination_user: query.destination_user,
        direction: query.direction,
      },
    });
  }
}

export function createClient(config: ClientConfig = {}): VonageReportsClient {
  return new VonageReportsClient(config);
}
