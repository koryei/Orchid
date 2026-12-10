/**
 * Zero-dependency TypeScript SDK for the Georg georeferencing API
 * (`apisguru-apis-nrm.se-georg-2.1-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `FormData`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/autocomplete", operationId: "autoComplete" },
  { method: "GET", path: "/coordinates", operationId: "searchCoordinates" },
  { method: "GET", path: "/reverse", operationId: "getReverseGeoCode" },
  { method: "GET", path: "/search", operationId: "search" },
  { method: "POST", path: "/upload", operationId: "uploadFile" },
];

/** Any value that can travel through a JSON response body. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters shared by `GET /search` and `GET /autocomplete`. */
export interface SearchParams {
  /** Free-text query, e.g. a locality or a taxon name. */
  readonly text?: string;
  /** Comma separated data sources to restrict the query to. */
  readonly sources?: string;
  /** Comma separated layers to restrict the query to. */
  readonly layers?: string;
  /** ISO country code filter, e.g. `SE`. */
  readonly countryCode?: string;
  /** Maximum number of hits requested from the service. */
  readonly size?: number;
}

/** Parameters accepted by `GET /autocomplete`. */
export type AutocompleteParams = SearchParams;

/** Parameters accepted by `GET /coordinates`. */
export interface CoordinatesParams {
  /** Coordinates in any of the forms understood by the service, e.g. `lat,lon`. */
  readonly coordinates?: string;
}

/** Parameters accepted by `GET /reverse`. */
export interface ReverseParams {
  /** Latitude in decimal degrees. */
  readonly lat?: number;
  /** Longitude in decimal degrees. */
  readonly lng?: number;
}

/** Parameters accepted by `POST /upload`. */
export interface UploadParams {
  /** Upload variant understood by the service. */
  readonly type?: string;
  /** Ready-made multipart payload; wins over `file`. */
  readonly form?: FormData;
  /** CSV file payload sent as the `file` part. */
  readonly file?: Blob;
  /** File name attached to `file`. */
  readonly fileName?: string;
}

/** Constructor options for {@link GeorgClient}. */
export interface ClientOptions {
  /** API root, defaults to the `/api/` server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: JsonValue;

  constructor(message: string, status: number, body: JsonValue) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://georg.nrm.se/api";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): JsonValue {
  if (text.trim().length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as JsonValue;
  } catch {
    return text;
  }
}

function toQuery(params: object): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  const entries = Object.entries(params as Record<string, unknown>);
  for (const [key, value] of entries) {
    if (typeof value === "string" && value.length > 0) {
      out[key] = value;
    } else if (typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

interface SendInit {
  readonly body?: FormData;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Georg georeferencing API.
 *
 * @example
 * const client = new GeorgClient();
 * const hits = await client.search({ text: "Stockholm", size: 5 });
 */
export class GeorgClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: object = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const lowered = relative.toLowerCase();
    if (lowered.includes("..") || lowered.includes("%2e")) {
      throw new Error("Path traversal is not allowed");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(toQuery(query))) {
      url.searchParams.set(key, String(value));
    }
    return url;
  }

  /** `GET /autocomplete` — search suggestions for a free-text query. */
  autocomplete(params: AutocompleteParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/autocomplete", params, { signal: options.signal });
  }

  /** `GET /coordinates` — resolve coordinates given in different formats. */
  searchCoordinates(params: CoordinatesParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/coordinates", params, { signal: options.signal });
  }

  /** `GET /reverse` — reverse geocode a latitude/longitude pair. */
  reverseGeocode(params: ReverseParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/reverse", params, { signal: options.signal });
  }

  /** `GET /search` — geocode a free-text query. */
  search(params: SearchParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    return this.send("GET", "/search", params, { signal: options.signal });
  }

  /** `POST /upload` — upload a CSV file with at least the `Id` and `SourceLocality` columns. */
  uploadFile(params: UploadParams = {}, options: RequestOptions = {}): Promise<JsonValue> {
    let form = params.form;
    if (!form) {
      form = new FormData();
      if (params.file) {
        form.append("file", params.file, params.fileName ?? "upload.csv");
      }
    }
    return this.send("POST", "/upload", { type: params.type }, { body: form, signal: options.signal });
  }

  private async send(method: string, path: string, query: object, init: SendInit): Promise<JsonValue> {
    const url = this.buildUrl(path, query);
    let attempt = 0;
    let lastError: unknown = null;

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (init.signal) {
        if (init.signal.aborted) {
          controller.abort();
        } else {
          init.signal.addEventListener("abort", onAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: init.body,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        attempt += 1;
        await sleep(this.baseDelayMs * attempt);
      } finally {
        clearTimeout(timer);
        init.signal?.removeEventListener("abort", onAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * attempt;
  }
}

/** Convenience factory mirroring `new GeorgClient(options)`. */
export function createClient(options: ClientOptions = {}): GeorgClient {
  return new GeorgClient(options);
}
