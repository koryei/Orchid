import { ENDPOINTS } from "./endpoints/index";
import type { FetchLike } from "./fetch-like";

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface SdkEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export const SDK_ENDPOINTS: SdkEndpoint[] = ENDPOINTS.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type ParamValue = string | number | boolean;
export type QueryValue = ParamValue | ParamValue[] | null | undefined;
export type QueryMap = Record<string, QueryValue>;

export interface RequestOptions {
  pathParams?: Record<string, ParamValue> | undefined;
  query?: QueryMap | undefined;
  body?: unknown;
  headers?: Record<string, string> | undefined;
  signal?: AbortSignal | undefined;
  retries?: number | undefined;
}

export interface ClientOptions {
  baseUrl?: string;
  token?: string;
  headers?: Record<string, string>;
  fetch?: FetchLike;
  timeoutMs?: number;
  retries?: number;
}

export interface SdkResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown, message?: string) {
    super(message ?? `HTTP ${status}`);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export const PATH_PARAM_NAMES = (path: string): string[] =>
  path
    .split("/")
    .filter((segment) => segment.startsWith("{") && segment.endsWith("}"))
    .map((segment) => segment.slice(1, -1));

const own = (source: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(source, key);

export function fillPath(path: string, params: Record<string, ParamValue> | undefined): string {
  if (!path.includes("{")) return path;
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    if (!params || !own(params, name)) {
      throw new Error(`missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(params[name]));
  });
}

export function applyQuery(url: URL, query: QueryMap | undefined): void {
  if (!query) return;
  for (const key of Object.keys(query)) {
    if (!own(query, key)) continue;
    const value = query[key];
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.set(key, String(value));
    }
  }
}

const parseRetryAfter = (value: string | null): number | undefined => {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;
  const at = Date.parse(value);
  if (Number.isNaN(at)) return undefined;
  return Math.max(0, at - Date.now());
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (text.length === 0) return undefined;
  const type = response.headers.get("content-type") ?? "";
  if (type.includes("json") || text.startsWith("{") || text.startsWith("[")) {
    try {
      return JSON.parse(text) as unknown;
    } catch {
      return text;
    }
  }
  return text;
};

const defaultFetch: FetchLike = (input, init) => fetch(input, init);

export class OrchidClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetcher: FetchLike;
  private readonly timeoutMs: number;
  private readonly retries: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? "https://api.noosh.com").replace(/\/+$/, "");
    this.token = options.token;
    this.defaultHeaders = { accept: "application/json", ...options.headers };
    this.fetcher = options.fetch ?? defaultFetch;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.retries = options.retries ?? 2;
  }

  buildUrl(path: string, pathParams?: Record<string, ParamValue>, query?: QueryMap): URL {
    const url = new URL(`${this.baseUrl}${fillPath(path, pathParams)}`);
    applyQuery(url, query);
    return url;
  }

  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    const url = this.buildUrl(path, options.pathParams, options.query);
    const headers: Record<string, string> = { ...this.defaultHeaders, ...options.headers };
    if (this.token) headers.authorization = `Bearer ${this.token}`;

    let payload: string | undefined;
    if (options.body !== undefined) {
      headers["content-type"] = headers["content-type"] ?? "application/json";
      payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
    }

    const maxRetries = Math.max(0, options.retries ?? this.retries);
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (options.signal?.aborted) controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });
      let response: Response;
      try {
        response = await this.fetcher(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }

      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt >= maxRetries) {
        const data = (await parseBody(response)) as T;
        if (!response.ok) {
          throw new OrchidApiError(response.status, data, `${method} ${path} failed with ${response.status}`);
        }
        return { status: response.status, ok: response.ok, headers: response.headers, data };
      }

      const retryAfter = parseRetryAfter(response.headers.get("retry-after"));
      const backoff = Math.min(2_000, 100 * 2 ** attempt);
      await response.text();
      await sleep(retryAfter ?? backoff);
      attempt += 1;
    }
  }

  get<T = unknown>(path: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    return this.request<T>("GET", path, options);
  }

  post<T = unknown>(path: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    return this.request<T>("POST", path, options);
  }

  put<T = unknown>(path: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    return this.request<T>("PUT", path, options);
  }

  patch<T = unknown>(path: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    return this.request<T>("PATCH", path, options);
  }

  delete<T = unknown>(path: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    return this.request<T>("DELETE", path, options);
  }
}

export const createClient = (options: ClientOptions = {}): OrchidClient => new OrchidClient(options);
