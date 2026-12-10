/**
 * Zero-dependency TypeScript SDK for the Google VM Migration API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Generated from `specs/valid/apisguru-apis-googleapis.com-vmmigration-v1-openapi.json`.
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
    method: "POST",
    path: "/v1/{datacenterConnector}:upgradeAppliance",
    operationId: "vmmigration.projects.locations.sources.datacenterConnectors.upgradeAppliance",
  },
  {
    method: "POST",
    path: "/v1/{group}:addGroupMigration",
    operationId: "vmmigration.projects.locations.groups.addGroupMigration",
  },
  {
    method: "POST",
    path: "/v1/{group}:removeGroupMigration",
    operationId: "vmmigration.projects.locations.groups.removeGroupMigration",
  },
  {
    method: "POST",
    path: "/v1/{migratingVm}:finalizeMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.finalizeMigration",
  },
  {
    method: "POST",
    path: "/v1/{migratingVm}:pauseMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.pauseMigration",
  },
  {
    method: "POST",
    path: "/v1/{migratingVm}:resumeMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.resumeMigration",
  },
  {
    method: "POST",
    path: "/v1/{migratingVm}:startMigration",
    operationId: "vmmigration.projects.locations.sources.migratingVms.startMigration",
  },
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "vmmigration.projects.locations.targetProjects.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "vmmigration.projects.locations.targetProjects.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "vmmigration.projects.locations.targetProjects.patch",
  },
  {
    method: "GET",
    path: "/v1/{name}/locations",
    operationId: "vmmigration.projects.locations.list",
  },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "vmmigration.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.cancel",
  },
  {
    method: "GET",
    path: "/v1/{parent}/cloneJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cloneJobs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/cloneJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cloneJobs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/cutoverJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/cutoverJobs",
    operationId: "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/datacenterConnectors",
    operationId: "vmmigration.projects.locations.sources.datacenterConnectors.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/datacenterConnectors",
    operationId: "vmmigration.projects.locations.sources.datacenterConnectors.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/groups",
    operationId: "vmmigration.projects.locations.groups.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/groups",
    operationId: "vmmigration.projects.locations.groups.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/imageImportJobs",
    operationId: "vmmigration.projects.locations.imageImports.imageImportJobs.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/imageImports",
    operationId: "vmmigration.projects.locations.imageImports.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/imageImports",
    operationId: "vmmigration.projects.locations.imageImports.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/migratingVms",
    operationId: "vmmigration.projects.locations.sources.migratingVms.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/migratingVms",
    operationId: "vmmigration.projects.locations.sources.migratingVms.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/replicationCycles",
    operationId: "vmmigration.projects.locations.sources.migratingVms.replicationCycles.list",
  },
  {
    method: "GET",
    path: "/v1/{parent}/sources",
    operationId: "vmmigration.projects.locations.sources.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/sources",
    operationId: "vmmigration.projects.locations.sources.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/targetProjects",
    operationId: "vmmigration.projects.locations.targetProjects.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/targetProjects",
    operationId: "vmmigration.projects.locations.targetProjects.create",
  },
  {
    method: "GET",
    path: "/v1/{parent}/utilizationReports",
    operationId: "vmmigration.projects.locations.sources.utilizationReports.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/utilizationReports",
    operationId: "vmmigration.projects.locations.sources.utilizationReports.create",
  },
  {
    method: "GET",
    path: "/v1/{source}:fetchInventory",
    operationId: "vmmigration.projects.locations.sources.fetchInventory",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link VmmigrationClient}. */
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

/** Inputs accepted by {@link VmmigrationClient.call}. */
export interface CallParams extends RequestOptions {
  /** Path parameters by name. */
  path?: Record<string, PathValue>;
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

const DEFAULT_BASE_URL = "https://vmmigration.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (CONTROL_CHARS.test(raw)) {
    throw new Error(`Invalid control character in path parameter: ${name}`);
  }
  const segments = raw.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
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
 * Typed client for the VM Migration API.
 *
 * @example
 * const client = new VmmigrationClient({ accessToken });
 * const sources = await client.listSources("projects/demo/locations/us-central1");
 */
