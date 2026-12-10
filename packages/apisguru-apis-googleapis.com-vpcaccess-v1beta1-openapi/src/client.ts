/**
 * Zero-dependency TypeScript SDK for the Serverless VPC Access API
 * (`apisguru-apis-googleapis.com-vpcaccess-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "vpcaccess.projects.locations.connectors.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "vpcaccess.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "vpcaccess.projects.locations.connectors.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "vpcaccess.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "vpcaccess.projects.locations.operations.list" },
  { method: "GET", path: "/v1beta1/{parent}/connectors", operationId: "vpcaccess.projects.locations.connectors.list" },
  { method: "POST", path: "/v1beta1/{parent}/connectors", operationId: "vpcaccess.projects.locations.connectors.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Parameters shared by every method of the Google API surface. */
export interface CommonQuery {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

/** Query parameters accepted by `connectors.list`. */
export interface ConnectorListParams extends CommonQuery {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters accepted by `connectors.create`. */
export interface ConnectorCreateParams extends CommonQuery {
  connectorId?: string;
}

/** Query parameters accepted by `connectors.patch`. */
export interface ConnectorPatchParams extends CommonQuery {
  updateMask?: string;
}

/** Query parameters accepted by `locations.list`. */
export interface LocationListParams extends CommonQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters accepted by `operations.list`. */
export interface OperationListParams extends CommonQuery {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** The `Status` error model carried by failed long-running operations. */
export interface Status {
  code?: number;
  message?: string;
  details?: Record<string, unknown>[];
}

/** A long-running operation returned by mutating connector calls. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Subnet housing a connector. */
export interface Subnet {
  name?: string;
  projectId?: string;
}

/** Lifecycle state of a connector. */
export type ConnectorState = "STATE_UNSPECIFIED" | "READY" | "CREATING" | "DELETING" | "ERROR" | "UPDATING";

/** Definition of a Serverless VPC Access connector. */
export interface Connector {
  name?: string;
  network?: string;
  ipCidrRange?: string;
  state?: ConnectorState;
  minThroughput?: number;
  maxThroughput?: number;
  connectedProjects?: string[];
  subnet?: Subnet;
  machineType?: string;
  minInstances?: number;
  maxInstances?: number;
  createTime?: string;
  lastRestartTime?: string;
}

/** Response of `connectors.list`. */
export interface ListConnectorsResponse {
  connectors?: Connector[];
  nextPageToken?: string;
}

/** A Google Cloud location. */
export interface Location {
  name?: string;
  locationId?: string;
  displayName?: string;
  labels?: Record<string, string>;
  metadata?: Record<string, unknown>;
}

/** Response of `locations.list`. */
export interface ListLocationsResponse {
  locations?: Location[];
  nextPageToken?: string;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  operations?: Operation[];
  nextPageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth access token sent as a `Bearer` authorization header. */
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

const DEFAULT_BASE_URL = "https://vpcaccess.googleapis.com";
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

/** Percent-encode a resource name while preserving its `/` hierarchy separators. */
export function encodePathParam(value: string): string {
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Invalid path segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/** Fill `{placeholder}` slots of an OpenAPI path template. */
export function fillPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

/** Drop empty query values and keep the wire representation of the rest. */
export function toQuery(params: object | undefined): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  if (!params) {
    return out;
  }
  for (const [key, value] of Object.entries(params) as [string, QueryValue][]) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Serverless VPC Access API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.GOOGLE_API_KEY });
 * const connectors = await client.listConnectors("projects/demo/locations/us-central1");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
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

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = fillPath(pathTemplate, pathParams);
    const url = new URL(`${base}${relative.startsWith("/") ? relative : `/${relative}`}`);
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

  /** `DELETE /v1beta1/{name}` — deletes a Serverless VPC Access connector. */
  async deleteConnector(name: string, params: CommonQuery = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1beta1/{name}", { name }, this.withKey(params), undefined, options);
  }

  /** `GET /v1beta1/{name}` — gets the latest state of a long-running operation. */
  async getOperation(name: string, params: CommonQuery = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta1/{name}", { name }, this.withKey(params), undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — updates a connector, returning an operation. */
  async patchConnector(
    name: string,
    body: Connector,
    params: ConnectorPatchParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1beta1/{name}", { name }, this.withKey(params), body, options);
  }

  /** `GET /v1beta1/{name}/locations` — lists supported locations. */
  async listLocations(
    name: string,
    params: LocationListParams = {},
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>(
      "GET",
      "/v1beta1/{name}/locations",
      { name },
      this.withKey(params),
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{name}/operations` — lists operations for a parent resource. */
  async listOperations(
    name: string,
    params: OperationListParams = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1beta1/{name}/operations",
      { name },
      this.withKey(params),
      undefined,
      options
    );
  }

  /** `GET /v1beta1/{parent}/connectors` — lists connectors of a project and location. */
  async listConnectors(
    parent: string,
    params: ConnectorListParams = {},
    options: RequestOptions = {}
  ): Promise<ListConnectorsResponse> {
    return this.request<ListConnectorsResponse>(
      "GET",
      "/v1beta1/{parent}/connectors",
      { parent },
      this.withKey(params),
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{parent}/connectors` — creates a connector, returning an operation. */
  async createConnector(
    parent: string,
    body: Connector,
    params: ConnectorCreateParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta1/{parent}/connectors",
      { parent },
      this.withKey(params),
      body,
      options
    );
  }

  private withKey<T extends CommonQuery>(params: T): T {
    if (this.apiKey === undefined || params.key !== undefined) {
      return params;
    }
    return { ...params, key: this.apiKey };
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Readonly<Record<string, string>>,
    query: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, toQuery(query));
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
