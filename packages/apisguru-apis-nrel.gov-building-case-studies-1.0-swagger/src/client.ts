/**
 * Zero-dependency TypeScript SDK for the NREL High Performance Building
 * Database (`apisguru-apis-nrel.gov-building-case-studies-1.0-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/project.{output_format}", operationId: "project" },
  { method: "GET", path: "/project/{project_id}.{output_format}", operationId: "document" },
];

/** Response serialisation supported by the API. */
export type OutputFormat = "json" | "xml";

/** Every output format supported by the API. */
export const OUTPUT_FORMATS_SUPPORTED: readonly OutputFormat[] = ["json", "xml"];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * Climate region codes documented by the API, mapped to their labels.
 * The API expects the numeric code as a string in the `region` query.
 */
export const CLIMATE_REGIONS: Readonly<Record<string, string>> = {
  "256": "1A: Very Hot - Humid",
  "257": "1B: Very Hot - Dry",
  "258": "2A: Hot - Humid",
  "259": "2B: Hot - Dry",
  "260": "3A: Warm - Humid",
  "261": "3B: Warm - Dry",
  "262": "3C: Warm - Marine",
  "263": "4A: Mixed - Humid",
  "264": "4B: Mixed - Dry",
  "265": "4C: Mixed - Marine",
  "266": "5A: Cool - Humid",
  "267": "5B: Cool - Dry",
  "268": "5C: Cool - Marine",
  "269": "6A: Cold - Humid",
  "270": "6B: Cold - Dry",
  "271": "7: Very Cold",
  "272": "8: Subarctic",
};

/** Parameters accepted by {@link OrchidClient.listProjects} (`GET /project.{output_format}`). */
export interface ProjectListParams {
  /** Response format, defaults to `xml` as declared by the specification. */
  outputFormat?: OutputFormat;
  /** API key, defaults to the client key or `DEMO_KEY`. */
  apiKey?: string;
  /** Free-text search across projects. */
  search?: string;
  /** Portal identifier. */
  portal?: string;
  /** Page number of the result set. */
  page?: number;
  /** City filter. */
  city?: string;
  /** State or province filter, e.g. `CO`. */
  province?: string;
  /** Climate region code, see {@link CLIMATE_REGIONS}. */
  region?: string;
}

/** Parameters accepted by {@link OrchidClient.getProject} (`GET /project/{project_id}.{output_format}`). */
export interface ProjectDetailsParams {
  /** Numeric project identifier. */
  projectId: number;
  /** Response format, defaults to `json` as declared by the specification. */
  outputFormat?: OutputFormat;
  /** API key, defaults to the client key or `DEMO_KEY`. */
  apiKey?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the documented service root. */
  baseUrl?: string;
  /** Optional API key sent as the `api_key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://developer.nrel.gov/api/building-case-studies";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function assertOutputFormat(value: string): OutputFormat {
  if (value === "json" || value === "xml") {
    return value;
  }
  throw new Error(`Unsupported output format: ${value}`);
}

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

function parseBody(text: string, contentType: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const trimmed = text.trim();
  const looksJson =
    contentType.includes("json") || trimmed.startsWith("{") || trimmed.startsWith("[");
  if (!looksJson) {
    return text;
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

function fillPath(template: string, values: Readonly<Record<string, string | number>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

/**
 * Typed client for the High Performance Building Database API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const page = await client.listProjects({ city: "Denver", outputFormat: "json" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.split("/").some((segment) => segment === ".." || segment === ".")) {
      throw new Error("Path traversal blocked");
    }
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const rootPath = baseUrl.pathname.endsWith("/")
      ? baseUrl.pathname.slice(0, -1)
      : baseUrl.pathname;
    if (url.pathname !== rootPath && !url.pathname.startsWith(`${rootPath}/`)) {
      throw new Error("URL path escapes the API root (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /project.{output_format}` — a filterable list of projects.
   */
  async listProjects<T = JsonValue>(
    params: ProjectListParams = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const path = fillPath("/project.{output_format}", {
      output_format: assertOutputFormat(params.outputFormat ?? "xml"),
    });
    return this.request<T>(
      "GET",
      path,
      {
        api_key: params.apiKey ?? this.apiKey ?? "DEMO_KEY",
        search: params.search,
        portal: params.portal,
        page: params.page,
        city: params.city,
        province: params.province,
        region: params.region,
      },
      options
    );
  }

  /**
   * `GET /project/{project_id}.{output_format}` — details for one project.
   */
  async getProject<T = JsonValue>(
    params: ProjectDetailsParams,
    options: RequestOptions = {}
  ): Promise<T> {
    if (!Number.isInteger(params.projectId) || params.projectId <= 0) {
      throw new Error(`Invalid project id: ${params.projectId}`);
    }
    const path = fillPath("/project/{project_id}.{output_format}", {
      project_id: params.projectId,
      output_format: assertOutputFormat(params.outputFormat ?? "json"),
    });
    return this.request<T>(
      "GET",
      path,
      { api_key: params.apiKey ?? this.apiKey ?? "DEMO_KEY" },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, QueryValue>>,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json, application/xml;q=0.9");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const contentType = response.headers.get("Content-Type") ?? "";
        const parsed = parseBody(text, contentType, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
