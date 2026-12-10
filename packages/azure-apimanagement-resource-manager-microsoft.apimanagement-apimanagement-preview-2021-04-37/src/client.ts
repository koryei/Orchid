/**
 * Zero-dependency TypeScript SDK for the Azure API Management Portal Settings
 * REST API (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-04-37`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const PORTAL_SETTINGS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings";
const SIGN_IN_SETTINGS = `${PORTAL_SETTINGS}/signin`;
const SIGN_UP_SETTINGS = `${PORTAL_SETTINGS}/signup`;
const DELEGATION_SETTINGS = `${PORTAL_SETTINGS}/delegation`;
const DELEGATION_SECRETS = `${DELEGATION_SETTINGS}/listSecrets`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PORTAL_SETTINGS, operationId: "PortalSettings_ListByService" },
  { method: "HEAD", path: SIGN_IN_SETTINGS, operationId: "SignInSettings_GetEntityTag" },
  { method: "GET", path: SIGN_IN_SETTINGS, operationId: "SignInSettings_Get" },
  { method: "PATCH", path: SIGN_IN_SETTINGS, operationId: "SignInSettings_Update" },
  { method: "PUT", path: SIGN_IN_SETTINGS, operationId: "SignInSettings_CreateOrUpdate" },
  { method: "HEAD", path: SIGN_UP_SETTINGS, operationId: "SignUpSettings_GetEntityTag" },
  { method: "GET", path: SIGN_UP_SETTINGS, operationId: "SignUpSettings_Get" },
  { method: "PATCH", path: SIGN_UP_SETTINGS, operationId: "SignUpSettings_Update" },
  { method: "PUT", path: SIGN_UP_SETTINGS, operationId: "SignUpSettings_CreateOrUpdate" },
  { method: "HEAD", path: DELEGATION_SETTINGS, operationId: "DelegationSettings_GetEntityTag" },
  { method: "GET", path: DELEGATION_SETTINGS, operationId: "DelegationSettings_Get" },
  { method: "PATCH", path: DELEGATION_SETTINGS, operationId: "DelegationSettings_Update" },
  { method: "PUT", path: DELEGATION_SETTINGS, operationId: "DelegationSettings_CreateOrUpdate" },
  { method: "POST", path: DELEGATION_SECRETS, operationId: "DelegationSettings_ListSecrets" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Entity tag returned by the `HEAD` operations. */
export interface EntityTag {
  readonly etag: string | null;
}

/** Common Azure Resource Manager resource envelope. */
export interface PortalSettingsContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: Readonly<Record<string, unknown>>;
}

/** Sign-In settings of the developer portal. */
export type PortalSigninSettings = PortalSettingsContract;

/** Sign-Up settings of the developer portal. */
export type PortalSignupSettings = PortalSettingsContract;

/** Delegation settings of the developer portal. */
export type PortalDelegationSettings = PortalSettingsContract;

