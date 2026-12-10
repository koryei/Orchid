/**
 * Zero-dependency TypeScript SDK for the AlloyDB API
 * (`apisguru-apis-googleapis.com-alloydb-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "alloydb.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "alloydb.projects.locations.operations.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "alloydb.projects.locations.clusters.users.patch" },
  { method: "GET", path: "/v1/{name}/locations", operationId: "alloydb.projects.locations.list" },
  { method: "GET", path: "/v1/{name}/operations", operationId: "alloydb.projects.locations.operations.list" },
  { method: "POST", path: "/v1/{name}:cancel", operationId: "alloydb.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1/{name}:failover", operationId: "alloydb.projects.locations.clusters.instances.failover" },
  { method: "POST", path: "/v1/{name}:injectFault", operationId: "alloydb.projects.locations.clusters.instances.injectFault" },
  { method: "POST", path: "/v1/{name}:promote", operationId: "alloydb.projects.locations.clusters.promote" },
  { method: "POST", path: "/v1/{name}:restart", operationId: "alloydb.projects.locations.clusters.instances.restart" },
  { method: "GET", path: "/v1/{parent}/backups", operationId: "alloydb.projects.locations.backups.list" },
  { method: "POST", path: "/v1/{parent}/backups", operationId: "alloydb.projects.locations.backups.create" },
  { method: "GET", path: "/v1/{parent}/clusters", operationId: "alloydb.projects.locations.clusters.list" },
  { method: "POST", path: "/v1/{parent}/clusters", operationId: "alloydb.projects.locations.clusters.create" },
  { method: "POST", path: "/v1/{parent}/clusters:createsecondary", operationId: "alloydb.projects.locations.clusters.createsecondary" },
  { method: "POST", path: "/v1/{parent}/clusters:restore", operationId: "alloydb.projects.locations.clusters.restore" },
  { method: "GET", path: "/v1/{parent}/connectionInfo", operationId: "alloydb.projects.locations.clusters.instances.getConnectionInfo" },
  { method: "GET", path: "/v1/{parent}/instances", operationId: "alloydb.projects.locations.clusters.instances.list" },
  { method: "POST", path: "/v1/{parent}/instances", operationId: "alloydb.projects.locations.clusters.instances.create" },
  { method: "POST", path: "/v1/{parent}/instances:createsecondary", operationId: "alloydb.projects.locations.clusters.instances.createsecondary" },
  { method: "GET", path: "/v1/{parent}/supportedDatabaseFlags", operationId: "alloydb.projects.locations.supportedDatabaseFlags.list" },
  { method: "GET", path: "/v1/{parent}/users", operationId: "alloydb.projects.locations.clusters.users.list" },
  { method: "POST", path: "/v1/{parent}/users", operationId: "alloydb.projects.locations.clusters.users.create" },
  { method: "POST", path: "/v1/{parent}:generateClientCertificate", operationId: "alloydb.projects.locations.clusters.generateClientCertificate" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Free-form JSON object returned by AlloyDB resources. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 bearer token sent in the Authorization header. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://alloydb.googleapis.com";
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

/**
 * Expands `{param}` placeholders while preserving `/` separators used by
 * Google resource names (`projects/p/locations/l/clusters/c`). Each segment is
 * percent-encoded individually so a slash inside a segment cannot be injected.
 */
function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

