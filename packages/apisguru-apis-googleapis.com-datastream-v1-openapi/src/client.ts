/**
 * Zero-dependency TypeScript SDK for the Google Cloud Datastream API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-datastream-v1-openapi.json`.
 */
import type {
  CancelOperationRequest,
  ConnectionProfile,
  ConnectionProfilesCreateQuery,
  ConnectionProfilesListQuery,
  DiscoverConnectionProfileRequest,
  DiscoverConnectionProfileResponse,
  Empty,
  FetchStaticIpsQuery,
  FetchStaticIpsResponse,
  GoogleApiQuery,
  ListConnectionProfilesResponse,
  ListLocationsResponse,
  ListOperationsResponse,
  ListPrivateConnectionsResponse,
  ListRoutesResponse,
  ListStreamObjectsResponse,
  ListStreamsResponse,
  LocationsListQuery,
  LookupStreamObjectRequest,
  Operation,
  OperationsListQuery,
  PrivateConnection,
  PrivateConnectionsCreateQuery,
  PrivateConnectionsListQuery,
  ResourceGetQuery,
  Route,
  RoutesCreateQuery,
  RoutesListQuery,
  RunStreamRequest,
  StartBackfillJobRequest,
  StartBackfillJobResponse,
  StopBackfillJobRequest,
  StopBackfillJobResponse,
  Stream,
  StreamDeleteQuery,
  StreamObject,
  StreamPatchQuery,
  StreamObjectsListQuery,
  StreamsCreateQuery,
  StreamsListQuery,
  QueryParams,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link DatastreamClient}. */
export interface DatastreamClientOptions {
  /** API root, defaults to `https://datastream.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. Prefer {@link DatastreamClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async access-token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** API key sent as the `key` query parameter (used when no token is supplied). */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 30000. */
  timeoutMs?: number;
}

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DatastreamApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DatastreamApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://datastream.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google resource name (`projects/p/locations/l/streams/s`) segment
 * by segment while rejecting empty, `.` and `..` segments so a caller can never
 * escape the configured origin.
 */
