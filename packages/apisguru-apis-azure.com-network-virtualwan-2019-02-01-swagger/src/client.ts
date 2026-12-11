import { ENDPOINTS, pathParamsOf } from "./endpoints/table";

export const API_VERSION = "2019-02-01";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly SDKEndpoint[] = ENDPOINTS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  token?: string;
  fetch?: typeof fetch;
  maxRetries?: number;
  retryDelayMs?: number;
  headers?: Record<string, string>;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string, message: string) {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

export class VirtualWanClient {
  private readonly options: ClientOptions;

  constructor(options: ClientOptions = {}) {
    this.options = options;
  }

  /** Resolve an OpenAPI path template plus path/query parameters into an absolute URL. */
  resolveUrl(path: string, options: RequestOptions = {}): URL {
    let resolved = path;
    for (const [key, value] of Object.entries(options.pathParams ?? {})) {
      resolved = resolved.split(`{${key}}`).join(encodeURIComponent(String(value)));
    }
    if (resolved.includes("{")) {
      throw new Error(`unresolved path parameter in ${resolved}`);
    }
    const base = (this.options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const url = new URL(base + resolved);
    const version = options.query?.["api-version"];
    url.searchParams.set(
      "api-version",
      version === undefined ? (this.options.apiVersion ?? API_VERSION) : String(version),
    );
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (key === "api-version" || value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** The single generic request function every generated endpoint method funnels through. */
  async request(method: string, path: string, options: RequestOptions = {}): Promise<Response> {
    const doFetch = this.options.fetch ?? fetch;
    const url = this.resolveUrl(path, options);
    const headers = new Headers(options.headers);
    headers.set("accept", "application/json");
    if (options.body !== undefined) headers.set("content-type", "application/json");
    if (this.options.token) headers.set("authorization", `Bearer ${this.options.token}`);
    for (const [key, value] of Object.entries(this.options.headers ?? {})) headers.set(key, value);

    const payload =
      options.body === undefined
        ? undefined
        : typeof options.body === "string"
          ? options.body
          : JSON.stringify(options.body);

    const maxRetries = this.options.maxRetries ?? 2;
    const baseDelay = this.options.retryDelayMs ?? 50;
    for (let attempt = 0; ; attempt++) {
      const controller = new AbortController();
      const timer = options.timeoutMs ? setTimeout(() => controller.abort(), options.timeoutMs) : undefined;
      const forwardAbort = () => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort);
      try {
        const response = await doFetch(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const retryable = response.status === 429 || response.status >= 500;
        if (!retryable || attempt >= maxRetries) return response;
        const retryAfter = Number(response.headers.get("retry-after"));
        const delay =
          Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 2000)
            : baseDelay * 2 ** attempt;
        await new Promise((resolve) => setTimeout(resolve, delay));
      } finally {
        if (timer) clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }
  }

  /** Issue a request and decode the JSON body, throwing {@link OrchidApiError} on failure. */
  async json<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const response = await this.request(method, path, options);
    const text = await response.text();
    if (!response.ok) {
      throw new OrchidApiError(response.status, text, `${method} ${path} failed with ${response.status}`);
    }
    if (!text) return undefined as T;
    return JSON.parse(text) as T;
  }

  /** Look up a generated endpoint descriptor by its OpenAPI operationId. */
  endpoint(operationId: string): SDKEndpoint {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) throw new Error(`unknown operationId ${operationId}`);
    return found;
  }

  /** Invoke any operation by operationId, returning the raw {@link Response}. */
  invoke(operationId: string, options: RequestOptions = {}): Promise<Response> {
    const entry = this.endpoint(operationId);
    return this.request(entry.method, entry.path, options);
  }

  /** Invoke any operation by operationId and decode its JSON response. */
  invokeJson<T>(operationId: string, options: RequestOptions = {}): Promise<T> {
    const entry = this.endpoint(operationId);
    return this.json<T>(entry.method, entry.path, options);
  }

  /** Path parameter names declared by an operation's path template. */
  pathParams(operationId: string): string[] {
    return pathParamsOf(this.endpoint(operationId).path);
  }
}
