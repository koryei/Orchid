/**
 * Zero-dependency TypeScript SDK for the Azure Storage Management Policies
 * Resource Provider (`apisguru-apis-azure.com-storage-managementpolicy-2018-03-01-preview-swagger`).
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
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
    operationId: "ManagementPolicies_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
    operationId: "ManagementPolicies_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Storage/storageAccounts/{accountName}/managementPolicies/{managementPolicyName}",
    operationId: "ManagementPolicies_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The name of the Storage Account Management Policy; it is always `default`. */
export type ManagementPolicyName = "default";

/** Arbitrary JSON object as accepted for policy payloads. */
export type JsonObject = Record<string, unknown>;

/** A lifecycle rule action threshold expressed in days. */
export interface DateAfterModification {
  readonly daysAfterModificationGreaterThan?: number;
}

/** A lifecycle rule action threshold for snapshots. */
export interface DateAfterCreation {
  readonly daysAfterCreationGreaterThan?: number;
}

/** Base blob actions of a lifecycle rule. */
export interface ManagementPolicyBaseBlob {
  readonly delete?: DateAfterModification;
  readonly tierToArchive?: DateAfterModification;
  readonly tierToCool?: DateAfterModification;
}

/** Snapshot actions of a lifecycle rule. */
export interface ManagementPolicySnapShot {
  readonly delete?: DateAfterCreation;
}

/** Actions performed by a lifecycle rule. */
export interface ManagementPolicyAction {
  readonly baseBlob?: ManagementPolicyBaseBlob;
  readonly snapshot?: ManagementPolicySnapShot;
}

/** Filters narrowing which blobs a lifecycle rule applies to. */
export interface ManagementPolicyFilter {
  readonly blobTypes?: readonly string[];
  readonly prefixMatch?: readonly string[];
}

/** One lifecycle rule of a management policy. */
export interface ManagementPolicyRule {
  readonly definition?: {
    readonly actions?: ManagementPolicyAction;
    readonly filters?: ManagementPolicyFilter;
  };
  readonly name?: string;
  readonly type?: string;
}

/** The management policy document (rules plus schema version). */
export interface ManagementPolicySchema {
  readonly rules?: readonly ManagementPolicyRule[];
  readonly version?: string;
}

/** The Storage Account ManagementPolicies Rules, in JSON format. */
export interface ManagementPoliciesRules {
  readonly policy?: JsonObject;
}

/** Request body for `ManagementPolicies_CreateOrUpdate`. */
export interface ManagementPoliciesRulesSetParameter {
  readonly properties?: ManagementPoliciesRules;
}

/** Properties of a management policy resource. */
export interface StorageAccountManagementPoliciesRulesProperty {
  readonly lastModifiedTime?: string;
  readonly policy?: JsonObject;
}

/** The Get Storage Account ManagementPolicies operation response. */
export interface StorageAccountManagementPolicies {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: StorageAccountManagementPoliciesRulesProperty;
  readonly type?: string;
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

/** Path parameters shared by every management policy operation. */
export interface ManagementPoliciesParams {
  subscriptionId: string;
  resourceGroupName: string;
  accountName: string;
  managementPolicyName: ManagementPolicyName;
  apiVersion?: string;
}

/** Options accepted by `ManagementPolicies_CreateOrUpdate`. */
export interface ManagementPoliciesCreateOrUpdateParams extends ManagementPoliciesParams {
  body: ManagementPoliciesRulesSetParameter;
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
const DEFAULT_API_VERSION = "2018-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const POLICY_PATH_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.Storage/storageAccounts/{accountName}" +
  "/managementPolicies/{managementPolicyName}";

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
  if (value === "." || value === "..") {
    throw new Error(`Invalid path parameter (dot segment): ${label}`);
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
 * Typed client for the Azure Storage Management Policies Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const policy = await client.managementPoliciesGet({
 *   subscriptionId: sub,
 *   resourceGroupName: "rg",
 *   accountName: "sto288",
 *   managementPolicyName: "default",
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

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * The path is resolved relative to the configured base URL and the resulting
   * origin is compared with the base origin so protocol-relative (`//host`) or
   * absolute paths can never redirect credentials to another host.
   */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl : `${this.baseUrl}/`;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    const url = new URL(path, baseUrl);
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** The concrete request path for a management policy operation. */
  policyPath(params: ManagementPoliciesParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Storage/storageAccounts" +
      `/${encodeSegment(params.accountName, "accountName")}` +
      `/managementPolicies/${encodeSegment(params.managementPolicyName, "managementPolicyName")}`
    );
  }

  /**
   * `GET .../managementPolicies/{managementPolicyName}` — gets the data policy
   * rules associated with the specified storage account.
   */
  async managementPoliciesGet(
    params: ManagementPoliciesParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountManagementPolicies> {
    return this.request<StorageAccountManagementPolicies>(
      "GET",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  /**
   * `PUT .../managementPolicies/{managementPolicyName}` — sets the data policy
   * rules associated with the specified storage account.
   */
  async managementPoliciesCreateOrUpdate(
    params: ManagementPoliciesCreateOrUpdateParams,
    options: RequestOptions = {}
  ): Promise<StorageAccountManagementPolicies> {
    return this.request<StorageAccountManagementPolicies>(
      "PUT",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      options
    );
  }

  /**
   * `DELETE .../managementPolicies/{managementPolicyName}` — deletes the data
   * policy rules associated with the specified storage account.
   */
  async managementPoliciesDelete(
    params: ManagementPoliciesParams,
    options: RequestOptions = {}
  ): Promise<undefined> {
    await this.request<undefined>(
      "DELETE",
      this.policyPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
    return undefined;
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

/** The OpenAPI path template shared by all management policy operations. */
export const MANAGEMENT_POLICY_PATH: string = POLICY_PATH_TEMPLATE;
