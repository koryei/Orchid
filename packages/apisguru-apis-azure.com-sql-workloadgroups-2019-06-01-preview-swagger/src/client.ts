/**
 * Zero-dependency TypeScript SDK for the Azure SQL workload groups API
 * (`apisguru-apis-azure.com-sql-workloadgroups-2019-06-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * All requests target the Azure Resource Manager host of the OpenAPI document.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the workload groups OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups",
    operationId: "WorkloadGroups_ListByDatabase",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}",
    operationId: "WorkloadGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}",
    operationId: "WorkloadGroups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups/{workloadGroupName}",
    operationId: "WorkloadGroups_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** ARM resource envelope shared by every workload group response. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** ARM proxy resource envelope. */
export interface ProxyResource extends Resource {}

/** Tunables of a workload group (mirrors sys.workload_management_workload_groups). */
export interface WorkloadGroupProperties {
  readonly importance?: string;
  readonly maxResourcePercent?: number;
  readonly maxResourcePercentPerRequest?: number;
  readonly minResourcePercent?: number;
  readonly minResourcePercentPerRequest?: number;
  readonly queryExecutionTimeout?: number;
}

/** Workload group resource. */
export interface WorkloadGroup extends ProxyResource {
  readonly properties?: WorkloadGroupProperties;
}

/** Paged list of workload groups. */
export interface WorkloadGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly WorkloadGroup[];
}

/** Outcome of a long-running delete operation. */
export interface WorkloadGroupDeleteResult {
  readonly status: number;
  /** `true` when the service accepted the delete and it is still running (202). */
  readonly accepted: boolean;
  /** `true` when the workload group did not exist (204). */
  readonly notFound: boolean;
  readonly retryAfter?: string;
}

/** Constructor options for {@link WorkloadGroupsClient}. */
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

/** Identifiers addressing a single workload group. */
export interface WorkloadGroupRef {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serverName: string;
  readonly databaseName: string;
  readonly workloadGroupName: string;
}

/** Identifiers addressing the workload group collection of a database. */
export type WorkloadGroupCollectionRef = Omit<WorkloadGroupRef, "workloadGroupName">;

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
const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups";
const ITEM_PATH = `${COLLECTION_PATH}/{workloadGroupName}`;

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

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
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
 * Typed client for the Azure SQL workload groups management API.
 *
 * @example
 * const client = new WorkloadGroupsClient({ token: process.env.AZURE_TOKEN });
 * const groups = await client.listByDatabase({
 *   subscriptionId: "00000000-0000-0000-0000-000000000000",
 *   resourceGroupName: "rg",
 *   serverName: "srv",
 *   databaseName: "db",
 * });
 */
export class WorkloadGroupsClient {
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

  /** `GET .../workloadGroups` - gets the list of workload groups of a database. */
  async listByDatabase(
    ref: WorkloadGroupCollectionRef,
    options: RequestOptions = {}
  ): Promise<WorkloadGroupListResult> {
    const path = fillPath(COLLECTION_PATH, { ...ref });
    return this.send<WorkloadGroupListResult>("GET", path, { signal: options.signal });
  }

  /** `GET .../workloadGroups/{workloadGroupName}` - gets a workload group. */
  async get(ref: WorkloadGroupRef, options: RequestOptions = {}): Promise<WorkloadGroup> {
    const path = fillPath(ITEM_PATH, { ...ref });
    return this.send<WorkloadGroup>("GET", path, { signal: options.signal });
  }

  /** `PUT .../workloadGroups/{workloadGroupName}` - creates or updates a workload group. */
  async createOrUpdate(
    ref: WorkloadGroupRef,
    body: WorkloadGroup,
    options: RequestOptions = {}
  ): Promise<WorkloadGroup> {
    const path = fillPath(ITEM_PATH, { ...ref });
    return this.send<WorkloadGroup>("PUT", path, { body, signal: options.signal });
  }

  /** `DELETE .../workloadGroups/{workloadGroupName}` - deletes a workload group. */
  async delete(ref: WorkloadGroupRef, options: RequestOptions = {}): Promise<WorkloadGroupDeleteResult> {
    const path = fillPath(ITEM_PATH, { ...ref });
    const result = await this.sendRaw("DELETE", path, { signal: options.signal });
    const retryAfter = result.headers.get("Retry-After");
    return {
      status: result.status,
      accepted: result.status === 202,
      notFound: result.status === 204,
      ...(retryAfter === null ? {} : { retryAfter }),
    };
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

/** Convenience factory mirroring `new WorkloadGroupsClient(options)`. */
export function createClient(options: ClientOptions = {}): WorkloadGroupsClient {
  return new WorkloadGroupsClient(options);
}
