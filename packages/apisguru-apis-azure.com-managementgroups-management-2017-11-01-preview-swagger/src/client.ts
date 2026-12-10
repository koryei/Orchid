/**
 * Zero-dependency TypeScript SDK for the Azure Management Groups API
 * (`apisguru-apis-azure.com-managementgroups-management-2017-11-01-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import type { RequestOptions } from "./request-options";

export type { RequestOptions } from "./request-options";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/providers/Microsoft.Management/managementGroups", operationId: "ManagementGroups_List" },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Delete",
  },
  {
    method: "GET",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Get",
  },
  {
    method: "PATCH",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_Update",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}",
    operationId: "ManagementGroups_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
    operationId: "ManagementGroupSubscriptions_Delete",
  },
  {
    method: "PUT",
    path: "/providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}",
    operationId: "ManagementGroupSubscriptions_Create",
  },
  { method: "GET", path: "/providers/Microsoft.Management/operations", operationId: "Operations_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The type of child resource. */
export type ManagementGroupChildType = "ManagementGroup" | "Subscription";

/** The child information of a management group. */
export interface ManagementGroupChildInfo {
  readonly childId?: string;
  readonly childType?: ManagementGroupChildType;
  readonly children?: readonly ManagementGroupChildInfo[];
  readonly displayName?: string;
}

/** The parent management group reference. */
export interface ParentGroupInfo {
  readonly displayName?: string;
  readonly parentId?: string;
}

/** The details of a management group. */
export interface ManagementGroupDetails {
  readonly parent?: ParentGroupInfo;
  readonly updatedBy?: string;
  readonly updatedTime?: string;
  readonly version?: number;
}

/** The generic properties of a management group. */
export interface ManagementGroupProperties {
  readonly children?: readonly ManagementGroupChildInfo[];
  readonly details?: ManagementGroupDetails;
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** The management group details. */
export interface ManagementGroup {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupProperties;
  readonly type?: string;
}

/** The generic properties of a management group summary. */
export interface ManagementGroupInfoProperties {
  readonly displayName?: string;
  readonly tenantId?: string;
}

/** The management group resource summary. */
export interface ManagementGroupInfo {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ManagementGroupInfoProperties;
  readonly type?: string;
}

/** Describes the result of the request to list management groups. */
export interface ManagementGroupListResult {
  readonly nextLink?: string;
  readonly value?: readonly ManagementGroupInfo[];
}

/** Management group creation parameters. */
export interface CreateManagementGroupRequest {
  readonly displayName?: string;
  readonly parentId?: string;
}

/** The details of the error. */
export interface ErrorDetails {
  readonly code?: string;
  readonly message?: string;
}

/** The error object. */
export interface ErrorResponse {
  readonly error?: ErrorDetails;
}

/** Display metadata of a Microsoft.Management operation. */
export interface OperationDisplay {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** Operation supported by the Microsoft.Management resource provider. */
export interface Operation {
  readonly display?: OperationDisplay;
  readonly name?: string;
}

/** Describes the result of the request to list Microsoft.Management operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** ARM api-version query value, defaults to `2017-11-01-preview`. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Options for management group reads and listings. */
export interface ManagementGroupParams {
  /** `$expand=children` requests child resources in the payload. */
  expand?: "children";
  /** `$recurse=true` requests the entire hierarchy in the payload. */
  recurse?: boolean;
  /** Page continuation token from a previous `nextLink`. */
  skipToken?: string;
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
const DEFAULT_API_VERSION = "2017-11-01-preview";
const GROUPS_PREFIX = "/providers/Microsoft.Management/managementGroups";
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

function segment(value: string): string {
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0 || encoded === "." || encoded === "..") {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encoded;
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
 * const groups = await client.listManagementGroups();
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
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

  /** `GET /providers/Microsoft.Management/managementGroups` */
  async listManagementGroups(
    params: ManagementGroupParams = {},
    options: RequestOptions = {}
  ): Promise<ManagementGroupListResult> {
    return this.request<ManagementGroupListResult>("GET", GROUPS_PREFIX, this.groupQuery(params), undefined, options);
  }

  /** `GET /providers/Microsoft.Management/managementGroups/{groupId}` */
  async getManagementGroup(
    groupId: string,
    params: ManagementGroupParams = {},
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    return this.request<ManagementGroup>("GET", this.groupPath(groupId), this.groupQuery(params), undefined, options);
  }

  /** `PUT /providers/Microsoft.Management/managementGroups/{groupId}` */
  async createOrUpdateManagementGroup(
    groupId: string,
    body: CreateManagementGroupRequest,
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    return this.request<ManagementGroup>("PUT", this.groupPath(groupId), {}, body, options);
  }

  /** `PATCH /providers/Microsoft.Management/managementGroups/{groupId}` */
  async updateManagementGroup(
    groupId: string,
    body: CreateManagementGroupRequest,
    options: RequestOptions = {}
  ): Promise<ManagementGroup> {
    return this.request<ManagementGroup>("PATCH", this.groupPath(groupId), {}, body, options);
  }

  /** `DELETE /providers/Microsoft.Management/managementGroups/{groupId}` */
  async deleteManagementGroup(groupId: string, options: RequestOptions = {}): Promise<void> {
    await this.request<unknown>("DELETE", this.groupPath(groupId), {}, undefined, options);
  }

  /** `PUT /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}` */
  async createManagementGroupSubscription(
    groupId: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "PUT",
      `${this.groupPath(groupId)}/subscriptions/${segment(subscriptionId)}`,
      {},
      undefined,
      options
    );
  }

  /** `DELETE /providers/Microsoft.Management/managementGroups/{groupId}/subscriptions/{subscriptionId}` */
  async deleteManagementGroupSubscription(
    groupId: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `${this.groupPath(groupId)}/subscriptions/${segment(subscriptionId)}`,
      {},
      undefined,
      options
    );
  }

  /** `GET /providers/Microsoft.Management/operations` */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.Management/operations",
      {},
      undefined,
      options
    );
  }

  private groupPath(groupId: string): string {
    return `${GROUPS_PREFIX}/${segment(groupId)}`;
  }

  private groupQuery(params: ManagementGroupParams): Record<string, QueryValue> {
    return {
      "$expand": params.expand,
      "$recurse": params.recurse,
      "$skiptoken": params.skipToken,
    };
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
        if (options.cacheControl !== undefined) {
          headers.set("Cache-Control", sanitizeHeaderValue(options.cacheControl));
        }
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
