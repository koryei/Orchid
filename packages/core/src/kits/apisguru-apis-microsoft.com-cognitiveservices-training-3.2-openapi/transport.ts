/**
 * Training API request pipeline shared by the SDK client and its hardened
 * subclass: origin-locked URL building, header validation, timeouts, abort
 * forwarding and retry with backoff.
 *
 * Uses only Web Standards: fetch, URL, Headers, FormData, Blob and
 * AbortController.
 */

/** Minimal fetch signature the client depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Query-string parameter bag. */
export type QueryRecord = Record<string, QueryValue>;

/** Binary payload accepted by the image upload endpoints. */
export type BinaryPayload = Blob | ArrayBuffer | Uint8Array | string;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for the training client. */
export interface TrainingClientConfig {
  baseUrl?: string;
  apiKey?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** One OpenAPI operation exposed by the SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options of one low-level call. */
export interface CallOptions extends RequestOptions {
  query?: QueryRecord;
  body?: unknown;
  form?: FormData;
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

/** Statuses worth retrying: throttling plus transient gateway failures. */
export const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

/** Attaches a query bag to per-call options. */
export function queryOptions(options: RequestOptions, query: QueryRecord = {}): CallOptions {
  return { ...options, query };
}

/** Normalises a binary payload to a Blob for multipart uploads. */
export function toBlob(data: BinaryPayload): Blob {
  if (data instanceof Blob) {
    return data;
  }
  return new Blob([data instanceof Uint8Array ? new Uint8Array(data) : data]);
}

function header(name: string, value: string): [string, string] {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return [name, value];
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function abortError(): Error {
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

/** Fill a path template's `{param}` slots from a name map, percent-encoded. */
export function fillPath(template: string, params: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => encodeURIComponent(params[name] ?? ""));
}

/** Base transport: credentials, origin lock and the retry loop. */
export class TrainingTransport {
  readonly baseUrl: string;
  private readonly key: string | undefined;
  private readonly extra: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: TrainingClientConfig = {}, defaultBaseUrl = "") {
    this.baseUrl = options.baseUrl ?? defaultBaseUrl;
    this.key = options.apiKey;
    this.extra = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryRecord): URL {
    const base = this.baseUrl.replace(/\/$/, "");
    const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const text = Array.isArray(value)
        ? value.join(",")
        : value === undefined || value === null || value === ""
          ? undefined
          : String(value);
      if (text !== undefined) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Hook for subclasses that harden or rewrite call options. */
  protected prepare(options: CallOptions): CallOptions {
    return options;
  }

  /** Executes one HTTP call, retrying transient failures with backoff. */
  protected async request<T>(
    method: string,
    template: string,
    params: Readonly<Record<string, string>>,
    rawOptions: CallOptions
  ): Promise<T> {
    const options = this.prepare(rawOptions);
    if (options.signal?.aborted) {
      throw abortError();
    }
    const path = fillPath(template, params);
    const url = this.buildUrl(path, options.query);
    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.extra)) {
          headers.set(...header(name, value));
        }
        if (this.key !== undefined) {
          headers.set(...header("Training-Key", this.key));
        }
        headers.set("Accept", "application/json");

        let payload: BodyInit | undefined = options.form;
        if (payload === undefined && options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = text || undefined;
        if (text) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError("Malformed JSON response", 200, text);
            }
          }
        }

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          const after = Number(response.headers.get("Retry-After") ?? 0);
          await sleep(after > 0 ? Math.min(after * 1000, 2000) : this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (options.signal?.aborted) {
          throw error;
        }
        if (error instanceof ApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
  }
}
