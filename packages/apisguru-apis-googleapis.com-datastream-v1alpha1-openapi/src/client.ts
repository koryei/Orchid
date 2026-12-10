/**
 * Zero-dependency TypeScript SDK for the Datastream API
 * (`apisguru-apis-googleapis.com-datastream-v1alpha1-openapi`).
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
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "datastream.projects.locations.streams.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "datastream.projects.locations.streams.objects.get" },
  { method: "PATCH", path: "/v1alpha1/{name}", operationId: "datastream.projects.locations.streams.patch" },
  { method: "GET", path: "/v1alpha1/{name}/locations", operationId: "datastream.projects.locations.list" },
  { method: "GET", path: "/v1alpha1/{name}/operations", operationId: "datastream.projects.locations.operations.list" },
  { method: "POST", path: "/v1alpha1/{name}:cancel", operationId: "datastream.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1alpha1/{name}:fetchStaticIps", operationId: "datastream.projects.locations.fetchStaticIps" },
  { method: "POST", path: "/v1alpha1/{object}:startBackfillJob", operationId: "datastream.projects.locations.streams.objects.startBackfillJob" },
  { method: "POST", path: "/v1alpha1/{object}:stopBackfillJob", operationId: "datastream.projects.locations.streams.objects.stopBackfillJob" },
  { method: "GET", path: "/v1alpha1/{parent}/connectionProfiles", operationId: "datastream.projects.locations.connectionProfiles.list" },
  { method: "POST", path: "/v1alpha1/{parent}/connectionProfiles", operationId: "datastream.projects.locations.connectionProfiles.create" },
  { method: "POST", path: "/v1alpha1/{parent}/connectionProfiles:discover", operationId: "datastream.projects.locations.connectionProfiles.discover" },
  { method: "GET", path: "/v1alpha1/{parent}/objects", operationId: "datastream.projects.locations.streams.objects.list" },
  { method: "GET", path: "/v1alpha1/{parent}/privateConnections", operationId: "datastream.projects.locations.privateConnections.list" },
  { method: "POST", path: "/v1alpha1/{parent}/privateConnections", operationId: "datastream.projects.locations.privateConnections.create" },
  { method: "GET", path: "/v1alpha1/{parent}/routes", operationId: "datastream.projects.locations.privateConnections.routes.list" },
  { method: "POST", path: "/v1alpha1/{parent}/routes", operationId: "datastream.projects.locations.privateConnections.routes.create" },
  { method: "GET", path: "/v1alpha1/{parent}/streams", operationId: "datastream.projects.locations.streams.list" },
  { method: "POST", path: "/v1alpha1/{parent}/streams", operationId: "datastream.projects.locations.streams.create" },
  { method: "POST", path: "/v1alpha1/{stream}:fetchErrors", operationId: "datastream.projects.locations.streams.fetchErrors" },
];

/** Arbitrary JSON object exchanged with the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query parameters that every Google API operation accepts. */
export interface CommonQuery {
  /** V1 error format. */
  readonly "$.xgafv"?: "1" | "2";
  /** OAuth access token. */
  readonly access_token?: string;
  /** Data format for response. */
  readonly alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  readonly prettyPrint?: boolean;
  /** Arbitrary string available for quota purposes. */
  readonly quotaUser?: string;
  /** Upload protocol for media (e.g. "raw", "multipart"). */
  readonly upload_protocol?: string;
  /** Legacy upload protocol for media (e.g. "media", "multipart"). */
  readonly uploadType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx and network failures (default 2). */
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

/** The `Status` error model of the API. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly JsonObject[];
}

/** A long-running operation. */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly done?: boolean;
  readonly metadata?: JsonObject;
  readonly response?: JsonObject;
  readonly error?: Status;
}

/** A Google Cloud location. */
export interface Location extends JsonObject {
  readonly name?: string;
  readonly locationId?: string;
  readonly displayName?: string;
  readonly labels?: Record<string, string>;
}

/** Common pagination envelope. */
export interface PagedResponse {
  readonly nextPageToken?: string;
  readonly unreachable?: readonly string[];
}

export interface ListLocationsResponse extends PagedResponse {
  readonly locations?: readonly Location[];
}

export interface ListOperationsResponse extends PagedResponse {
  readonly operations?: readonly Operation[];
}

export interface FetchStaticIpsResponse extends PagedResponse {
  readonly staticIps?: readonly string[];
}

/** A datastream Stream resource. */
export interface Stream extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly state?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly labels?: Record<string, string>;
}

