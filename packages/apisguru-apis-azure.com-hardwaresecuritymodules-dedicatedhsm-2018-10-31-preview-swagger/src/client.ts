/**
 * Zero-dependency TypeScript SDK for the Azure Dedicated HSM Resource Provider
 * (`apisguru-apis-azure.com-hardwaresecuritymodules-dedicatedhsm-2018-10-31-preview-swagger`).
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
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs",
    operationId: "DedicatedHsm_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs",
    operationId: "DedicatedHsm_ListByResourceGroup",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
    operationId: "DedicatedHsm_Delete",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
    operationId: "DedicatedHsm_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
    operationId: "DedicatedHsm_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/{name}",
    operationId: "DedicatedHsm_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The API version pinned by this OpenAPI document. */
export const API_VERSION = "2018-10-31-preview";

/** SKU of the dedicated HSM device. */
export interface Sku {
  readonly name?: "SafeNet Luna Network HSM A790";
}

/** A reference to another ARM entity (for example a subnet). */
export interface ApiEntityReference {
  readonly id?: string;
}

/** One network interface attached to a dedicated HSM. */
export interface NetworkInterface {
  readonly id?: string;
  readonly privateIpAddress?: string;
}

/** Network profile of a dedicated HSM. */
export interface NetworkProfile {
  readonly networkInterfaces?: readonly NetworkInterface[];
  readonly subnet?: ApiEntityReference;
}

/** Provisioning states reported by the resource provider. */
export type ProvisioningState =
  | "Succeeded"
  | "Provisioning"
  | "Allocating"
  | "Connecting"
  | "Failed"
  | "CheckingQuota"
  | "Deleting";

/** Properties of a dedicated HSM. */
export interface DedicatedHsmProperties {
  readonly networkProfile?: NetworkProfile;
  readonly provisioningState?: ProvisioningState;
  readonly stampId?: string;
  readonly statusMessage?: string;
}

/** Dedicated HSM resource. */
export interface DedicatedHsm {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
  readonly type?: string;
  readonly zones?: readonly string[];
  readonly properties?: DedicatedHsmProperties;
}

/** Patchable properties of a dedicated HSM. */
export interface DedicatedHsmPatchParameters {
  readonly tags?: Record<string, string>;
}

/** Paged list of dedicated HSMs. */
export interface DedicatedHsmListResult {
  readonly nextLink?: string;
  readonly value?: readonly DedicatedHsm[];
}

/** Nested error detail returned by the resource provider. */
export interface ErrorDetail {
  readonly code?: string;
  readonly message?: string;
  readonly innererror?: ErrorDetail;
}

/** Error envelope returned by the resource provider. */
export interface DedicatedHsmError {
  readonly error?: ErrorDetail;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Subscription id used when a call does not provide one. */
  subscriptionId?: string;
  /** Bearer token sent in the `Authorization` header. */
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

/** Common ARM path parameters. */
export interface SubscriptionScope {
  subscriptionId?: string;
}

/** ARM path parameters scoped to a resource group. */
export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

/** ARM path parameters identifying one dedicated HSM. */
export interface HsmScope extends ResourceGroupScope {
  name: string;
}

/** Query parameters of the list operations. */
export interface ListParams {
  /** Maximum number of results to return. */
  top?: number;
  /** API version override (defaults to {@link API_VERSION}). */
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
 * Typed client for the Azure Dedicated HSM Resource Provider.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const hsms = await client.dedicatedHsmListByResourceGroup({ resourceGroupName: "hsm-group" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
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

  /** `GET /subscriptions/{subscriptionId}/providers/.../dedicatedHSMs`. */
  async dedicatedHsmListBySubscription(
    params: ListParams & SubscriptionScope = {},
    options: RequestOptions = {}
  ): Promise<DedicatedHsmListResult> {
    const subscriptionId = this.requireSubscription(params.subscriptionId);
    return this.request<DedicatedHsmListResult>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs`,
      { "$top": params.top, "api-version": params.apiVersion ?? API_VERSION },
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/.../dedicatedHSMs`. */
  async dedicatedHsmListByResourceGroup(
    params: ListParams & ResourceGroupScope,
    options: RequestOptions = {}
  ): Promise<DedicatedHsmListResult> {
    const subscriptionId = this.requireSubscription(params.subscriptionId);
    const group = encodeSegment(params.resourceGroupName, "resourceGroupName");
    return this.request<DedicatedHsmListResult>(
      "GET",
      `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/resourceGroups/${group}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs`,
      { "$top": params.top, "api-version": params.apiVersion ?? API_VERSION },
      options
    );
  }

  /** `GET .../dedicatedHSMs/{name}`. */
  async dedicatedHsmGet(
    params: HsmScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<DedicatedHsm> {
    return this.request<DedicatedHsm>(
      "GET",
      this.hsmPath(params),
      { "api-version": params.apiVersion ?? API_VERSION },
      options
    );
  }

  /** `PUT .../dedicatedHSMs/{name}`. */
  async dedicatedHsmCreateOrUpdate(
    params: HsmScope & { body: DedicatedHsm; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<DedicatedHsm> {
    return this.request<DedicatedHsm>(
      "PUT",
      this.hsmPath(params),
      { "api-version": params.apiVersion ?? API_VERSION },
      options,
      params.body
    );
  }

  /** `PATCH .../dedicatedHSMs/{name}`. */
  async dedicatedHsmUpdate(
    params: HsmScope & { body: DedicatedHsmPatchParameters; apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<DedicatedHsm> {
    return this.request<DedicatedHsm>(
      "PATCH",
      this.hsmPath(params),
      { "api-version": params.apiVersion ?? API_VERSION },
      options,
      params.body
    );
  }

  /** `DELETE .../dedicatedHSMs/{name}` (long-running operation). */
  async dedicatedHsmDelete(
    params: HsmScope & { apiVersion?: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      this.hsmPath(params),
      { "api-version": params.apiVersion ?? API_VERSION },
      options
    );
  }

  private hsmPath(params: HsmScope): string {
    const subscriptionId = this.requireSubscription(params.subscriptionId);
    const group = encodeSegment(params.resourceGroupName, "resourceGroupName");
    const name = encodeSegment(params.name, "name");
    return `/subscriptions/${encodeSegment(subscriptionId, "subscriptionId")}/resourceGroups/${group}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs/${name}`;
  }

  private requireSubscription(explicit: string | undefined): string {
    const subscriptionId = explicit ?? this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("Missing required subscriptionId");
    }
    return subscriptionId;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);

    for (let attempt = 0; ; attempt += 1) {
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

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