/** Paged collection of portal settings. */
export interface PortalSettingsCollection {
  readonly value?: readonly PortalSettingsContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

/** Secret validation key of the delegation settings. */
export interface PortalSettingValidationKeyContract {
  readonly validationKey?: string;
}

/** Identifiers of the API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value (default `2021-04-01-preview`). */
  apiVersion?: string;
  /** Azure Active Directory bearer token sent in the `Authorization` header. */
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
const DEFAULT_API_VERSION = "2021-04-01-preview";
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

/**
 * Typed client for the Azure API Management Portal Settings API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const settings = await client.listPortalSettings({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   serviceName: "apim",
 * });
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
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const resolved = relative.replace(/\{([A-Za-z0-9_]+)\}/g, (_match: string, name: string): string => {
      const value = pathParams[name];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      if (value === "." || value === ".." || /[/\\]/.test(value)) {
        throw new Error(`Invalid path parameter: ${name}`);
      }
      return encodeURIComponent(value);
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

  /** `GET /portalsettings` — lists the portal settings of a service instance. */
  async listPortalSettings(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingsCollection> {
    return this.request<PortalSettingsCollection>("GET", PORTAL_SETTINGS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  /** `HEAD /portalsettings/signin` — entity tag of the Sign-In settings. */
  async getSignInSettingsEntityTag(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", SIGN_IN_SETTINGS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  /** `GET /portalsettings/signin` — Sign-In settings. */
  async getSignInSettings(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("GET", SIGN_IN_SETTINGS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  /** `PATCH /portalsettings/signin` — updates the Sign-In settings. */
  async updateSignInSettings(
    params: ServiceParams & { ifMatch: string; body: PortalSigninSettings },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", SIGN_IN_SETTINGS, {
      ...this.serviceContext(params),
      ifMatch: params.ifMatch,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT /portalsettings/signin` — creates or updates the Sign-In settings. */
  async createOrUpdateSignInSettings(
    params: ServiceParams & { body: PortalSigninSettings; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("PUT", SIGN_IN_SETTINGS, {
      ...this.serviceContext(params),
      ifMatch: params.ifMatch,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `HEAD /portalsettings/signup` — entity tag of the Sign-Up settings. */
  async getSignUpSettingsEntityTag(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", SIGN_UP_SETTINGS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  /** `GET /portalsettings/signup` — Sign-Up settings. */
  async getSignUpSettings(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("GET", SIGN_UP_SETTINGS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  /** `PATCH /portalsettings/signup` — updates the Sign-Up settings. */
  async updateSignUpSettings(
    params: ServiceParams & { ifMatch: string; body: PortalSignupSettings },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", SIGN_UP_SETTINGS, {
      ...this.serviceContext(params),
      ifMatch: params.ifMatch,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT /portalsettings/signup` — creates or updates the Sign-Up settings. */
  async createOrUpdateSignUpSettings(
    params: ServiceParams & { body: PortalSignupSettings; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("PUT", SIGN_UP_SETTINGS, {
      ...this.serviceContext(params),
      ifMatch: params.ifMatch,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `HEAD /portalsettings/delegation` — entity tag of the Delegation settings. */
  async getDelegationSettingsEntityTag(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<EntityTag> {
    return this.request<EntityTag>("HEAD", DELEGATION_SETTINGS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  /** `GET /portalsettings/delegation` — Delegation settings. */
  async getDelegationSettings(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>("GET", DELEGATION_SETTINGS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  /** `PATCH /portalsettings/delegation` — updates the Delegation settings. */
  async updateDelegationSettings(
    params: ServiceParams & { ifMatch: string; body: PortalDelegationSettings },
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("PATCH", DELEGATION_SETTINGS, {
      ...this.serviceContext(params),
      ifMatch: params.ifMatch,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT /portalsettings/delegation` — creates or updates the Delegation settings. */
  async createOrUpdateDelegationSettings(
    params: ServiceParams & { body: PortalDelegationSettings; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>("PUT", DELEGATION_SETTINGS, {
      ...this.serviceContext(params),
      ifMatch: params.ifMatch,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST /portalsettings/delegation/listSecrets` — validation key of the delegation settings. */
  async listDelegationSecrets(
    params: ServiceParams,
    options: RequestOptions = {}
  ): Promise<PortalSettingValidationKeyContract> {
    return this.request<PortalSettingValidationKeyContract>("POST", DELEGATION_SECRETS, {
      ...this.serviceContext(params),
      signal: options.signal,
    });
  }

  private serviceContext(params: ServiceParams): {
    pathParams: Record<string, string>;
    query: Record<string, QueryValue>;
  } {
    return {
      pathParams: {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      query: { "api-version": params.apiVersion ?? this.apiVersion },
    };
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async request<T>(
    method: string,
    path: string,
    ctx: {
      pathParams?: Record<string, string>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      ifMatch?: string;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const url = this.buildUrl(path, ctx.pathParams ?? {}, ctx.query ?? {});
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      ctx.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        if (ctx.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(ctx.ifMatch));
        }
        let payload: string | undefined;
        if (ctx.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(ctx.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });

        if (method === "HEAD") {
          if (!response.ok && RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
            await sleep(this.retryDelay(response, attempt));
            continue;
          }
          if (!response.ok) {
            throw new ApiError(`HTTP ${response.status} for HEAD ${path}`, response.status, undefined);
          }
          const tag: unknown = { etag: response.headers.get("ETag") };
          return tag as T;
        }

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
        ctx.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
