/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource manager
 * API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-40`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SETTINGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: SETTINGS_PATH,
    operationId: "TenantSettings_ListByService",
  },
  {
    method: "GET",
    path: `${SETTINGS_PATH}/{settingsType}`,
    operationId: "TenantSettings_Get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Settings payload of a tenant settings contract. */
export interface TenantSettingsProperties {
  readonly settings?: Readonly<Record<string, string>>;
}

/** A single tenant settings contract returned by the API. */
export interface TenantSettingsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: TenantSettingsProperties;
}

/** Paged collection of tenant settings contracts. */
export interface TenantSettingsCollection {
  readonly value?: readonly TenantSettingsContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Settings entity type accepted by `TenantSettings_Get`. */
export type SettingsType = string;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server `https://management.azure.com`. */
  baseUrl?: string;
  /** Azure subscription id used for the `{subscriptionId}` path parameter. */
  subscriptionId?: string;
  /** API version query parameter (default `2023-03-01-preview`). */
  apiVersion?: string;
  /** Azure AD OAuth2 bearer token (`user_impersonation` scope). */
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

/** Query options shared by every settings operation. */
export interface SettingsQuery {
  /** OData filter expression (`$filter`); unused by the service. */
  filter?: string;
  /** API version override for this call. */
  apiVersion?: string;
  /** Bearer token override for this call. */
  accessToken?: string;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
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

function requireSegment(value: string, name: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${name}`);
  }
  return value;
}

/**
 * Typed client for the Azure API Management tenant settings API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId, accessToken });
 * const settings = await client.listTenantSettings("rg", "apim");
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Copy of this client bound to another subscription id (no-op when equal). */
  withSubscription(subscriptionId: string | undefined): OrchidClient {
    if (subscriptionId === undefined || subscriptionId === this.subscriptionId) {
      return this;
    }
    return new OrchidClient({
      baseUrl: this.baseUrl,
      subscriptionId,
      apiVersion: this.apiVersion,
      accessToken: this.accessToken,
      headers: { ...this.headers },
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetch: this.fetchFn,
    });
  }

  /** Build a same-origin URL for a templated endpoint path. */
  buildUrl(
    template: string,
    pathParams: Readonly<Record<string, string>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const resolved = template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodeURIComponent(requireSegment(value, key));
    });
    const url = new URL(`${base}${resolved}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/settings`
   * — `TenantSettings_ListByService`, lists the public settings of the service.
   */
  async listTenantSettings(
    resourceGroupName: string,
    serviceName: string,
    query: SettingsQuery = {},
    options: RequestOptions = {}
  ): Promise<TenantSettingsCollection> {
    return this.request<TenantSettingsCollection>(
      "GET",
      SETTINGS_PATH,
      {
        subscriptionId: requireSegment(this.subscriptionId ?? "", "subscriptionId"),
        resourceGroupName,
        serviceName,
      },
      {
        "$filter": query.filter,
        "api-version": query.apiVersion ?? this.apiVersion,
      },
      query.accessToken ?? this.accessToken,
      options
    );
  }

  /**
   * `GET .../settings/{settingsType}` — `TenantSettings_Get`, returns one tenant
   * settings entity (for example `public`).
   */
  async getTenantSetting(
    resourceGroupName: string,
    serviceName: string,
    settingsType: SettingsType,
    query: SettingsQuery = {},
    options: RequestOptions = {}
  ): Promise<TenantSettingsContract> {
    return this.request<TenantSettingsContract>(
      "GET",
      `${SETTINGS_PATH}/{settingsType}`,
      {
        subscriptionId: requireSegment(this.subscriptionId ?? "", "subscriptionId"),
        resourceGroupName,
        serviceName,
        settingsType,
      },
      {
        "api-version": query.apiVersion ?? this.apiVersion,
      },
      query.accessToken ?? this.accessToken,
      options
    );
  }

  /** Follow `nextLink` and yield every tenant settings contract. */
  async *iterateTenantSettings(
    resourceGroupName: string,
    serviceName: string,
    query: SettingsQuery = {},
    options: RequestOptions = {}
  ): AsyncGenerator<TenantSettingsContract> {
    let page = await this.listTenantSettings(resourceGroupName, serviceName, query, options);
    for (;;) {
      for (const item of page.value ?? []) {
        yield item;
      }
      if (!page.nextLink) {
        return;
      }
      page = await this.followLink<TenantSettingsCollection>(page.nextLink, options);
    }
  }

  private async followLink<T>(link: string, options: RequestOptions): Promise<T> {
    const origin = new URL(this.baseUrl);
    const target = new URL(link, origin);
    if (target.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return this.send<T>("GET", target, "nextLink", this.accessToken, options);
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Readonly<Record<string, string>>,
    query: Readonly<Record<string, QueryValue>>,
    accessToken: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, query);
    return this.send<T>(method, url, template, accessToken, options);
  }

  private async send<T>(
    method: string,
    url: URL,
    label: string,
    accessToken: string | undefined,
    options: RequestOptions
  ): Promise<T> {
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
        if (accessToken !== undefined && accessToken.length > 0) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(accessToken)}`);
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${label}`);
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
