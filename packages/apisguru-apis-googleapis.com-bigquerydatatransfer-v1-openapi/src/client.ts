/**
 * Zero-dependency TypeScript SDK for the BigQuery Data Transfer API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-bigquerydatatransfer-v1-openapi.json`.
 */
import type {
  CheckValidCredsRequest,
  CheckValidCredsResponse,
  CreateTransferConfigQuery,
  Empty,
  EnrollDataSourcesRequest,
  ListDataSourcesQuery,
  ListDataSourcesResponse,
  ListLocationsQuery,
  ListLocationsResponse,
  ListTransferConfigsQuery,
  ListTransferConfigsResponse,
  ListTransferLogsQuery,
  ListTransferLogsResponse,
  ListTransferRunsQuery,
  ListTransferRunsResponse,
  PatchTransferConfigQuery,
  ScheduleTransferRunsRequest,
  ScheduleTransferRunsResponse,
  StartManualTransferRunsRequest,
  StartManualTransferRunsResponse,
  TransferConfig,
  TransferRun,
  UnenrollDataSourcesRequest,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** A query string value accepted by the transport. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/** Configuration for {@link BigQueryDataTransferClient}. */
export interface BigQueryDataTransferClientOptions {
  /** API root, defaults to `https://bigquerydatatransfer.googleapis.com/`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link BigQueryDataTransferClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key forwarded as the `key` query parameter when no token is available. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class TransferApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TransferApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://bigquerydatatransfer.googleapis.com/";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name for use in a path segment.
 *
 * Resource names legitimately contain `/` separators, so each segment is
 * encoded individually while traversal and control characters are rejected.
 */
export function encodeResourcePath(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n\u0000]/.test(raw)) {
    throw new Error("Path parameter must not contain control characters");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw
    .split("/")
    .map((segment) => {
      if (segment.length === 0) {
        throw new Error("Path parameter must not contain empty segments");
      }
      if (segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter: ${raw}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodeResourcePath(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

/**
 * Normalizes a typed query object into transport-friendly scalar values,
 * dropping unset fields and expanding arrays into repeated parameters.
 */
export function toQuery(input?: object): Record<string, QueryValue> | undefined {
  if (!input) return undefined;
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      out[key] = value.map((item: unknown) => String(item));
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      out[key] = value;
    }
  }
  return out;
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function isRetryable(err: unknown): boolean {
  if (err instanceof TransferApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the BigQuery Data Transfer API v1. */
export class BigQueryDataTransferClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: BigQueryDataTransferClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, QueryValue> = { ...opts.query };
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (!bearer && this.apiKey && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts, bearer);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof TransferApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions, bearer?: string): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string") {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new TransferApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- projects.locations ------------------------------------------------

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(name: string, query?: ListLocationsQuery): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query: toQuery(query),
    });
  }

  // ---- projects.locations.dataSources ------------------------------------

  /** `GET /v1/{parent}/dataSources` - Lists supported data sources and their settings. */
  listDataSources(parent: string, query?: ListDataSourcesQuery): Promise<ListDataSourcesResponse> {
    return this.request<ListDataSourcesResponse>("GET", "/v1/{parent}/dataSources", {
      pathParams: { parent },
      query: toQuery(query),
    });
  }

  /** `POST /v1/{name}:checkValidCreds` - Returns true if valid credentials exist. */
  checkValidCreds(name: string, body?: CheckValidCredsRequest): Promise<CheckValidCredsResponse> {
    return this.request<CheckValidCredsResponse>("POST", "/v1/{name}:checkValidCreds", {
      pathParams: { name },
      body: body ?? {},
    });
  }

  /** `POST /v1/{name}:enrollDataSources` - Enrolls data sources in a user project. */
  enrollDataSources(name: string, body: EnrollDataSourcesRequest): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:enrollDataSources", { pathParams: { name }, body });
  }

  /** `POST /v1/{name}:unenrollDataSources` - Unenrolls data sources from a user project. */
  unenrollDataSources(name: string, body: UnenrollDataSourcesRequest): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:unenrollDataSources", { pathParams: { name }, body });
  }

  // ---- projects.transferConfigs -----------------------------------------

  /** `GET /v1/{parent}/transferConfigs` - Lists transfer configurations. */
  listTransferConfigs(parent: string, query?: ListTransferConfigsQuery): Promise<ListTransferConfigsResponse> {
    return this.request<ListTransferConfigsResponse>("GET", "/v1/{parent}/transferConfigs", {
      pathParams: { parent },
      query: toQuery(query),
    });
  }

  /** `POST /v1/{parent}/transferConfigs` - Creates a new data transfer configuration. */
  createTransferConfig(
    parent: string,
    body: TransferConfig,
    query?: CreateTransferConfigQuery
  ): Promise<TransferConfig> {
    return this.request<TransferConfig>("POST", "/v1/{parent}/transferConfigs", {
      pathParams: { parent },
      body,
      query: toQuery(query),
    });
  }

  /** `PATCH /v1/{name}` - Updates a data transfer configuration. */
  updateTransferConfig(
    name: string,
    body: TransferConfig,
    query?: PatchTransferConfigQuery
  ): Promise<TransferConfig> {
    return this.request<TransferConfig>("PATCH", "/v1/{name}", {
      pathParams: { name },
      body,
      query: toQuery(query),
    });
  }

  /** `POST /v1/{parent}:scheduleRuns` - Creates transfer runs for a time range. */
  scheduleRuns(parent: string, body: ScheduleTransferRunsRequest): Promise<ScheduleTransferRunsResponse> {
    return this.request<ScheduleTransferRunsResponse>("POST", "/v1/{parent}:scheduleRuns", {
      pathParams: { parent },
      body,
    });
  }

  /** `POST /v1/{parent}:startManualRuns` - Starts manual transfer runs. */
  startManualRuns(
    parent: string,
    body: StartManualTransferRunsRequest
  ): Promise<StartManualTransferRunsResponse> {
    return this.request<StartManualTransferRunsResponse>("POST", "/v1/{parent}:startManualRuns", {
      pathParams: { parent },
      body,
    });
  }

  // ---- projects.transferConfigs.runs -------------------------------------

  /** `GET /v1/{parent}/runs` - Returns information about running and completed transfer runs. */
  listTransferRuns(parent: string, query?: ListTransferRunsQuery): Promise<ListTransferRunsResponse> {
    return this.request<ListTransferRunsResponse>("GET", "/v1/{parent}/runs", {
      pathParams: { parent },
      query: toQuery(query),
    });
  }

  /** `GET /v1/{name}` - Returns information about a particular transfer run. */
  getTransferRun(name: string): Promise<TransferRun> {
    return this.request<TransferRun>("GET", "/v1/{name}", { pathParams: { name } });
  }

  /** `DELETE /v1/{name}` - Deletes the specified transfer run. */
  deleteTransferRun(name: string): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name } });
  }

  /** `GET /v1/{parent}/transferLogs` - Returns log messages for a transfer run. */
  listTransferLogs(parent: string, query?: ListTransferLogsQuery): Promise<ListTransferLogsResponse> {
    return this.request<ListTransferLogsResponse>("GET", "/v1/{parent}/transferLogs", {
      pathParams: { parent },
      query: toQuery(query),
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "bigquerydatatransfer.projects.transferConfigs.runs.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "bigquerydatatransfer.projects.transferConfigs.runs.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "bigquerydatatransfer.projects.transferConfigs.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "bigquerydatatransfer.projects.locations.list" },
  {
    method: "POST",
    path: "/v1/{name}:checkValidCreds",
    operationId: "bigquerydatatransfer.projects.locations.dataSources.checkValidCreds",
  },
  {
    method: "POST",
    path: "/v1/{name}:enrollDataSources",
    operationId: "bigquerydatatransfer.projects.locations.enrollDataSources",
  },
  {
    method: "POST",
    path: "/v1/{name}:unenrollDataSources",
    operationId: "bigquerydatatransfer.projects.locations.unenrollDataSources",
  },
  {
    method: "GET",
    path: "/v1/{parent}/dataSources",
    operationId: "bigquerydatatransfer.projects.locations.dataSources.list",
  },
  { method: "GET", path: "/v1/{parent}/runs", operationId: "bigquerydatatransfer.projects.transferConfigs.runs.list" },
  {
    method: "GET",
    path: "/v1/{parent}/transferConfigs",
    operationId: "bigquerydatatransfer.projects.transferConfigs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/transferConfigs",
    operationId: "bigquerydatatransfer.projects.transferConfigs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/transferLogs",
    operationId: "bigquerydatatransfer.projects.transferConfigs.runs.transferLogs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}:scheduleRuns",
    operationId: "bigquerydatatransfer.projects.transferConfigs.scheduleRuns",
  },
  {
    method: "POST",
    path: "/v1/{parent}:startManualRuns",
    operationId: "bigquerydatatransfer.projects.transferConfigs.startManualRuns",
  },
];
