/**
 * Zero-dependency TypeScript SDK for the SAS Portal API (v1alpha1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by the SDK manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * Manifest of every `(METHOD, path)` pair of the SAS Portal API.
 * The path templates are the raw OpenAPI paths, including verb suffixes.
 */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1alpha1/customers", operationId: "sasportal.customers.list" },
  {
    method: "GET",
    path: "/v1alpha1/customers:listGcpProjectDeployments",
    operationId: "sasportal.customers.listGcpProjectDeployments",
  },
  {
    method: "GET",
    path: "/v1alpha1/customers:listLegacyOrganizations",
    operationId: "sasportal.customers.listLegacyOrganizations",
  },
  {
    method: "POST",
    path: "/v1alpha1/customers:migrateOrganization",
    operationId: "sasportal.customers.migrateOrganization",
  },
  {
    method: "POST",
    path: "/v1alpha1/customers:provisionDeployment",
    operationId: "sasportal.customers.provisionDeployment",
  },
  {
    method: "POST",
    path: "/v1alpha1/customers:setupSasAnalytics",
    operationId: "sasportal.customers.setupSasAnalytics",
  },
  {
    method: "POST",
    path: "/v1alpha1/installer:generateSecret",
    operationId: "sasportal.installer.generateSecret",
  },
  {
    method: "POST",
    path: "/v1alpha1/installer:validate",
    operationId: "sasportal.installer.validate",
  },
  { method: "POST", path: "/v1alpha1/policies:get", operationId: "sasportal.policies.get" },
  { method: "POST", path: "/v1alpha1/policies:set", operationId: "sasportal.policies.set" },
  { method: "POST", path: "/v1alpha1/policies:test", operationId: "sasportal.policies.test" },
  { method: "DELETE", path: "/v1alpha1/{name}", operationId: "sasportal.nodes.nodes.delete" },
  { method: "GET", path: "/v1alpha1/{name}", operationId: "sasportal.nodes.nodes.get" },
  { method: "PATCH", path: "/v1alpha1/{name}", operationId: "sasportal.nodes.nodes.patch" },
  { method: "POST", path: "/v1alpha1/{name}:move", operationId: "sasportal.nodes.nodes.move" },
  {
    method: "POST",
    path: "/v1alpha1/{name}:signDevice",
    operationId: "sasportal.nodes.devices.signDevice",
  },
  {
    method: "PATCH",
    path: "/v1alpha1/{name}:updateSigned",
    operationId: "sasportal.nodes.devices.updateSigned",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/deployments",
    operationId: "sasportal.nodes.nodes.deployments.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/deployments",
    operationId: "sasportal.nodes.nodes.deployments.create",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/devices",
    operationId: "sasportal.nodes.nodes.devices.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/devices",
    operationId: "sasportal.nodes.nodes.devices.create",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/devices:createSigned",
    operationId: "sasportal.nodes.nodes.devices.createSigned",
  },
  {
    method: "GET",
    path: "/v1alpha1/{parent}/nodes",
    operationId: "sasportal.nodes.nodes.nodes.list",
  },
  {
    method: "POST",
    path: "/v1alpha1/{parent}/nodes",
    operationId: "sasportal.nodes.nodes.nodes.create",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A JSON object as returned by the SAS Portal API. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link SasPortalClient}. */
export interface ClientOptions {
  /** API root; defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
  signal?: AbortSignal;
}

/** Parameters accepted by {@link SasPortalClient.call}. */
export interface CallParams {
  /** Path parameters by name. */
  path?: Record<string, PathValue>;
  /** Query parameters by name. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

const DEFAULT_BASE_URL = "https://sasportal.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(\.\.|\\|%2e|%2f|[\u0000-\u001f\u007f])/i;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Resource names such as `customers/1/nodes/2` are slash separated, so each
 * segment is validated and percent-encoded individually while traversal
 * sequences and control characters are rejected outright.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  if (segments.some((segment) => segment.length === 0)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the SAS Portal API.
 *
 * @example
 * const client = new SasPortalClient({ accessToken });
 * const nodes = await client.call("sasportal.nodes.nodes.nodes.list", {
 *   path: { parent: "nodes/1" },
 * });
 */
export class SasPortalClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(operationId: string, params: CallParams = {}): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** `GET /v1alpha1/customers` (`sasportal.customers.list`). */
  listCustomers(
    options: RequestOptions & { pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/customers", {}, {
      query: { pageSize: options.pageSize, pageToken: options.pageToken, ...options.query },
      signal: options.signal,
    });
  }