/**
 * Typed client for the AlloyDB API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const clusters = await client.listClusters({ parent: "projects/p/locations/us-central1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes a long-running operation. */
  async deleteOperation(
    params: { name: string; requestId?: string; validateOnly?: boolean },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      expandPath("/v1/{name}", { name: params.name }),
      { requestId: params.requestId, validateOnly: params.validateOnly },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}` — gets the latest state of a long-running operation. */
  async getOperation(
    params: { name: string; view?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{name}", { name: params.name }),
      { view: params.view },
      undefined,
      options
    );
  }

  /** `PATCH /v1/{name}` — updates the parameters of a single User. */
  async patchUser(
    params: {
      name: string;
      allowMissing?: boolean;
      requestId?: string;
      updateMask?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PATCH",
      expandPath("/v1/{name}", { name: params.name }),
      {
        allowMissing: params.allowMissing,
        requestId: params.requestId,
        updateMask: params.updateMask,
        validateOnly: params.validateOnly,
      },
      params.body,
      options
    );
  }

  /** `GET /v1/{name}/locations` — lists supported locations. */
  async listLocations(
    params: { name: string; filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{name}/locations", { name: params.name }),
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{name}/operations` — lists operations matching a filter. */
  async listOperations(
    params: { name: string; filter?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{name}/operations", { name: params.name }),
      { filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{name}:cancel", { name: params.name }),
      {},
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:failover` — forces a failover for a highly available instance. */
  async failoverInstance(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{name}:failover", { name: params.name }),
      {},
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:injectFault` — injects a fault in an instance. */
  async injectFault(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{name}:injectFault", { name: params.name }),
      {},
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:promote` — promotes a SECONDARY cluster. */
  async promoteCluster(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{name}:promote", { name: params.name }),
      {},
      params.body,
      options
    );
  }

  /** `POST /v1/{name}:restart` — restarts an instance in a cluster. */
  async restartInstance(
    params: { name: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{name}:restart", { name: params.name }),
      {},
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/backups` — lists backups in a project and location. */
  async listBackups(
    params: { parent: string; filter?: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{parent}/backups", { parent: params.parent }),
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/backups` — creates a new backup. */
  async createBackup(
    params: {
      parent: string;
      backupId?: string;
      requestId?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}/backups", { parent: params.parent }),
      { backupId: params.backupId, requestId: params.requestId, validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/clusters` — lists clusters in a project and location. */
  async listClusters(
    params: { parent: string; filter?: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{parent}/clusters", { parent: params.parent }),
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/clusters` — creates a new cluster. */
  async createCluster(
    params: {
      parent: string;
      clusterId?: string;
      requestId?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}/clusters", { parent: params.parent }),
      { clusterId: params.clusterId, requestId: params.requestId, validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}/clusters:createsecondary` — creates a SECONDARY cluster. */
  async createSecondaryCluster(
    params: {
      parent: string;
      clusterId?: string;
      requestId?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}/clusters:createsecondary", { parent: params.parent }),
      { clusterId: params.clusterId, requestId: params.requestId, validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}/clusters:restore` — creates a cluster restored from a backup or PITR. */
  async restoreCluster(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}/clusters:restore", { parent: params.parent }),
      {},
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/connectionInfo` — gets instance metadata used for a connection. */
  async getConnectionInfo(
    params: { parent: string; requestId?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{parent}/connectionInfo", { parent: params.parent }),
      { requestId: params.requestId },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/instances` — lists instances in a project and location. */
  async listInstances(
    params: { parent: string; filter?: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{parent}/instances", { parent: params.parent }),
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/instances` — creates a new instance. */
  async createInstance(
    params: {
      parent: string;
      instanceId?: string;
      requestId?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}/instances", { parent: params.parent }),
      { instanceId: params.instanceId, requestId: params.requestId, validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}/instances:createsecondary` — creates a SECONDARY instance. */
  async createSecondaryInstance(
    params: {
      parent: string;
      instanceId?: string;
      requestId?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}/instances:createsecondary", { parent: params.parent }),
      { instanceId: params.instanceId, requestId: params.requestId, validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `GET /v1/{parent}/supportedDatabaseFlags` — lists supported database flags. */
  async listSupportedDatabaseFlags(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{parent}/supportedDatabaseFlags", { parent: params.parent }),
      { pageSize: params.pageSize, pageToken: params.pageToken },
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}/users` — lists users in a project, location and cluster. */
  async listUsers(
    params: { parent: string; filter?: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      expandPath("/v1/{parent}/users", { parent: params.parent }),
      {
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/users` — creates a new user. */
  async createUser(
    params: {
      parent: string;
      requestId?: string;
      userId?: string;
      validateOnly?: boolean;
      body?: JsonObject;
    },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}/users", { parent: params.parent }),
      { requestId: params.requestId, userId: params.userId, validateOnly: params.validateOnly },
      params.body,
      options
    );
  }

  /** `POST /v1/{parent}:generateClientCertificate` — generates a client certificate signed by the cluster CA. */
  async generateClientCertificate(
    params: { parent: string; body?: JsonObject },
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      expandPath("/v1/{parent}:generateClientCertificate", { parent: params.parent }),
      {},
      params.body,
      options
    );
  }

  /** Low-level request primitive shared by every typed method. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<T> {
    const finalQuery: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && finalQuery["key"] === undefined) {
      finalQuery["key"] = this.apiKey;
    }
    const url = this.buildUrl(path, finalQuery);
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
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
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
