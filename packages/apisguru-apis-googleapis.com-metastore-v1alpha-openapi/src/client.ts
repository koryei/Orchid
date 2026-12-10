/**
 * Zero-dependency TypeScript SDK for the Dataproc Metastore API (v1alpha).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link MetastoreClient}. */
export interface ClientOptions {
  /** API root; defaults to the OpenAPI server URL. */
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

const DEFAULT_BASE_URL = "https://metastore.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a resource-name path parameter segment by segment.
 *
 * Slashes are preserved because Google resource names are hierarchical
 * (`projects/p/locations/l/services/s`), while traversal, control characters
 * and backslashes are rejected.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (/[\u0000-\u001f\u007f]/.test(raw) || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment === ".." || segment === ".") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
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
 * Typed client for the Dataproc Metastore API (v1alpha).
 *
 * @example
 * const client = new MetastoreClient({ accessToken });
 * const locations = await client.listLocations("projects/demo");
 */
export class MetastoreClient {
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
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** `DELETE /v1alpha/{name}` (`metastore.projects.locations.services.migrationExecutions.delete`). */
  deleteMigrationExecution(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1alpha/{name}", { name }, options);
  }

  /** `GET /v1alpha/{name}` (`metastore.projects.locations.services.metadataImports.get`). */
  getMetadataImport(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{name}", { name }, options);
  }

  /** `PATCH /v1alpha/{name}` (`metastore.projects.locations.services.metadataImports.patch`). */
  patchMetadataImport(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1alpha/{name}", { name }, options);
  }

  /** `GET /v1alpha/{name}/locations` (`metastore.projects.locations.list`). */
  listLocations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{name}/locations", { name }, options);
  }

  /** `GET /v1alpha/{name}/operations` (`metastore.projects.locations.operations.list`). */
  listOperations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{name}/operations", { name }, options);
  }

  /** `POST /v1alpha/{name}:cancel` (`metastore.projects.locations.operations.cancel`). */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{name}:cancel", { name }, options);
  }

  /** `GET /v1alpha/{parent}/backups` (`metastore.projects.locations.services.backups.list`). */
  listBackups(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{parent}/backups", { parent }, options);
  }

  /** `POST /v1alpha/{parent}/backups` (`metastore.projects.locations.services.backups.create`). */
  createBackup(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{parent}/backups", { parent }, options);
  }

  /** `GET /v1alpha/{parent}/federations` (`metastore.projects.locations.federations.list`). */
  listFederations(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{parent}/federations", { parent }, options);
  }

  /** `POST /v1alpha/{parent}/federations` (`metastore.projects.locations.federations.create`). */
  createFederation(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{parent}/federations", { parent }, options);
  }

  /** `GET /v1alpha/{parent}/metadataImports` (`metastore.projects.locations.services.metadataImports.list`). */
  listMetadataImports(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{parent}/metadataImports", { parent }, options);
  }

  /** `POST /v1alpha/{parent}/metadataImports` (`metastore.projects.locations.services.metadataImports.create`). */
  createMetadataImport(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{parent}/metadataImports", { parent }, options);
  }

  /** `GET /v1alpha/{parent}/services` (`metastore.projects.locations.services.list`). */
  listServices(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{parent}/services", { parent }, options);
  }

  /** `POST /v1alpha/{parent}/services` (`metastore.projects.locations.services.create`). */
  createService(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{parent}/services", { parent }, options);
  }

  /** `GET /v1alpha/{resource}:getIamPolicy` (`metastore.projects.locations.services.databases.tables.getIamPolicy`). */
  getIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1alpha/{resource}:getIamPolicy", { resource }, options);
  }

  /** `POST /v1alpha/{resource}:removeIamPolicy` (`metastore.projects.locations.services.removeIamPolicy`). */
  removeIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{resource}:removeIamPolicy", { resource }, options);
  }

  /** `POST /v1alpha/{resource}:setIamPolicy` (`metastore.projects.locations.services.databases.tables.setIamPolicy`). */
  setIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{resource}:setIamPolicy", { resource }, options);
  }

  /** `POST /v1alpha/{resource}:testIamPermissions` (`metastore.projects.locations.services.databases.tables.testIamPermissions`). */
  testIamPermissions(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{resource}:testIamPermissions", { resource }, options);
  }

  /** `POST /v1alpha/{service}:alterLocation` (`metastore.projects.locations.services.alterLocation`). */
  alterLocation(service: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{service}:alterLocation", { service }, options);
  }

  /** `POST /v1alpha/{service}:alterTableProperties` (`metastore.projects.locations.services.alterTableProperties`). */
  alterTableProperties(service: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{service}:alterTableProperties", { service }, options);
  }

  /** `POST /v1alpha/{service}:exportMetadata` (`metastore.projects.locations.services.exportMetadata`). */
  exportMetadata(service: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{service}:exportMetadata", { service }, options);
  }

  /** `POST /v1alpha/{service}:moveTableToDatabase` (`metastore.projects.locations.services.moveTableToDatabase`). */
  moveTableToDatabase(service: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{service}:moveTableToDatabase", { service }, options);
  }

  /** `POST /v1alpha/{service}:queryMetadata` (`metastore.projects.locations.services.queryMetadata`). */
  queryMetadata(service: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{service}:queryMetadata", { service }, options);
  }

  /** `POST /v1alpha/{service}:restore` (`metastore.projects.locations.services.restore`). */
  restoreService(service: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1alpha/{service}:restore", { service }, options);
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

/** Convenience factory mirroring `new MetastoreClient(options)`. */
export function createClient(options: ClientOptions = {}): MetastoreClient {
  return new MetastoreClient(options);
}