  /** `GET /v1alpha1/customers:listGcpProjectDeployments`. */
  listGcpProjectDeployments(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/customers:listGcpProjectDeployments", {}, options);
  }

  /** `GET /v1alpha1/customers:listLegacyOrganizations`. */
  listLegacyOrganizations(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/customers:listLegacyOrganizations", {}, options);
  }

  /** `POST /v1alpha1/customers:migrateOrganization`. */
  migrateOrganization(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/customers:migrateOrganization", {}, {
      ...options,
      body,
    });
  }

  /** `POST /v1alpha1/customers:provisionDeployment`. */
  provisionDeployment(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/customers:provisionDeployment", {}, {
      ...options,
      body,
    });
  }

  /** `POST /v1alpha1/customers:setupSasAnalytics`. */
  setupSasAnalytics(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/customers:setupSasAnalytics", {}, {
      ...options,
      body,
    });
  }

  /** `POST /v1alpha1/installer:generateSecret`. */
  generateSecret(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/installer:generateSecret", {}, {
      ...options,
      body,
    });
  }

  /** `POST /v1alpha1/installer:validate`. */
  validateInstaller(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/installer:validate", {}, { ...options, body });
  }

  /** `POST /v1alpha1/policies:get`. */
  getPolicy(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/policies:get", {}, { ...options, body });
  }

  /** `POST /v1alpha1/policies:set`. */
  setPolicy(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/policies:set", {}, { ...options, body });
  }

  /** `POST /v1alpha1/policies:test`. */
  testPermissions(body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/policies:test", {}, { ...options, body });
  }

  /** `DELETE /v1alpha1/{name}` (`sasportal.nodes.nodes.delete`). */
  deleteNode(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1alpha1/{name}", { name }, options);
  }

  /** `GET /v1alpha1/{name}` (`sasportal.nodes.nodes.get`). */
  getNode(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/{name}", { name }, options);
  }

  /** `PATCH /v1alpha1/{name}` (`sasportal.nodes.nodes.patch`). */
  patchNode(
    name: string,
    body: unknown,
    options: RequestOptions & { updateMask?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1alpha1/{name}", { name }, {
      query: { updateMask: options.updateMask, ...options.query },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v1alpha1/{name}:move` (`sasportal.nodes.nodes.move`). */
  moveNode(name: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/{name}:move", { name }, { ...options, body });
  }

  /** `POST /v1alpha1/{name}:signDevice` (`sasportal.nodes.devices.signDevice`). */
  signDevice(name: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/{name}:signDevice", { name }, {
      ...options,
      body,
    });
  }

  /** `PATCH /v1alpha1/{name}:updateSigned` (`sasportal.nodes.devices.updateSigned`). */
  updateSignedDevice(name: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1alpha1/{name}:updateSigned", { name }, {
      ...options,
      body,
    });
  }

  /** `GET /v1alpha1/{parent}/deployments`. */
  listDeployments(
    parent: string,
    options: RequestOptions & { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/{parent}/deployments", { parent }, {
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...options.query,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1alpha1/{parent}/deployments`. */
  createDeployment(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/{parent}/deployments", { parent }, {
      ...options,
      body,
    });
  }

  /** `GET /v1alpha1/{parent}/devices`. */
  listDevices(
    parent: string,
    options: RequestOptions & { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/{parent}/devices", { parent }, {
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...options.query,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1alpha1/{parent}/devices`. */
  createDevice(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/{parent}/devices", { parent }, {
      ...options,
      body,
    });
  }

  /** `POST /v1alpha1/{parent}/devices:createSigned`. */
  createSignedDevice(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/{parent}/devices:createSigned", { parent }, {
      ...options,
      body,
    });
  }

  /** `GET /v1alpha1/{parent}/nodes`. */
  listNodes(
    parent: string,
    options: RequestOptions & { filter?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha1/{parent}/nodes", { parent }, {
      query: {
        filter: options.filter,
        pageSize: options.pageSize,
        pageToken: options.pageToken,
        ...options.query,
      },
      signal: options.signal,
    });
  }

  /** `POST /v1alpha1/{parent}/nodes`. */
  createNode(parent: string, body: unknown, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha1/{parent}/nodes", { parent }, {
      ...options,
      body,
    });
  }

  /** Low-level request helper used by {@link call} and typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

/** Convenience factory mirroring `new SasPortalClient(options)`. */
export function createClient(options: ClientOptions = {}): SasPortalClient {
  return new SasPortalClient(options);
}