/** A specific stream object (for example one database table). */
export interface StreamObject extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
}

/** A connection profile resource. */
export interface ConnectionProfile extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly labels?: Record<string, string>;
}

/** A private connectivity configuration. */
export interface PrivateConnection extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly state?: string;
}

/** A route of a private connection. */
export interface Route extends JsonObject {
  readonly name?: string;
  readonly displayName?: string;
  readonly destinationAddress?: string;
  readonly destinationPort?: number;
}

export interface ListStreamsResponse extends PagedResponse {
  readonly streams?: readonly Stream[];
}

export interface ListStreamObjectsResponse extends PagedResponse {
  readonly streamObjects?: readonly StreamObject[];
}

export interface ListConnectionProfilesResponse extends PagedResponse {
  readonly connectionProfiles?: readonly ConnectionProfile[];
}

export interface ListPrivateConnectionsResponse extends PagedResponse {
  readonly privateConnections?: readonly PrivateConnection[];
}

export interface ListRoutesResponse extends PagedResponse {
  readonly routes?: readonly Route[];
}

export interface StartBackfillJobResponse extends JsonObject {
  readonly object?: StreamObject;
}

export interface StopBackfillJobResponse extends JsonObject {
  readonly object?: StreamObject;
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

const DEFAULT_BASE_URL = "https://datastream.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === ".." || segment === ".") {
        throw new Error("Path traversal segment rejected");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function toQueryValue(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.map((item: unknown) => String(item)).join(",");
  }
  return undefined;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/**
 * Typed client for the Datastream API.
 *
 * @example
 * const client = new OrchidClient();
 * const streams = await client.listStreams({ parent: "projects/p/locations/us-east1" });
 */
export class OrchidClient {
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

