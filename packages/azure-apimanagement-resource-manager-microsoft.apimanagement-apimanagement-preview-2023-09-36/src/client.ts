/**
 * Zero-dependency TypeScript SDK for the Azure API Management policy
 * restrictions API (`...apimanagement-preview-2023-09-36`).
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
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions",
    operationId: "PolicyRestriction_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}",
    operationId: "PolicyRestriction_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}",
    operationId: "PolicyRestriction_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}",
    operationId: "PolicyRestriction_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}",
    operationId: "PolicyRestriction_Update",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions/{policyRestrictionId}",
    operationId: "PolicyRestriction_Delete",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Identifier of the managed Azure API Management service. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Scope plus the policy restriction resource name. */
export interface PolicyRestrictionScope extends ServiceScope {
  policyRestrictionId: string;
}

/** Properties of a policy restriction contract. */
export interface PolicyRestrictionProperties {
  readonly scope?: string;
  readonly requireBase?: string;
  readonly apiSpecification?: Record<string, unknown>;
}

/** Body of `PUT`/`PATCH`/`GET` on a single policy restriction. */
export interface PolicyRestrictionContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: PolicyRestrictionProperties;
}

/** Paged collection returned by `GET .../policyRestrictions`. */
export interface PolicyRestrictionCollection {
  readonly value?: readonly PolicyRestrictionContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Conditional-request options shared by mutating operations. */
export interface ConditionalOptions {
  /** ETag for `If-Match` (required by PATCH). */
  ifMatch?: string;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure API version query value. */
  apiVersion?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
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
const DEFAULT_API_VERSION = "2023-09-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const SERVICE_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/policyRestrictions";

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

function segment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  if (value.includes("/") || value.includes("..") || /[\r\n]/.test(value)) {
    throw new Error(`Invalid path parameter ${label}`);
  }
  return encodeURIComponent(value);
}

/**
 * Typed client for Azure API Management policy restrictions.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const page = await client.policyRestrictionListByService(scope);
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

  /** Resolve a templated path by substituting `{name}` segments safely. */
  resolvePath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, name: string) => {
      const value = params[name];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${name}`);
      }
      return segment(value, name);
    });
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

  /** `GET .../policyRestrictions` — list every policy restriction of the service. */
  async policyRestrictionListByService(
    scope: ServiceScope,
    options: { signal?: AbortSignal } = {}
  ): Promise<PolicyRestrictionCollection> {
    return this.request<PolicyRestrictionCollection>(
      "GET",
      this.resolvePath(SERVICE_PATH, { ...scope }),
      {},
      {},
      options.signal
    );
  }

  /** `HEAD .../policyRestrictions/{policyRestrictionId}` — read the entity ETag. */
  async policyRestrictionGetEntityTag(
    scope: PolicyRestrictionScope,
    options: { signal?: AbortSignal } = {}
  ): Promise<{ etag: string | null; status: number }> {
    const response = await this.send(
      "HEAD",
      this.resolvePath(`${SERVICE_PATH}/{policyRestrictionId}`, { ...scope }),
      {},
      {},
      options.signal
    );
    return { etag: response.headers.get("ETag"), status: response.status };
  }

  /** `GET .../policyRestrictions/{policyRestrictionId}` — read one policy restriction. */
  async policyRestrictionGet(
    scope: PolicyRestrictionScope,
    options: { signal?: AbortSignal } = {}
  ): Promise<PolicyRestrictionContract> {
    return this.request<PolicyRestrictionContract>(
      "GET",
      this.resolvePath(`${SERVICE_PATH}/{policyRestrictionId}`, { ...scope }),
      {},
      {},
      options.signal
    );
  }

  /** `PUT .../policyRestrictions/{policyRestrictionId}` — create or replace. */
  async policyRestrictionCreateOrUpdate(
    scope: PolicyRestrictionScope,
    body: PolicyRestrictionContract,
    options: ConditionalOptions = {}
  ): Promise<PolicyRestrictionContract> {
    return this.request<PolicyRestrictionContract>(
      "PUT",
      this.resolvePath(`${SERVICE_PATH}/{policyRestrictionId}`, { ...scope }),
      { "If-Match": options.ifMatch },
      { payload: body },
      options.signal
    );
  }

  /** `PATCH .../policyRestrictions/{policyRestrictionId}` — partial update. */
  async policyRestrictionUpdate(
    scope: PolicyRestrictionScope,
    body: PolicyRestrictionContract,
    options: ConditionalOptions = {}
  ): Promise<PolicyRestrictionContract> {
    if (options.ifMatch === undefined) {
      throw new Error("If-Match is required for PATCH on policyRestrictions");
    }
    return this.request<PolicyRestrictionContract>(
      "PATCH",
      this.resolvePath(`${SERVICE_PATH}/{policyRestrictionId}`, { ...scope }),
      { "If-Match": options.ifMatch },
      { payload: body },
      options.signal
    );
  }

  /** `DELETE .../policyRestrictions/{policyRestrictionId}` — remove the restriction. */
  async policyRestrictionDelete(
    scope: PolicyRestrictionScope,
    options: ConditionalOptions = {}
  ): Promise<void> {
    await this.send(
      "DELETE",
      this.resolvePath(`${SERVICE_PATH}/{policyRestrictionId}`, { ...scope }),
      { "If-Match": options.ifMatch },
      {},
      options.signal
    );
  }

  private async request<T>(
    method: string,
    path: string,
    extraHeaders: Record<string, string | undefined>,
    init: { payload?: unknown },
    signal: AbortSignal | undefined
  ): Promise<T> {
    const response = await this.send(method, path, extraHeaders, init, signal);
    const text = await response.text();
    const parsed = parseBody(text, response.ok);
    if (!response.ok) {
      throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
    }
    return parsed as T;
  }

  private async send(
    method: string,
    path: string,
    extraHeaders: Record<string, string | undefined>,
    init: { payload?: unknown },
    signal: AbortSignal | undefined
  ): Promise<Response> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion });
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let body: string | undefined;
        if (init.payload !== undefined) {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(init.payload);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });

        if (response.ok || !RETRYABLE_STATUS.has(response.status) || attempt >= this.maxRetries) {
          return response;
        }
        await sleep(this.retryDelay(response, attempt));
      } catch (error) {
        lastError = error;
        if (attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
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
