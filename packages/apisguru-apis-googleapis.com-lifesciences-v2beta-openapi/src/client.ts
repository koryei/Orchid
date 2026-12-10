/**
 * Zero-dependency TypeScript SDK for the Cloud Life Sciences API
 * (`apisguru-apis-googleapis.com-lifesciences-v2beta-openapi`).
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
  {
    method: "GET",
    path: "/v2beta/{name}",
    operationId: "lifesciences.projects.locations.operations.get",
  },
  {
    method: "GET",
    path: "/v2beta/{name}/locations",
    operationId: "lifesciences.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v2beta/{name}/operations",
    operationId: "lifesciences.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v2beta/{name}:cancel",
    operationId: "lifesciences.projects.locations.operations.cancel",
  },
  {
    method: "POST",
    path: "/v2beta/{parent}/pipelines:run",
    operationId: "lifesciences.projects.locations.pipelines.run",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object exchanged with the API. */
export type JsonObject = Record<string, unknown>;

/** Error model used by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation returned by the API. */
export interface Operation {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** A Google Cloud location resource. */
export interface Location {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
  readonly metadata?: JsonObject;
}

/** Response of `GET /v2beta/{name}/locations`. */
export interface ListLocationsResponse {
  readonly locations?: readonly Location[];
  readonly nextPageToken?: string;
}

/** Response of `GET /v2beta/{name}/operations`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** Generic empty message returned by mutating operations. */
export type EmptyResponse = JsonObject;

/** Body of `POST /v2beta/{name}:cancel`. */
export type CancelOperationRequest = JsonObject;

/** A pipeline action, expressed as a Docker container invocation. */
export interface Action {
  readonly imageUri?: string;
  readonly commands?: readonly string[];
  readonly entrypoint?: string;
  readonly environment?: Record<string, string>;
  readonly labels?: Record<string, string>;
  readonly timeout?: string;
  readonly [key: string]: unknown;
}

/** The series of actions that make up a pipeline. */
export interface Pipeline {
  readonly actions?: readonly Action[];
  readonly environment?: Record<string, string>;
  readonly resources?: JsonObject;
  readonly timeout?: string;
  readonly [key: string]: unknown;
}

/** Body of `POST /v2beta/{parent}/pipelines:run`. */
export interface RunPipelineRequest {
  readonly pipeline?: Pipeline;
  readonly labels?: Record<string, string>;
  readonly pubSubTopic?: string;
  readonly [key: string]: unknown;
}

/** Standard Google API query parameters shared by every endpoint. */
export interface CommonParams {
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
  xgafv?: "1" | "2";
}

/** Query parameters of `GET /v2beta/{name}/locations`. */
export interface ListLocationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters of `GET /v2beta/{name}/operations`. */
export interface ListOperationsParams extends CommonParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional OAuth access token sent as a bearer header. */
  accessToken?: string;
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
  signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://lifesciences.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

const QUERY_KEYS: Readonly<Record<string, string>> = {
  accessToken: "access_token",
  alt: "alt",
  callback: "callback",
  fields: "fields",
  filter: "filter",
  key: "key",
  oauthToken: "oauth_token",
  pageSize: "pageSize",
  pageToken: "pageToken",
  prettyPrint: "prettyPrint",
  quotaUser: "quotaUser",
  uploadProtocol: "upload_protocol",
  uploadType: "uploadType",
  xgafv: "$.xgafv",
};

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") {
      throw new Error("Path traversal blocked");
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function sleep(ms: number): Promise<void> {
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

/**
 * Typed client for the Cloud Life Sciences API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const locations = await client.listLocations("projects/demo-project");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiKey: string | undefined;
  readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a path template such as `/v2beta/{name}/operations`. */
  expandPath(template: string, pathParams: Readonly<Record<string, string>>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Readonly<Record<string, QueryValue>> = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v2beta/{name}` — get the latest state of a long-running operation. */
  async getOperation(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>("GET", "/v2beta/{name}", { name }, undefined, params, options);
  }

  /** `GET /v2beta/{name}/locations` — list supported locations. */
  async listLocations(
    name: string,
    params: ListLocationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.send<ListLocationsResponse>(
      "GET",
      "/v2beta/{name}/locations",
      { name },
      undefined,
      params,
      options
    );
  }

  /** `GET /v2beta/{name}/operations` — list operations matching a filter. */
  async listOperations(
    name: string,
    params: ListOperationsParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.send<ListOperationsResponse>(
      "GET",
      "/v2beta/{name}/operations",
      { name },
      undefined,
      params,
      options
    );
  }

  /** `POST /v2beta/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<EmptyResponse> {
    return this.send<EmptyResponse>(
      "POST",
      "/v2beta/{name}:cancel",
      { name },
      body,
      params,
      options
    );
  }

  /** `POST /v2beta/{parent}/pipelines:run` — run a pipeline. */
  async runPipeline(
    parent: string,
    body: RunPipelineRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.send<Operation>(
      "POST",
      "/v2beta/{parent}/pipelines:run",
      { parent },
      body,
      params,
      options
    );
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    body: unknown,
    params: CommonParams,
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = {};
    for (const [key, wireName] of Object.entries(QUERY_KEYS)) {
      const value = (params as Record<string, QueryValue>)[key];
      if (value !== undefined) {
        query[wireName] = value;
      }
    }
    if (query.key === undefined && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const path = this.expandPath(template, pathParams);
    const url = this.buildUrl(path, query);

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
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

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
