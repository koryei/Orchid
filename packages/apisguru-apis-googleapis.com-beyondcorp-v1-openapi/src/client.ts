/**
 * Zero-dependency TypeScript SDK for the Google Cloud BeyondCorp API v1.
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `URLSearchParams`,
 * `Headers` and `AbortController`. No runtime npm dependencies.
 *
 * {@link SDK_ENDPOINTS} declares 100% of the `(METHOD, path)` pairs found in
 * `specs/valid/apisguru-apis-googleapis.com-beyondcorp-v1-openapi.json`.
 */
import type {
  AppGateway,
  Empty,
  GoogleCloudBeyondcorpAppconnectionsV1AppConnection,
  GoogleCloudBeyondcorpAppconnectionsV1ListAppConnectionsResponse,
  GoogleCloudBeyondcorpAppconnectionsV1ResolveAppConnectionsResponse,
  GoogleCloudBeyondcorpAppconnectorsV1AppConnector,
  GoogleCloudBeyondcorpAppconnectorsV1ListAppConnectorsResponse,
  GoogleCloudBeyondcorpAppconnectorsV1ReportStatusRequest,
  GoogleCloudBeyondcorpAppconnectorsV1ResolveInstanceConfigResponse,
  GoogleCloudLocationListLocationsResponse,
  GoogleIamV1Policy,
  GoogleIamV1SetIamPolicyRequest,
  GoogleIamV1TestIamPermissionsRequest,
  GoogleIamV1TestIamPermissionsResponse,
  GoogleLongrunningCancelOperationRequest,
  GoogleLongrunningListOperationsResponse,
  GoogleLongrunningOperation,
  ListAppGatewaysResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Scalar query parameter values accepted by the transport. */
export type QueryValue = string | number | boolean | undefined;

/** Query string parameters, keyed exactly as the OpenAPI document names them. */
export type QueryParams = Record<string, QueryValue>;

/** Configuration accepted by {@link BeyondCorpClient}. */
export interface BeyondCorpClientOptions {
  /** API root, defaults to `https://beyondcorp.googleapis.com`. */
  baseUrl?: string;
  /** Static OAuth 2.0 access token. */
  token?: string;
  /** Async token supplier, invoked before every request (refresh-friendly). */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation, defaults to `globalThis.fetch`. */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Per-call transport options. */
export interface RequestOptions {
  /** Values substituted into `{placeholder}` path segments. */
  pathParams?: Record<string, string>;
  /** Query string parameters. */
  query?: QueryParams;
  /** JSON-serialisable request body. */
  body?: unknown;
  /** Additional headers for this call only. */
  headers?: Record<string, string>;
}

/** Error raised for any non-2xx response or transport failure. */
export class BeyondCorpApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  /** Server-hinted delay before retrying, when a `Retry-After` header was present. */
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "BeyondCorpApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://beyondcorp.googleapis.com";

function rejectControlChars(value: string, what: string): string {
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Refusing to use a ${what} containing CR, LF or NUL`);
  }
  return value;
}

/**
 * Encodes one path parameter value. BeyondCorp resource names are multi-segment
 * (`projects/p/locations/l/appConnectors/c`), so `/` is preserved as a separator
 * while every individual segment is percent-encoded. Dot segments are rejected
 * to make path-traversal impossible.
 */
export function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  rejectControlChars(raw, "path parameter");
  const segments = raw.split("/");
  return segments
    .map((segment) => {
      const decoded = (() => {
        try {
          return decodeURIComponent(segment);
        } catch {
          return segment;
        }
      })();
      if (decoded === "." || decoded === "..") {
        throw new Error(`Unsafe path parameter segment: ${segment}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the configured origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string>,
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
    return encodePathValue(value);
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

function isRetryable(err: unknown): boolean {
  if (err instanceof BeyondCorpApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  // Network-level failures (TypeError from fetch) and aborts are worth one more try.
  return err instanceof Error && err.name !== "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Typed client for the Google Cloud BeyondCorp API v1. */
export class BeyondCorpClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: BeyondCorpClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof BeyondCorpApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectControlChars(value, "header value"));
    }
    for (const [key, value] of Object.entries(opts.headers ?? {})) {
      headers.set(key, rejectControlChars(value, "header value"));
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectControlChars(`Bearer ${bearer}`, "token"));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const parsed = parseBody(await response.text());
      if (response.ok) {
        return parsed as T;
      }
      const error = new BeyondCorpApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5_000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- app connectors (projects.locations.appConnectors) -------------------

  /** `POST /v1/{appConnector}:reportStatus` - Reports the status of a connector. */
  reportAppConnectorStatus(
    appConnector: string,
    body?: GoogleCloudBeyondcorpAppconnectorsV1ReportStatusRequest
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/{appConnector}:reportStatus", {
      pathParams: { appConnector },
      body,
    });
  }

  /** `GET /v1/{appConnector}:resolveInstanceConfig` - Gets the instance config of a connector. */
  resolveInstanceConfig(appConnector: string): Promise<GoogleCloudBeyondcorpAppconnectorsV1ResolveInstanceConfigResponse> {
    return this.request<GoogleCloudBeyondcorpAppconnectorsV1ResolveInstanceConfigResponse>(
      "GET",
      "/v1/{appConnector}:resolveInstanceConfig",
      { pathParams: { appConnector } }
    );
  }

  /** `PATCH /v1/{name}` - Updates the parameters of a single AppConnector. */
  patchAppConnector(
    name: string,
    body: GoogleCloudBeyondcorpAppconnectorsV1AppConnector,
    query: QueryParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query,
      body,
    });
  }

  /** `GET /v1/{parent}/appConnectors` - Lists AppConnectors in a project and location. */
  listAppConnectors(parent: string, query: QueryParams = {}): Promise<GoogleCloudBeyondcorpAppconnectorsV1ListAppConnectorsResponse> {
    return this.request<GoogleCloudBeyondcorpAppconnectorsV1ListAppConnectorsResponse>(
      "GET",
      "/v1/{parent}/appConnectors",
      { pathParams: { parent }, query }
    );
  }

  /** `POST /v1/{parent}/appConnectors` - Creates a new AppConnector. */
  createAppConnector(
    parent: string,
    body: GoogleCloudBeyondcorpAppconnectorsV1AppConnector,
    query: QueryParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/{parent}/appConnectors", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- app connections (projects.locations.appConnections) -----------------

  /** `GET /v1/{parent}/appConnections` - Lists AppConnections in a project and location. */
  listAppConnections(parent: string, query: QueryParams = {}): Promise<GoogleCloudBeyondcorpAppconnectionsV1ListAppConnectionsResponse> {
    return this.request<GoogleCloudBeyondcorpAppconnectionsV1ListAppConnectionsResponse>(
      "GET",
      "/v1/{parent}/appConnections",
      { pathParams: { parent }, query }
    );
  }

  /** `POST /v1/{parent}/appConnections` - Creates a new AppConnection. */
  createAppConnection(
    parent: string,
    body: GoogleCloudBeyondcorpAppconnectionsV1AppConnection,
    query: QueryParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/{parent}/appConnections", {
      pathParams: { parent },
      query,
      body,
    });
  }

  /** `GET /v1/{parent}/appConnections:resolve` - Resolves AppConnections for a connector. */
  resolveAppConnections(
    parent: string,
    query: QueryParams = {}
  ): Promise<GoogleCloudBeyondcorpAppconnectionsV1ResolveAppConnectionsResponse> {
    return this.request<GoogleCloudBeyondcorpAppconnectionsV1ResolveAppConnectionsResponse>(
      "GET",
      "/v1/{parent}/appConnections:resolve",
      { pathParams: { parent }, query }
    );
  }

  // ---- app gateways (projects.locations.appGateways) -----------------------

  /** `GET /v1/{parent}/appGateways` - Lists AppGateways in a project and location. */
  listAppGateways(parent: string, query: QueryParams = {}): Promise<ListAppGatewaysResponse> {
    return this.request<ListAppGatewaysResponse>("GET", "/v1/{parent}/appGateways", {
      pathParams: { parent },
      query,
    });
  }

  /** `POST /v1/{parent}/appGateways` - Creates a new AppGateway. */
  createAppGateway(
    parent: string,
    body: AppGateway,
    query: QueryParams = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("POST", "/v1/{parent}/appGateways", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- long-running operations --------------------------------------------

  /** `GET /v1/{name}` - Gets the latest state of a long-running operation. */
  getOperation(name: string): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>("GET", "/v1/{name}", { pathParams: { name } });
  }

  /** `DELETE /v1/{name}` - Deletes a long-running operation. */
  deleteOperation(name: string, query: QueryParams = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /** `GET /v1/{name}/operations` - Lists operations matching a filter. */
  listOperations(name: string, query: QueryParams = {}): Promise<GoogleLongrunningListOperationsResponse> {
    return this.request<GoogleLongrunningListOperationsResponse>("GET", "/v1/{name}/operations", {
      pathParams: { name },
      query,
    });
  }

  /** `POST /v1/{name}:cancel` - Starts asynchronous cancellation of an operation. */
  cancelOperation(
    name: string,
    body?: GoogleLongrunningCancelOperationRequest
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { pathParams: { name }, body });
  }

  // ---- locations -----------------------------------------------------------

  /** `GET /v1/{name}/locations` - Lists the supported locations for the service. */
  listLocations(name: string, query: QueryParams = {}): Promise<GoogleCloudLocationListLocationsResponse> {
    return this.request<GoogleCloudLocationListLocationsResponse>("GET", "/v1/{name}/locations", {
      pathParams: { name },
      query,
    });
  }

  // ---- IAM -----------------------------------------------------------------

  /** `GET /v1/{resource}:getIamPolicy` - Gets the access control policy for a resource. */
  getIamPolicy(resource: string, query: QueryParams = {}): Promise<GoogleIamV1Policy> {
    return this.request<GoogleIamV1Policy>("GET", "/v1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query,
    });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the access control policy on a resource. */
  setIamPolicy(resource: string, body: GoogleIamV1SetIamPolicyRequest): Promise<GoogleIamV1Policy> {
    return this.request<GoogleIamV1Policy>("POST", "/v1/{resource}:setIamPolicy", {
      pathParams: { resource },
      body,
    });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns permissions held on a resource. */
  testIamPermissions(
    resource: string,
    body: GoogleIamV1TestIamPermissionsRequest
  ): Promise<GoogleIamV1TestIamPermissionsResponse> {
    return this.request<GoogleIamV1TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK:
 * exactly one entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "POST", path: "/v1/{appConnector}:reportStatus", operationId: "beyondcorp.projects.locations.appConnectors.reportStatus" },
  { method: "GET", path: "/v1/{appConnector}:resolveInstanceConfig", operationId: "beyondcorp.projects.locations.appConnectors.resolveInstanceConfig" },
  { method: "DELETE", path: "/v1/{name}", operationId: "beyondcorp.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "beyondcorp.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "beyondcorp.projects.locations.appConnectors.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "beyondcorp.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "beyondcorp.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "beyondcorp.projects.locations.operations.cancel" },
  { method: "GET", path: "/v1/{parent}/appConnections", operationId: "beyondcorp.projects.locations.appConnections.list" },
  { method: "POST", path: "/v1/{parent}/appConnections", operationId: "beyondcorp.projects.locations.appConnections.create" },
  { method: "GET", path: "/v1/{parent}/appConnections:resolve", operationId: "beyondcorp.projects.locations.appConnections.resolve" },
  { method: "GET", path: "/v1/{parent}/appConnectors", operationId: "beyondcorp.projects.locations.appConnectors.list" },
  { method: "POST", path: "/v1/{parent}/appConnectors", operationId: "beyondcorp.projects.locations.appConnectors.create" },
  { method: "GET", path: "/v1/{parent}/appGateways", operationId: "beyondcorp.projects.locations.appGateways.list" },
  { method: "POST", path: "/v1/{parent}/appGateways", operationId: "beyondcorp.projects.locations.appGateways.create" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "beyondcorp.projects.locations.clientGateways.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "beyondcorp.projects.locations.clientGateways.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "beyondcorp.projects.locations.clientGateways.testIamPermissions" },
];