export function encodeResourceName(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: QueryParams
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
    return encodeResourceName(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Cloud Datastream API v1. */
export class DatastreamClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: DatastreamClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: QueryParams = { ...opts.query };
    if (this.apiKey !== undefined && query.key === undefined) {
      query.key = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        const retryable =
          err instanceof DatastreamApiError ? RETRYABLE_STATUS.has(err.status) : err instanceof Error;
        if (attempt >= this.maxRetries || !retryable) {
          throw err;
        }
        const hinted =
          err instanceof DatastreamApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * 2 ** attempt;
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
    }
    headers.set("Accept", "application/json");
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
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
      const error = new DatastreamApiError(
        `HTTP ${response.status} for ${method} ${url}`,
        response.status,
        parsed
      );
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- streams ------------------------------------------------------------

  /** `DELETE /v1/{name}` - Deletes a stream. */
  deleteStream(name: string, query: StreamDeleteQuery = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}` - Gets details about a stream object. */
  getStreamObject(name: string, query: ResourceGetQuery = {}): Promise<StreamObject> {
    return this.request<StreamObject>("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `PATCH /v1/{name}` - Updates the configuration of a stream. */
  updateStream(name: string, body: Stream, query: StreamPatchQuery = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", "/v1/{name}", { pathParams: { name }, query, body });
  }

  // ---- locations ----------------------------------------------------------

  /** `GET /v1/{name}/locations` - Lists information about the supported locations. */
  listLocations(name: string, query: LocationsListQuery = {}): Promise<ListLocationsResponse> {
    return this.request<ListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query,
    });
  }

  // ---- operations ---------------------------------------------------------

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, query: OperationsListQuery = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>("GET", "/v1/{name}/operations", {
      pathParams: { name },
      query,
    });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(
    name: string,
    body: CancelOperationRequest = {},
    query: GoogleApiQuery = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, query, body });
  }

  // ---- static IPs & stream run --------------------------------------------

  /** `GET /v1/{name}:fetchStaticIps` - Exposes the static IP addresses used by Datastream. */
  fetchStaticIps(name: string, query: FetchStaticIpsQuery = {}): Promise<FetchStaticIpsResponse> {
    return this.request<FetchStaticIpsResponse>("GET", "/v1/{name}:fetchStaticIps", {
      pathParams: { name },
      query,
    });
  }

  /** `POST /v1/{name}:run` - Starts, resumes or recovers a stream with a custom CDC strategy. */
  runStream(name: string, body: RunStreamRequest = {}, query: GoogleApiQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{name}:run", { pathParams: { name }, query, body });
  }

  // ---- stream objects -----------------------------------------------------

  /** `GET /v1/{parent}/objects` - Lists the objects of a specific stream. */
  listStreamObjects(parent: string, query: StreamObjectsListQuery = {}): Promise<ListStreamObjectsResponse> {
    return this.request<ListStreamObjectsResponse>("GET", "/v1/{parent}/objects", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/objects:lookup` - Looks up a stream object by its source object identifier. */
  lookupStreamObject(
    parent: string,
    body: LookupStreamObjectRequest = {},
    query: GoogleApiQuery = {}
  ): Promise<StreamObject> {
    return this.request<StreamObject>("POST", "/v1/{parent}/objects:lookup", {
      pathParams: { parent },
      query,
      body,
    });
  }

  /** `POST /v1/{object}:startBackfillJob` - Starts a backfill job for a stream object. */
  startBackfillJob(
    object: string,
    body: StartBackfillJobRequest = {},
    query: GoogleApiQuery = {}
  ): Promise<StartBackfillJobResponse> {
    return this.request<StartBackfillJobResponse>("POST", "/v1/{object}:startBackfillJob", {
      pathParams: { object },
      query,
      body,
    });
  }

  /** `POST /v1/{object}:stopBackfillJob` - Stops a backfill job for a stream object. */
  stopBackfillJob(
    object: string,
    body: StopBackfillJobRequest = {},
    query: GoogleApiQuery = {}
  ): Promise<StopBackfillJobResponse> {
    return this.request<StopBackfillJobResponse>("POST", "/v1/{object}:stopBackfillJob", {
      pathParams: { object },
      query,
      body,
    });
  }

  // ---- connection profiles ------------------------------------------------

  /** `GET /v1/{parent}/connectionProfiles` - Lists connection profiles. */
  listConnectionProfiles(
    parent: string,
    query: ConnectionProfilesListQuery = {}
  ): Promise<ListConnectionProfilesResponse> {
    return this.request<ListConnectionProfilesResponse>("GET", "/v1/{parent}/connectionProfiles", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/connectionProfiles` - Creates a connection profile. */
  createConnectionProfile(
    parent: string,
    body: ConnectionProfile,
    query: ConnectionProfilesCreateQuery = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/connectionProfiles", {
      pathParams: { parent },
      query,
      body,
    });
  }

  /** `POST /v1/{parent}/connectionProfiles:discover` - Discovers a connection profile's data objects. */
  discoverConnectionProfile(
    parent: string,
    body: DiscoverConnectionProfileRequest = {},
    query: GoogleApiQuery = {}
  ): Promise<DiscoverConnectionProfileResponse> {
    return this.request<DiscoverConnectionProfileResponse>(
      "POST",
      "/v1/{parent}/connectionProfiles:discover",
      { pathParams: { parent }, query, body }
    );
  }

  // ---- private connections & routes ---------------------------------------

  /** `GET /v1/{parent}/privateConnections` - Lists private connectivity configurations. */
  listPrivateConnections(
    parent: string,
    query: PrivateConnectionsListQuery = {}
  ): Promise<ListPrivateConnectionsResponse> {
    return this.request<ListPrivateConnectionsResponse>("GET", "/v1/{parent}/privateConnections", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/privateConnections` - Creates a private connectivity configuration. */
  createPrivateConnection(
    parent: string,
    body: PrivateConnection,
    query: PrivateConnectionsCreateQuery = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/privateConnections", {
      pathParams: { parent },
      query,
      body,
    });
  }

  /** `GET /v1/{parent}/routes` - Lists routes of a private connectivity configuration. */
  listRoutes(parent: string, query: RoutesListQuery = {}): Promise<ListRoutesResponse> {
    return this.request<ListRoutesResponse>("GET", "/v1/{parent}/routes", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/routes` - Creates a route for a private connectivity configuration. */
  createRoute(parent: string, body: Route, query: RoutesCreateQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/routes", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- streams collection -------------------------------------------------

  /** `GET /v1/{parent}/streams` - Lists streams in a project and location. */
  listStreams(parent: string, query: StreamsListQuery = {}): Promise<ListStreamsResponse> {
    return this.request<ListStreamsResponse>("GET", "/v1/{parent}/streams", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/streams` - Creates a stream. */
  createStream(parent: string, body: Stream, query: StreamsCreateQuery = {}): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}/streams", {
      pathParams: { parent },
      query,
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "datastream.projects.locations.streams.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "datastream.projects.locations.streams.objects.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "datastream.projects.locations.streams.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "datastream.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "datastream.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "datastream.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{name}:fetchStaticIps", operationId: "datastream.projects.locations.fetchStaticIps" },
  { method: "POST", path: "/v1/{name}:run", operationId: "datastream.projects.locations.streams.run" },
  {
    method: "POST",
    path: "/v1/{object}:startBackfillJob",
    operationId: "datastream.projects.locations.streams.objects.startBackfillJob",
  },
  {
    method: "POST",
    path: "/v1/{object}:stopBackfillJob",
    operationId: "datastream.projects.locations.streams.objects.stopBackfillJob",
  },
  {
    method: "GET",
    path: "/v1/{parent}/connectionProfiles",
    operationId: "datastream.projects.locations.connectionProfiles.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/connectionProfiles",
    operationId: "datastream.projects.locations.connectionProfiles.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}/connectionProfiles:discover",
    operationId: "datastream.projects.locations.connectionProfiles.discover",
  },
  { method: "GET", path: "/v1/{parent}/objects", operationId: "datastream.projects.locations.streams.objects.list" },
  {
    method: "POST",
    path: "/v1/{parent}/objects:lookup",
    operationId: "datastream.projects.locations.streams.objects.lookup",
  },
  {
    method: "GET",
    path: "/v1/{parent}/privateConnections",
    operationId: "datastream.projects.locations.privateConnections.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/privateConnections",
    operationId: "datastream.projects.locations.privateConnections.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/routes",
    operationId: "datastream.projects.locations.privateConnections.routes.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/routes",
    operationId: "datastream.projects.locations.privateConnections.routes.create",
  },
  { method: "GET", path: "/v1/{parent}/streams", operationId: "datastream.projects.locations.streams.list" },
  { method: "POST", path: "/v1/{parent}/streams", operationId: "datastream.projects.locations.streams.create" },
];
