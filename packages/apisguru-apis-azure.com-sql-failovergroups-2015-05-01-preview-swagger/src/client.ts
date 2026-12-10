/**
 * Zero-dependency TypeScript SDK for the Azure SQL Failover Groups API
 * (`apisguru-apis-azure.com-sql-failovergroups-2015-05-01-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups",
    operationId: "FailoverGroups_ListByServer",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
    operationId: "FailoverGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
    operationId: "FailoverGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
    operationId: "FailoverGroups_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}",
    operationId: "FailoverGroups_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}/failover",
    operationId: "FailoverGroups_Failover",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/failoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss",
    operationId: "FailoverGroups_ForceFailoverAllowDataLoss",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Local replication role of a failover group instance. */
export type FailoverGroupReplicationRole = "Primary" | "Secondary";

/** Failover policy of the read-only endpoint. */
export type ReadOnlyEndpointFailoverPolicy = "Disabled" | "Enabled";

/** Failover policy of the read-write endpoint. */
export type ReadWriteEndpointFailoverPolicy = "Manual" | "Automatic";

/** Read-only endpoint of the failover group instance. */
export interface FailoverGroupReadOnlyEndpoint {
  readonly failoverPolicy?: ReadOnlyEndpointFailoverPolicy;
}

/** Read-write endpoint of the failover group instance. */
export interface FailoverGroupReadWriteEndpoint {
  readonly failoverPolicy: ReadWriteEndpointFailoverPolicy;
  readonly failoverWithDataLossGracePeriodMinutes?: number;
}

/** Partner server information for the failover group. */
export interface PartnerInfo {
  readonly id: string;
  readonly location?: string;
  readonly replicationRole?: FailoverGroupReplicationRole;
}

/** Properties of a failover group. */
export interface FailoverGroupProperties {
  readonly databases?: readonly string[];
  readonly partnerServers: readonly PartnerInfo[];
  readonly readOnlyEndpoint?: FailoverGroupReadOnlyEndpoint;
  readonly readWriteEndpoint: FailoverGroupReadWriteEndpoint;
  readonly replicationRole?: FailoverGroupReplicationRole;
  readonly replicationState?: string;
}

/** A failover group resource. */
export interface FailoverGroup {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: FailoverGroupProperties;
}

/** A list of failover groups. */
export interface FailoverGroupListResult {
  readonly value?: readonly FailoverGroup[];
  readonly nextLink?: string;
}

/** Properties of a failover group update. */
export interface FailoverGroupUpdateProperties {
  readonly databases?: readonly string[];
  readonly readOnlyEndpoint?: FailoverGroupReadOnlyEndpoint;
  readonly readWriteEndpoint?: FailoverGroupReadWriteEndpoint;
}

/** A failover group update request. */
export interface FailoverGroupUpdate {
  readonly tags?: Readonly<Record<string, string>>;
  readonly properties?: FailoverGroupUpdateProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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

/** Path parameters shared by every failover group operation. */
export interface FailoverGroupScope {
  subscriptionId: string;
  resourceGroupName: string;
  serverName: string;
  apiVersion?: string;
}

/** Options accepted by `FailoverGroups_ListByServer`. */
export type FailoverGroupsListByServerParams = FailoverGroupScope;

/** Options accepted by the single failover group operations. */
export interface FailoverGroupNameParams extends FailoverGroupScope {
  failoverGroupName: string;
}

/** Options accepted by `FailoverGroups_CreateOrUpdate`. */
export interface FailoverGroupsCreateOrUpdateParams extends FailoverGroupNameParams {
  body: FailoverGroup;
}

/** Options accepted by `FailoverGroups_Update`. */
export interface FailoverGroupsUpdateParams extends FailoverGroupNameParams {
  body: FailoverGroupUpdate;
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
const DEFAULT_API_VERSION = "2015-05-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure SQL Failover Groups API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.failoverGroupsListByServer({
 *   subscriptionId: sub,
 *   resourceGroupName: "Default",
 *   serverName: "primary-server",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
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

  /** `GET .../failoverGroups` — lists the failover groups in a server. */
  async failoverGroupsListByServer(
    params: FailoverGroupsListByServerParams,
    options: RequestOptions = {}
  ): Promise<FailoverGroupListResult> {
    return this.request<FailoverGroupListResult>(
      "GET",
      this.scopePath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `GET .../failoverGroups/{failoverGroupName}` — gets a failover group. */
  async failoverGroupsGet(
    params: FailoverGroupNameParams,
    options: RequestOptions = {}
  ): Promise<FailoverGroup> {
    return this.request<FailoverGroup>(
      "GET",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `PUT .../failoverGroups/{failoverGroupName}` — creates or updates a failover group. */
  async failoverGroupsCreateOrUpdate(
    params: FailoverGroupsCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<FailoverGroup> {
    return this.request<FailoverGroup>(
      "PUT",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `PATCH .../failoverGroups/{failoverGroupName}` — updates a failover group. */
  async failoverGroupsUpdate(
    params: FailoverGroupsUpdateParams,
    options: RequestOptions = {}
  ): Promise<FailoverGroup> {
    return this.request<FailoverGroup>(
      "PATCH",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /** `DELETE .../failoverGroups/{failoverGroupName}` — deletes a failover group. */
  async failoverGroupsDelete(
    params: FailoverGroupNameParams,
    options: RequestOptions = {}
  ): Promise<FailoverGroup | undefined> {
    return this.request<FailoverGroup | undefined>(
      "DELETE",
      this.groupPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../failoverGroups/{failoverGroupName}/failover` — planned failover to this server. */
  async failoverGroupsFailover(
    params: FailoverGroupNameParams,
    options: RequestOptions = {}
  ): Promise<FailoverGroup> {
    return this.request<FailoverGroup>(
      "POST",
      `${this.groupPath(params)}/failover`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /** `POST .../failoverGroups/{failoverGroupName}/forceFailoverAllowDataLoss` — forced failover. */
  async failoverGroupsForceFailoverAllowDataLoss(
    params: FailoverGroupNameParams,
    options: RequestOptions = {}
  ): Promise<FailoverGroup> {
    return this.request<FailoverGroup>(
      "POST",
      `${this.groupPath(params)}/forceFailoverAllowDataLoss`,
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private scopePath(params: FailoverGroupScope): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Sql/servers/" +
      `${encodeSegment(params.serverName, "serverName")}/failoverGroups`
    );
  }

  private groupPath(params: FailoverGroupNameParams): string {
    return `${this.scopePath(params)}/${encodeSegment(params.failoverGroupName, "failoverGroupName")}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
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
