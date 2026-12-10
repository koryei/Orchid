/**
 * Zero-dependency TypeScript SDK for the Azure SQL instance failover groups API
 * (`apisguru-apis-azure.com-sql-instancefailovergroups-2017-10-01-preview-swagger`).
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
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups",
    operationId: "InstanceFailoverGroups_ListByLocation",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}",
    operationId: "InstanceFailoverGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}",
    operationId: "InstanceFailoverGroups_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}",
    operationId: "InstanceFailoverGroups_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}/failover",
    operationId: "InstanceFailoverGroups_Failover",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/locations/{locationName}/instanceFailoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss",
    operationId: "InstanceFailoverGroups_ForceFailoverAllowDataLoss",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Base shape of every Azure Resource Manager resource. */
export interface ArmResource {
  id?: string;
  name?: string;
  type?: string;
}

/** Pairs of managed instances in a failover group. */
export interface ManagedInstancePairInfo {
  partnerManagedInstanceId?: string;
  primaryManagedInstanceId?: string;
}

/** Partner region information for a failover group. */
export interface PartnerRegionInfo {
  location?: string;
  replicationRole?: "Primary" | "Secondary";
}

/** Read-only endpoint of a failover group instance. */
export interface InstanceFailoverGroupReadOnlyEndpoint {
  failoverPolicy?: "Disabled" | "Enabled";
}

/** Read-write endpoint of a failover group instance. */
export interface InstanceFailoverGroupReadWriteEndpoint {
  failoverPolicy: "Manual" | "Automatic";
  failoverWithDataLossGracePeriodMinutes?: number;
}

/** Properties of an instance failover group. */
export interface InstanceFailoverGroupProperties {
  managedInstancePairs: ManagedInstancePairInfo[];
  partnerRegions: PartnerRegionInfo[];
  readOnlyEndpoint?: InstanceFailoverGroupReadOnlyEndpoint;
  readWriteEndpoint: InstanceFailoverGroupReadWriteEndpoint;
  replicationRole?: "Primary" | "Secondary";
  replicationState?: string;
}

/** An instance failover group. */
export interface InstanceFailoverGroup extends ArmResource {
  properties?: InstanceFailoverGroupProperties;
}

/** A page of instance failover groups. */
export interface InstanceFailoverGroupListResult {
  nextLink?: string;
  value?: InstanceFailoverGroup[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** ARM API version, defaults to `2017-10-01-preview`. */
  apiVersion?: string;
  /** Default subscription id used by subscription-scoped operations. */
  subscriptionId?: string;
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

/** Location-scoped addressing shared by every operation of this API. */
export interface LocationScope {
  subscriptionId?: string;
  resourceGroupName: string;
  locationName: string;
}

/** Options accepted by `InstanceFailoverGroups_Get`, `_Delete` and the failover operations. */
export interface FailoverGroupScope extends LocationScope {
  failoverGroupName: string;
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
const DEFAULT_API_VERSION = "2017-10-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const FAILOVER_GROUPS = "instanceFailoverGroups";

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the Azure SQL instance failover groups API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: process.env.AZURE_SUBSCRIPTION_ID });
 * const groups = await client.listByLocation({ resourceGroupName: "Default", locationName: "Japan East" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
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

  private subscriptionOf(subscriptionId: string | undefined): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) {
      throw new Error("Missing required path parameter: subscriptionId");
    }
    return resolved;
  }

  private locationPath(scope: LocationScope): string {
    const sub = this.subscriptionOf(scope.subscriptionId);
    return `/subscriptions/${encodeSegment(sub)}/resourceGroups/${encodeSegment(
      scope.resourceGroupName
    )}/providers/Microsoft.Sql/locations/${encodeSegment(scope.locationName)}/${FAILOVER_GROUPS}`;
  }

  private failoverGroupPath(scope: FailoverGroupScope): string {
    return `${this.locationPath(scope)}/${encodeSegment(scope.failoverGroupName)}`;
  }

  /** `GET .../instanceFailoverGroups` — list the failover groups in a location. */
  async listByLocation(
    scope: LocationScope,
    options: RequestOptions = {}
  ): Promise<InstanceFailoverGroupListResult> {
    return this.request<InstanceFailoverGroupListResult>("GET", this.locationPath(scope), {}, undefined, options);
  }

  /** `DELETE .../instanceFailoverGroups/{failoverGroupName}` — delete a failover group. */
  async delete(scope: FailoverGroupScope, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.failoverGroupPath(scope), {}, undefined, options);
  }

  /** `GET .../instanceFailoverGroups/{failoverGroupName}` — get a failover group. */
  async get(scope: FailoverGroupScope, options: RequestOptions = {}): Promise<InstanceFailoverGroup> {
    return this.request<InstanceFailoverGroup>("GET", this.failoverGroupPath(scope), {}, undefined, options);
  }

  /** `PUT .../instanceFailoverGroups/{failoverGroupName}` — create or update a failover group. */
  async createOrUpdate(
    scope: FailoverGroupScope,
    body: InstanceFailoverGroup,
    options: RequestOptions = {}
  ): Promise<InstanceFailoverGroup> {
    return this.request<InstanceFailoverGroup>(
      "PUT",
      this.failoverGroupPath(scope),
      {},
      body,
      options
    );
  }

  /** `POST .../instanceFailoverGroups/{failoverGroupName}/failover` — planned failover. */
  async failover(scope: FailoverGroupScope, options: RequestOptions = {}): Promise<InstanceFailoverGroup> {
    return this.request<InstanceFailoverGroup>(
      "POST",
      `${this.failoverGroupPath(scope)}/failover`,
      {},
      undefined,
      options
    );
  }

  /** `POST .../instanceFailoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss` — forced failover. */
  async forceFailoverAllowDataLoss(
    scope: FailoverGroupScope,
    options: RequestOptions = {}
  ): Promise<InstanceFailoverGroup> {
    return this.request<InstanceFailoverGroup>(
      "POST",
      `${this.failoverGroupPath(scope)}/forceFailoverAllowDataLoss`,
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, "api-version": this.apiVersion });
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
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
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
