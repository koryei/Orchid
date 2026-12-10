/**
 * Zero-dependency TypeScript SDK for the Azure Network Application Security
 * Group API (`apisguru-apis-azure.com-network-applicationsecuritygroup-2019-04-01-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups",
    operationId: "ApplicationSecurityGroups_ListAll",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups",
    operationId: "ApplicationSecurityGroups_List",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    operationId: "ApplicationSecurityGroups_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    operationId: "ApplicationSecurityGroups_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    operationId: "ApplicationSecurityGroups_UpdateTags",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups/{applicationSecurityGroupName}",
    operationId: "ApplicationSecurityGroups_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Properties shared by every Azure resource envelope. */
export interface AzureResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly etag?: string;
}

/** Application security group properties. */
export interface ApplicationSecurityGroupPropertiesFormat {
  readonly provisioningState?: string;
  readonly resourceGuid?: string;
}

/** An application security group in a resource group. */
export interface ApplicationSecurityGroup extends AzureResource {
  readonly properties?: ApplicationSecurityGroupPropertiesFormat;
}

/** A list of application security groups. */
export interface ApplicationSecurityGroupListResult {
  readonly value?: readonly ApplicationSecurityGroup[];
  readonly nextLink?: string;
}

/** Tags object accepted by the PATCH operation. */
export interface TagsObject {
  readonly tags?: Record<string, string>;
}

/** Path parameters shared by every resource-scoped operation. */
export interface ResourcePathParams {
  subscriptionId: string;
  resourceGroupName: string;
  applicationSecurityGroupName: string;
}

/** Path parameters for the subscription-wide list operation. */
export interface SubscriptionPathParams {
  subscriptionId: string;
}

/** Path parameters for the resource-group-wide list operation. */
export interface ResourceGroupPathParams {
  subscriptionId: string;
  resourceGroupName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Client API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token (Azure AD access token) sent as `Authorization`. */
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
const DEFAULT_API_VERSION = "2019-04-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const EMPTY_STATUS = new Set<number>([202, 204]);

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

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for the Azure Network Application Security Group API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const groups = await client.applicationSecurityGroupsListAll({ subscriptionId: "subid" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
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

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationSecurityGroups` */
  applicationSecurityGroupsListAll(
    params: SubscriptionPathParams,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/providers/Microsoft.Network/applicationSecurityGroups`;
    return this.request<ApplicationSecurityGroupListResult>("GET", path, options);
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationSecurityGroups` */
  applicationSecurityGroupsList(
    params: ResourceGroupPathParams,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroupListResult> {
    const path = `/subscriptions/${encodeSegment(params.subscriptionId)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.Network/applicationSecurityGroups`;
    return this.request<ApplicationSecurityGroupListResult>("GET", path, options);
  }

  /** `GET /.../{applicationSecurityGroupName}` */
  applicationSecurityGroupsGet(
    params: ResourcePathParams,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>("GET", this.groupPath(params), options);
  }

  /** `PUT /.../{applicationSecurityGroupName}` */
  applicationSecurityGroupsCreateOrUpdate(
    params: ResourcePathParams,
    body: ApplicationSecurityGroup,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>("PUT", this.groupPath(params), options, body);
  }

  /** `PATCH /.../{applicationSecurityGroupName}` */
  applicationSecurityGroupsUpdateTags(
    params: ResourcePathParams,
    body: TagsObject,
    options: RequestOptions = {}
  ): Promise<ApplicationSecurityGroup> {
    return this.request<ApplicationSecurityGroup>("PATCH", this.groupPath(params), options, body);
  }

  /** `DELETE /.../{applicationSecurityGroupName}` */
  async applicationSecurityGroupsDelete(
    params: ResourcePathParams,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("DELETE", this.groupPath(params), options);
  }

  private groupPath(params: ResourcePathParams): string {
    return `/subscriptions/${encodeSegment(params.subscriptionId)}/resourceGroups/${encodeSegment(
      params.resourceGroupName
    )}/providers/Microsoft.Network/applicationSecurityGroups/${encodeSegment(params.applicationSecurityGroupName)}`;
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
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
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();

        if (response.ok) {
          if (EMPTY_STATUS.has(response.status) || text.length === 0) {
            return undefined as T;
          }
          return parseBody(text, true) as T;
        }
        const parsed = parseBody(text, false);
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
