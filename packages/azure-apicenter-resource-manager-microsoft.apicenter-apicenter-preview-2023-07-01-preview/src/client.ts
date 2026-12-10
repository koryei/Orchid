/**
 * Zero-dependency TypeScript SDK for the Azure API Center resource provider
 * (`Microsoft.ApiCenter`, API version `2023-07-01-preview`).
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
  { method: "GET", path: "/providers/Microsoft.ApiCenter/operations", operationId: "Operations_List" },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services",
    operationId: "Services_ListBySubscription",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services",
    operationId: "Services_ListByResourceGroup",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
    operationId: "Services_Delete",
  },
];

/** Default API version of the Azure API Center resource provider. */
export const API_VERSION = "2023-07-01-preview";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Provisioning state of a service resource. */
export type ProvisioningState = "Succeeded" | "Failed" | "Canceled";

/** Properties of an API Center service. */
export interface ServiceProperties {
  readonly provisioningState?: ProvisioningState;
}

/** Identity attached to a service resource. */
export interface ManagedServiceIdentity {
  readonly type?: string;
  readonly principalId?: string;
  readonly tenantId?: string;
  readonly userAssignedIdentities?: Record<string, Record<string, string>>;
}

/** The service entity returned by the resource provider. */
export interface Service {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: ServiceProperties;
  readonly identity?: ManagedServiceIdentity;
}

/** A page of service entities. */
export interface ServiceCollection {
  readonly value: readonly Service[];
  readonly nextLink?: string;
}

/** A single resource-provider operation description. */
export interface Operation {
  readonly name?: string;
  readonly isDataAction?: boolean;
  readonly display?: { readonly provider?: string; readonly resource?: string; readonly operation?: string };
  readonly origin?: string;
}

/** A page of resource-provider operations. */
export interface OperationListResult {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** Body accepted by `Services_CreateOrUpdate`. */
export interface ServiceCreateOrUpdateBody {
  readonly properties?: ServiceProperties;
  readonly identity?: ManagedServiceIdentity;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** Body accepted by `Services_Update`. */
export interface ServiceUpdateBody {
  readonly properties?: ServiceProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** Management endpoint, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Subscription id used when a call does not supply one. */
  subscriptionId?: string;
  /** Access token sent as `Authorization: Bearer <token>`. */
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
  /** Overrides `API_VERSION` for the `api-version` query parameter. */
  apiVersion?: string;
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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SUBSCRIPTION_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;
const RESOURCE_GROUP_PATTERN = /^[A-Za-z0-9._()\-]{1,90}$/;
const SERVICE_NAME_PATTERN = /^[a-zA-Z0-9-]{1,64}$/;

function assertPattern(value: string, pattern: RegExp, label: string): string {
  if (!pattern.test(value)) {
    throw new Error(`Invalid ${label}: ${JSON.stringify(value)}`);
  }
  return value;
}

function encodeSegment(value: string): string {
  return encodeURIComponent(value);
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
 * Typed client for the Azure API Center resource provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId: sub });
 * const services = await client.servicesListBySubscription();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a known endpoint path plus query parameters. */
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

  /** Resolve a path template such as `/subscriptions/{subscriptionId}`. */
  private template(templatePath: string, params: Record<string, string>): string {
    return templatePath.replace(/\{([A-Za-z0-9_]+)\}/g, (match, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter ${key} for ${match}`);
      }
      return encodeSegment(value);
    });
  }

  private subscription(subscriptionId?: string): string {
    const value = subscriptionId ?? this.subscriptionId;
    if (!value) {
      throw new Error("subscriptionId is required");
    }
    return assertPattern(value, SUBSCRIPTION_PATTERN, "subscriptionId");
  }

  private resourceGroup(resourceGroupName: string): string {
    return assertPattern(resourceGroupName, RESOURCE_GROUP_PATTERN, "resourceGroupName");
  }

  private service(serviceName: string): string {
    return assertPattern(serviceName, SERVICE_NAME_PATTERN, "serviceName");
  }

  /** `GET /providers/Microsoft.ApiCenter/operations` — list provider operations. */
  async operationsList(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.request<OperationListResult>(
      "GET",
      "/providers/Microsoft.ApiCenter/operations",
      {},
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services` */
  async servicesListBySubscription(
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ServiceCollection> {
    const sub = this.subscription(subscriptionId);
    return this.request<ServiceCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiCenter/services",
      { subscriptionId: sub },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services` */
  async servicesListByResourceGroup(
    resourceGroupName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<ServiceCollection> {
    const sub = this.subscription(subscriptionId);
    const rg = this.resourceGroup(resourceGroupName);
    return this.request<ServiceCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services",
      { subscriptionId: sub, resourceGroupName: rg },
      undefined,
      options
    );
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}` */
  async servicesGet(
    resourceGroupName: string,
    serviceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Service> {
    const sub = this.subscription(subscriptionId);
    return this.request<Service>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      { subscriptionId: sub, resourceGroupName: this.resourceGroup(resourceGroupName), serviceName: this.service(serviceName) },
      undefined,
      options
    );
  }

  /** `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}` */
  async servicesCreateOrUpdate(
    resourceGroupName: string,
    serviceName: string,
    body: ServiceCreateOrUpdateBody,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Service> {
    const sub = this.subscription(subscriptionId);
    return this.request<Service>(
      "PUT",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      { subscriptionId: sub, resourceGroupName: this.resourceGroup(resourceGroupName), serviceName: this.service(serviceName) },
      body,
      options
    );
  }

  /** `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}` */
  async servicesUpdate(
    resourceGroupName: string,
    serviceName: string,
    body: ServiceUpdateBody,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<Service> {
    const sub = this.subscription(subscriptionId);
    return this.request<Service>(
      "PATCH",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      { subscriptionId: sub, resourceGroupName: this.resourceGroup(resourceGroupName), serviceName: this.service(serviceName) },
      body,
      options
    );
  }

  /** `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}` */
  async servicesDelete(
    resourceGroupName: string,
    serviceName: string,
    subscriptionId?: string,
    options: RequestOptions = {}
  ): Promise<void> {
    const sub = this.subscription(subscriptionId);
    await this.request<unknown>(
      "DELETE",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiCenter/services/{serviceName}",
      { subscriptionId: sub, resourceGroupName: this.resourceGroup(resourceGroupName), serviceName: this.service(serviceName) },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    templatePath: string,
    pathParams: Record<string, string>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = this.template(templatePath, pathParams);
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
        if (this.accessToken) {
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${templatePath}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${templatePath}`);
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