export class VmmigrationClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly byOperationId: ReadonlyMap<string, EndpointSpec>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.byOperationId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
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
      return encodePathValue(key, value);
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
    const found = this.byOperationId.get(operationId);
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

  /** `POST /v1/{datacenterConnector}:upgradeAppliance` */
  upgradeAppliance(datacenterConnector: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.datacenterConnectors.upgradeAppliance",
      { ...options, path: { datacenterConnector } }
    );
  }

  /** `POST /v1/{group}:addGroupMigration` */
  addGroupMigration(group: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.groups.addGroupMigration", {
      ...options,
      path: { group },
    });
  }

  /** `POST /v1/{group}:removeGroupMigration` */
  removeGroupMigration(group: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.groups.removeGroupMigration", {
      ...options,
      path: { group },
    });
  }

  /** `POST /v1/{migratingVm}:finalizeMigration` */
  finalizeMigration(migratingVm: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.migratingVms.finalizeMigration",
      { ...options, path: { migratingVm } }
    );
  }

  /** `POST /v1/{migratingVm}:pauseMigration` */
  pauseMigration(migratingVm: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.migratingVms.pauseMigration", {
      ...options,
      path: { migratingVm },
    });
  }

  /** `POST /v1/{migratingVm}:resumeMigration` */
  resumeMigration(migratingVm: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.migratingVms.resumeMigration", {
      ...options,
      path: { migratingVm },
    });
  }

  /** `POST /v1/{migratingVm}:startMigration` */
  startMigration(migratingVm: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.migratingVms.startMigration", {
      ...options,
      path: { migratingVm },
    });
  }

  /** `DELETE /v1/{name}` */
  deleteTargetProject(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.targetProjects.delete", {
      ...options,
      path: { name },
    });
  }

  /** `GET /v1/{name}` */
  getTargetProject(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.targetProjects.get", {
      ...options,
      path: { name },
    });
  }

  /** `PATCH /v1/{name}` */
  patchTargetProject(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.targetProjects.patch", {
      ...options,
      path: { name },
    });
  }

  /** `GET /v1/{name}/locations` */
  listLocations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.list", {
      ...options,
      path: { name },
    });
  }

  /** `GET /v1/{name}/operations` */
  listOperations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.operations.list", {
      ...options,
      path: { name },
    });
  }

  /** `POST /v1/{name}:cancel` */
  cancelCutoverJob(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.cancel",
      { ...options, path: { name } }
    );
  }

  /** `GET /v1/{parent}/cloneJobs` */
  listCloneJobs(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.migratingVms.cloneJobs.list",
      { ...options, path: { parent } }
    );
  }

  /** `POST /v1/{parent}/cloneJobs` */
  createCloneJob(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.migratingVms.cloneJobs.create",
      { ...options, path: { parent } }
    );
  }

  /** `GET /v1/{parent}/cutoverJobs` */
  listCutoverJobs(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.list",
      { ...options, path: { parent } }
    );
  }

  /** `POST /v1/{parent}/cutoverJobs` */
  createCutoverJob(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.migratingVms.cutoverJobs.create",
      { ...options, path: { parent } }
    );
  }

  /** `GET /v1/{parent}/datacenterConnectors` */
  listDatacenterConnectors(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.datacenterConnectors.list",
      { ...options, path: { parent } }
    );
  }

  /** `POST /v1/{parent}/datacenterConnectors` */
  createDatacenterConnector(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.datacenterConnectors.create",
      { ...options, path: { parent } }
    );
  }

  /** `GET /v1/{parent}/groups` */
  listGroups(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.groups.list", {
      ...options,
      path: { parent },
    });
  }

  /** `POST /v1/{parent}/groups` */
  createGroup(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.groups.create", {
      ...options,
      path: { parent },
    });
  }

  /** `GET /v1/{parent}/imageImportJobs` */
  listImageImportJobs(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.imageImports.imageImportJobs.list",
      { ...options, path: { parent } }
    );
  }

  /** `GET /v1/{parent}/imageImports` */
  listImageImports(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.imageImports.list", {
      ...options,
      path: { parent },
    });
  }

  /** `POST /v1/{parent}/imageImports` */
  createImageImport(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.imageImports.create", {
      ...options,
      path: { parent },
    });
  }

  /** `GET /v1/{parent}/migratingVms` */
  listMigratingVms(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.migratingVms.list", {
      ...options,
      path: { parent },
    });
  }

  /** `POST /v1/{parent}/migratingVms` */
  createMigratingVm(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.migratingVms.create", {
      ...options,
      path: { parent },
    });
  }

  /** `GET /v1/{parent}/replicationCycles` */
  listReplicationCycles(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.migratingVms.replicationCycles.list",
      { ...options, path: { parent } }
    );
  }

  /** `GET /v1/{parent}/sources` */
  listSources(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.list", {
      ...options,
      path: { parent },
    });
  }

  /** `POST /v1/{parent}/sources` */
  createSource(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.create", {
      ...options,
      path: { parent },
    });
  }

  /** `GET /v1/{parent}/targetProjects` */
  listTargetProjects(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.targetProjects.list", {
      ...options,
      path: { parent },
    });
  }

  /** `POST /v1/{parent}/targetProjects` */
  createTargetProject(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.targetProjects.create", {
      ...options,
      path: { parent },
    });
  }

  /** `GET /v1/{parent}/utilizationReports` */
  listUtilizationReports(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.utilizationReports.list",
      { ...options, path: { parent } }
    );
  }

  /** `POST /v1/{parent}/utilizationReports` */
  createUtilizationReport(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>(
      "vmmigration.projects.locations.sources.utilizationReports.create",
      { ...options, path: { parent } }
    );
  }

  /** `GET /v1/{source}:fetchInventory` */
  fetchInventory(source: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.call<JsonObject>("vmmigration.projects.locations.sources.fetchInventory", {
      ...options,
      path: { source },
    });
  }
}

/** Convenience factory mirroring `new VmmigrationClient(options)`. */
export function createClient(options: ClientOptions = {}): VmmigrationClient {
  return new VmmigrationClient(options);
}
