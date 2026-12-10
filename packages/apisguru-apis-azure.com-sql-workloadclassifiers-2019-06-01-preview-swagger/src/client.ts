/**
 * Zero-dependency TypeScript SDK for the Azure SQL Workload Classifiers API
 * (`apisguru-apis-azure.com-sql-workloadclassifiers-2019-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Workload Classifiers OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers",
    operationId: "WorkloadClassifiers_ListByWorkloadGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers/{workloadClassifierName}",
    operationId: "WorkloadClassifiers_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers/{workloadClassifierName}",
    operationId: "WorkloadClassifiers_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers/{workloadClassifierName}",
    operationId: "WorkloadClassifiers_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by every Azure SQL resource. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Workload classifier definition (see sys.workload_management_workload_classifiers). */
export interface WorkloadClassifierProperties {
  readonly context?: string;
  readonly endTime?: string;
  readonly importance?: string;
  readonly label?: string;
  readonly memberName: string;
  readonly startTime?: string;
}

/** Workload classifier operations for a data warehouse. */
export interface WorkloadClassifier extends Resource {
  readonly properties?: WorkloadClassifierProperties;
}

/** A list of workload classifiers for a workload group. */
export interface WorkloadClassifierListResult {
  readonly nextLink?: string;
  readonly value?: readonly WorkloadClassifier[];
}

/** Path parameters shared by every workload classifier operation. */
export interface WorkloadClassifierScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly databaseName: string;
  readonly workloadGroupName: string;
}

/** Path parameters identifying a single workload classifier. */
export interface WorkloadClassifierKey extends WorkloadClassifierScope {
  readonly workloadClassifierName: string;
}

/** Constructor options for {@link WorkloadClassifiersClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2019-06-01-preview`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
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
  readonly signal?: AbortSignal;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-06-01-preview";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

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

function assertSafeSegments(key: string, value: string): void {
  for (const part of value.split(/[\\/]/)) {
    if (part === "." || part === "..") {
      throw new Error("Path traversal segment rejected");
    }
  }
  if (value.includes("\u0000")) {
    throw new Error(`Invalid path parameter: ${key}`);
  }
}

function encodeSegment(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  assertSafeSegments(key, value);
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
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

function collectionPath(scope: WorkloadClassifierScope): string {
  return fillPath(
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers",
    {
      subscriptionId: scope.subscriptionId,
      resourceGroupName: scope.resourceGroupName,
      serverName: scope.serverName,
      databaseName: scope.databaseName,
      workloadGroupName: scope.workloadGroupName,
    }
  );
}

function itemPath(key: WorkloadClassifierKey): string {
  return fillPath(
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}/workloadClassifiers/{workloadClassifierName}",
    {
      subscriptionId: key.subscriptionId,
      resourceGroupName: key.resourceGroupName,
      serverName: key.serverName,
      databaseName: key.databaseName,
      workloadGroupName: key.workloadGroupName,
      workloadClassifierName: key.workloadClassifierName,
    }
  );
}

/**
 * Typed client for the Azure SQL Workload Classifiers management API.
 *
 * @example
 * const client = new WorkloadClassifiersClient({ token: process.env.AZURE_TOKEN });
 * const page = await client.listByWorkloadGroup({ subscriptionId, resourceGroupName, serverName, databaseName, workloadGroupName });
 */
export class WorkloadClassifiersClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../workloadGroups/{workloadGroupName}/workloadClassifiers` - lists classifiers of a workload group. */
  async listByWorkloadGroup(
    scope: WorkloadClassifierScope,
    options: RequestOptions = {}
  ): Promise<WorkloadClassifierListResult> {
    return this.send<WorkloadClassifierListResult>("GET", collectionPath(scope), {
      signal: options.signal,
    });
  }

  /** `GET .../workloadClassifiers/{workloadClassifierName}` - gets a workload classifier. */
  async get(key: WorkloadClassifierKey, options: RequestOptions = {}): Promise<WorkloadClassifier> {
    return this.send<WorkloadClassifier>("GET", itemPath(key), { signal: options.signal });
  }

  /** `PUT .../workloadClassifiers/{workloadClassifierName}` - creates or updates a workload classifier. */
  async createOrUpdate(
    key: WorkloadClassifierKey,
    body: WorkloadClassifier,
    options: RequestOptions = {}
  ): Promise<WorkloadClassifier> {
    return this.send<WorkloadClassifier>("PUT", itemPath(key), {
      body,
      signal: options.signal,
    });
  }

  /** `DELETE .../workloadClassifiers/{workloadClassifierName}` - deletes a workload classifier. */
  async delete(key: WorkloadClassifierKey, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", itemPath(key), { signal: options.signal });
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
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
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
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

/** Convenience factory mirroring `new WorkloadClassifiersClient(options)`. */
export function createClient(options: ClientOptions = {}): WorkloadClassifiersClient {
  return new WorkloadClassifiersClient(options);
}
