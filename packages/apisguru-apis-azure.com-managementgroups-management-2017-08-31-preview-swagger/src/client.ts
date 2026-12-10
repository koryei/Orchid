/**
 * Zero-dependency TypeScript SDK for the Azure Management Groups API
 * (`apisguru-apis-azure.com-managementgroups-management-2017-08-31-preview-swagger`).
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
    path: "/providers/Microsoft.Management/managementGroups",
    operationId: "ManagementGroups_List",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Get",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/operations",
    operationId: "Operations_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The kind of a management group or of one of its descendants. */
export type ManagementGroupType = "Enrollment" | "Department" | "Account" | "Subscription";

/** Values accepted by the `$expand` query parameter. */
export type ExpandParameter = "children";

/** The unique identifier of a child management group or subscription. */
export interface ManagementGroupChildInfo {
  readonly childId?: string;
  readonly childType?: ManagementGroupType;
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** A descendant of a management group when the hierarchy is requested. */
export interface ManagementGroupRecursiveChildInfo {
  readonly childId?: string;
  readonly childType?: ManagementGroupType;
  readonly children?: readonly ManagementGroupRecursiveChildInfo[];
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** The parent of a management group. */
export interface ParentGroupInfo {
  readonly displayName?: string;
  readonly parentId?: string;
}

/** The details of a management group. */
export interface ManagementGroupDetailsProperties {
  readonly managementGroupType?: ManagementGroupType;
  readonly parent?: ParentGroupInfo;
  readonly updatedBy?: string;
  readonly updatedTime?: string;
  readonly version?: number;
}

/** The generic properties of a management group. */
export interface ManagementGroupProperties {
  readonly details?: ManagementGroupDetailsProperties;
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** The properties of a management group including direct children. */
export interface ManagementGroupPropertiesWithChildren {
  readonly children?: readonly ManagementGroupChildInfo[];
  readonly details?: ManagementGroupDetailsProperties;
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** The properties of a management group including the full hierarchy. */
export interface ManagementGroupPropertiesWithHierarchy {
  readonly children?: readonly ManagementGroupRecursiveChildInfo[];
  readonly details?: ManagementGroupDetailsProperties;
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** The generic properties of a management group resource. */
export interface ManagementGroupInfoProperties {
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** A management group entry of a list response. */
export interface ManagementGroupInfo {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupInfoProperties;
  readonly type?: string;
}

/** The result of listing management groups. */
export interface ManagementGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagementGroupInfo[];
}

/** The management group details. */
export interface ManagementGroup {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupProperties;
  readonly type?: string;
}

/** The management group details including direct children. */
export interface ManagementGroupWithChildren {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupPropertiesWithChildren;
  readonly type?: string;
}

/** The management group details including the full hierarchy. */
export interface ManagementGroupWithHierarchy {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupPropertiesWithHierarchy;
  readonly type?: string;
}

/** Display metadata of a Management REST API operation. */
export interface OperationDisplay {
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** A Management REST API operation. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Result listing operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** The details of an error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** The error object. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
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

/** Options accepted by `ManagementGroups_List`. */
export interface ManagementGroupsListParams {
  apiVersion?: string;
  skiptoken?: string;
}

/** Options accepted by `ManagementGroups_Get`. */
export interface ManagementGroupsGetParams {
  groupId: string;
  apiVersion?: string;
  expand?: ExpandParameter;
  recurse?: boolean;
}

/** Options accepted by `Operations_List`. */
export interface OperationsListParams {
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-08-31-preview";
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
 * Typed client for the Azure Management Groups API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const groups = await client.managementGroupsList({});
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

  /** `GET /providers/Microsoft.Management/managementGroups` — list management groups for the authenticated user. */
  async managementGroupsList(
    params: ManagementGroupsListParams = {},
    options: RequestOptions = {}
  ): Promise<ManagementGroupListResult> {
    return this.request<ManagementGroupListResult>(
      "GET",
      "/providers/Microsoft.Management/managementGroups",
      { "api-version": params.apiVersion ?? this.apiVersion, $skiptoken: params.skiptoken },
      undefined,
      options
    );
  }

  /**
   * `GET /providers/Microsoft.Management/managementGroups/{groupId}` — get the
   * details of one management group, optionally expanding children and
   * recursing through the whole hierarchy.
   */
  async managementGroupsGet(
    params: ManagementGroupsGetParams,
    options: RequestOptions = {}
  ): Promise<ManagementGroupWithHierarchy> {
    const path = `/providers/Microsoft.Management/managementGroups/${encodeSegment(
      params.groupId,
      "groupId"
    )}`;
    return this.request<ManagementGroupWithHierarchy>(
      "GET",
      path,
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $expand: params.expand,
        $recurse: params.recurse,
      },
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/operations` — list the available management REST API operations. */
  async operationsList(
    params: OperationsListParams = {},
    options: RequestOptions = {}
  ): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Management/operations",
      { "api-version": params.apiVersion ?? this.apiVersion },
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