  /** Build a same-origin URL for a path template, filling path parameters. */
  buildUrl(template: string, pathParams: Record<string, string> = {}, query: object = {}): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const filled = template.replace(/\{([^}]+)\}/g, (_match: string, rawKey: string) => {
      const value = pathParams[rawKey];
      if (value === undefined || value === "") {
        throw new Error(`Missing path parameter: ${rawKey}`);
      }
      return encodePathValue(value);
    });
    const url = new URL(`${base}${filled}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      const encoded = toQueryValue(value);
      if (encoded !== undefined && encoded !== "") {
        url.searchParams.set(key, encoded);
      }
    }
    return url;
  }

  /** `DELETE /v1alpha1/{name}` — delete a stream. */
  async deleteStream(
    params: { name: string; requestId?: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { name, ...query } = params;
    return this.request<Operation>("DELETE", "/v1alpha1/{name}", { name }, query, undefined, options);
  }

  /** `GET /v1alpha1/{name}` — get details about a stream object. */
  async getStreamObject(
    params: { name: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<StreamObject> {
    const { name, ...query } = params;
    return this.request<StreamObject>("GET", "/v1alpha1/{name}", { name }, query, undefined, options);
  }

  /** `PATCH /v1alpha1/{name}` — update the configuration of a stream. */
  async updateStream(
    params: {
      name: string;
      force?: boolean;
      requestId?: string;
      updateMask?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { name, body, ...query } = params;
    return this.request<Operation>("PATCH", "/v1alpha1/{name}", { name }, query, body, options);
  }

  /** `GET /v1alpha1/{name}/locations` — list supported locations. */
  async listLocations(
    params: { name: string; filter?: string; pageSize?: number; pageToken?: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListLocationsResponse> {
    const { name, ...query } = params;
    return this.request<ListLocationsResponse>("GET", "/v1alpha1/{name}/locations", { name }, query, undefined, options);
  }

  /** `GET /v1alpha1/{name}/operations` — list operations for a parent resource. */
  async listOperations(
    params: { name: string; filter?: string; pageSize?: number; pageToken?: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    const { name, ...query } = params;
    return this.request<ListOperationsResponse>("GET", "/v1alpha1/{name}/operations", { name }, query, undefined, options);
  }

  /** `POST /v1alpha1/{name}:cancel` — cancel a long-running operation. */
  async cancelOperation(
    params: { name: string; body?: JsonObject } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { name, body, ...query } = params;
    return this.request<JsonObject>("POST", "/v1alpha1/{name}:cancel", { name }, query, body, options);
  }

  /** `GET /v1alpha1/{name}:fetchStaticIps` — static IP addresses used by Datastream. */
  async fetchStaticIps(
    params: { name: string; pageSize?: number; pageToken?: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<FetchStaticIpsResponse> {
    const { name, ...query } = params;
    return this.request<FetchStaticIpsResponse>(
      "GET",
      "/v1alpha1/{name}:fetchStaticIps",
      { name },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{object}:startBackfillJob` — start a backfill job for a stream object. */
  async startBackfillJob(
    params: { object: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<StartBackfillJobResponse> {
    const { object, ...query } = params;
    return this.request<StartBackfillJobResponse>(
      "POST",
      "/v1alpha1/{object}:startBackfillJob",
      { object },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{object}:stopBackfillJob` — stop a backfill job for a stream object. */
  async stopBackfillJob(
    params: { object: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<StopBackfillJobResponse> {
    const { object, ...query } = params;
    return this.request<StopBackfillJobResponse>(
      "POST",
      "/v1alpha1/{object}:stopBackfillJob",
      { object },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1alpha1/{parent}/connectionProfiles` — list connection profiles. */
  async listConnectionProfiles(
    params: {
      parent: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListConnectionProfilesResponse> {
    const { parent, ...query } = params;
    return this.request<ListConnectionProfilesResponse>(
      "GET",
      "/v1alpha1/{parent}/connectionProfiles",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/connectionProfiles` — create a connection profile. */
  async createConnectionProfile(
    params: {
      parent: string;
      connectionProfileId?: string;
      requestId?: string;
      body?: JsonObject;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { parent, body, ...query } = params;
    return this.request<Operation>(
      "POST",
      "/v1alpha1/{parent}/connectionProfiles",
      { parent },
      query,
      body,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/connectionProfiles:discover` — discover a connection profile. */
  async discoverConnectionProfile(
    params: { parent: string; body?: JsonObject } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const { parent, body, ...query } = params;
    return this.request<JsonObject>(
      "POST",
      "/v1alpha1/{parent}/connectionProfiles:discover",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1alpha1/{parent}/objects` — list the objects of a stream. */
  async listStreamObjects(
    params: { parent: string; pageSize?: number; pageToken?: string } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListStreamObjectsResponse> {
    const { parent, ...query } = params;
    return this.request<ListStreamObjectsResponse>(
      "GET",
      "/v1alpha1/{parent}/objects",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `GET /v1alpha1/{parent}/privateConnections` — list private connections. */
  async listPrivateConnections(
    params: {
      parent: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListPrivateConnectionsResponse> {
    const { parent, ...query } = params;
    return this.request<ListPrivateConnectionsResponse>(
      "GET",
      "/v1alpha1/{parent}/privateConnections",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/privateConnections` — create a private connection. */
  async createPrivateConnection(
    params: {
      parent: string;
      privateConnectionId?: string;
      requestId?: string;
      body?: JsonObject;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { parent, body, ...query } = params;
    return this.request<Operation>(
      "POST",
      "/v1alpha1/{parent}/privateConnections",
      { parent },
      query,
      body,
      options
    );
  }

  /** `GET /v1alpha1/{parent}/routes` — list routes of a private connection. */
  async listRoutes(
    params: {
      parent: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListRoutesResponse> {
    const { parent, ...query } = params;
    return this.request<ListRoutesResponse>(
      "GET",
      "/v1alpha1/{parent}/routes",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/routes` — create a route for a private connection. */
  async createRoute(
    params: { parent: string; requestId?: string; routeId?: string; body?: JsonObject } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { parent, body, ...query } = params;
    return this.request<Operation>("POST", "/v1alpha1/{parent}/routes", { parent }, query, body, options);
  }

  /** `GET /v1alpha1/{parent}/streams` — list streams. */
  async listStreams(
    params: {
      parent: string;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<ListStreamsResponse> {
    const { parent, ...query } = params;
    return this.request<ListStreamsResponse>(
      "GET",
      "/v1alpha1/{parent}/streams",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1alpha1/{parent}/streams` — create a stream. */
  async createStream(
    params: {
      parent: string;
      force?: boolean;
      requestId?: string;
      streamId?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { parent, body, ...query } = params;
    return this.request<Operation>("POST", "/v1alpha1/{parent}/streams", { parent }, query, body, options);
  }

  /** `POST /v1alpha1/{stream}:fetchErrors` — fetch errors associated with a stream. */
  async fetchErrors(
    params: { stream: string; body?: JsonObject } & CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const { stream, body, ...query } = params;
    return this.request<Operation>("POST", "/v1alpha1/{stream}:fetchErrors", { stream }, query, body, options);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
    const hasBody = body !== undefined && body !== null;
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
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (hasBody) {
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed: unknown = text.length === 0 ? undefined : parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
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
