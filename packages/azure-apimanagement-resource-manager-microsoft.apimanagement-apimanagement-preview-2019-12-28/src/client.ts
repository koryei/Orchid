/**
 * Zero-dependency TypeScript SDK for the Azure API Management PortalSettings API
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2019-12-28`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "HEAD", path: `${SERVICE_PATH}/portalsettings/signin`, operationId: "SignInSettings_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PATH}/portalsettings/signin`, operationId: "SignInSettings_Get" },
  { method: "PATCH", path: `${SERVICE_PATH}/portalsettings/signin`, operationId: "SignInSettings_Update" },
  { method: "PUT", path: `${SERVICE_PATH}/portalsettings/signin`, operationId: "SignInSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SERVICE_PATH}/portalsettings/signup`, operationId: "SignUpSettings_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PATH}/portalsettings/signup`, operationId: "SignUpSettings_Get" },
  { method: "PATCH", path: `${SERVICE_PATH}/portalsettings/signup`, operationId: "SignUpSettings_Update" },
  { method: "PUT", path: `${SERVICE_PATH}/portalsettings/signup`, operationId: "SignUpSettings_CreateOrUpdate" },
  { method: "HEAD", path: `${SERVICE_PATH}/portalsettings/delegation`, operationId: "DelegationSettings_GetEntityTag" },
  { method: "GET", path: `${SERVICE_PATH}/portalsettings/delegation`, operationId: "DelegationSettings_Get" },
  { method: "PATCH", path: `${SERVICE_PATH}/portalsettings/delegation`, operationId: "DelegationSettings_Update" },
  { method: "PUT", path: `${SERVICE_PATH}/portalsettings/delegation`, operationId: "DelegationSettings_CreateOrUpdate" },
  {
    method: "POST",
    path: `${SERVICE_PATH}/portalsettings/delegation/listSecrets`,
    operationId: "DelegationSettings_ListSecrets",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sign-In settings of the developer portal. */
export interface PortalSigninSettings {
  readonly enabled?: boolean;
}

/** Sign-Up settings of the developer portal. */
export interface PortalSignupSettings {
  readonly enabled?: boolean;
  readonly termsOfService?: { readonly text?: string; readonly url?: string };
}

/** Delegation settings of the developer portal. */
export interface PortalDelegationSettings {
  readonly url?: string;
  readonly validationKey?: string;
  readonly subscriptions?: { readonly enabled?: boolean };
  readonly userRegistration?: { readonly enabled?: boolean };
}

/** Validation key returned by the `listSecrets` operation. */
export interface PortalSettingValidationKeyContract {
  readonly validationKey?: string;
}

/** Identifies the Azure resource the operations are scoped to. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  baseUrl?: string;
  /** Azure API version sent as the `api-version` query parameter. */
  apiVersion?: string;
  /** Bearer token (Azure AD OAuth2) sent in the `Authorization` header. */
  token?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
  /** `If-Match` entity tag for conditional updates. */
  ifMatch?: string;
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
const DEFAULT_API_VERSION = "2019-12-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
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
 * Typed client for the Azure API Management PortalSettings API.
 *
 * @example
 * const client = new OrchidClient({ token: process.env.AZURE_TOKEN });
 * const signIn = await client.signInSettingsGet(scope);
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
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

  /** Resolve the resource-scoped path of one PortalSettings collection. */
  private servicePath(scope: ServiceScope, suffix: string): string {
    return `/subscriptions/${encodeSegment(scope.subscriptionId)}/resourceGroups/${encodeSegment(
      scope.resourceGroupName
    )}/providers/Microsoft.ApiManagement/service/${encodeSegment(scope.serviceName)}/portalsettings/${suffix}`;
  }

  /** `HEAD .../signin` — entity tag of the Sign-In settings. */
  async signInSettingsGetEntityTag(scope: ServiceScope, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.send("HEAD", this.servicePath(scope, "signin"), undefined, options);
    return response.headers.get("ETag");
  }

  /** `GET .../signin` — Sign-In settings. */
  async signInSettingsGet(scope: ServiceScope, options: RequestOptions = {}): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("GET", this.servicePath(scope, "signin"), undefined, options);
  }

  /** `PATCH .../signin` — update Sign-In settings. */
  async signInSettingsUpdate(
    scope: ServiceScope,
    body: PortalSigninSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", this.servicePath(scope, "signin"), body, options);
  }

  /** `PUT .../signin` — create or update Sign-In settings. */
  async signInSettingsCreateOrUpdate(
    scope: ServiceScope,
    body: PortalSigninSettings,
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>("PUT", this.servicePath(scope, "signin"), body, options);
  }

  /** `HEAD .../signup` — entity tag of the Sign-Up settings. */
  async signUpSettingsGetEntityTag(scope: ServiceScope, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.send("HEAD", this.servicePath(scope, "signup"), undefined, options);
    return response.headers.get("ETag");
  }

  /** `GET .../signup` — Sign-Up settings. */
  async signUpSettingsGet(scope: ServiceScope, options: RequestOptions = {}): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("GET", this.servicePath(scope, "signup"), undefined, options);
  }

  /** `PATCH .../signup` — update Sign-Up settings. */
  async signUpSettingsUpdate(
    scope: ServiceScope,
    body: PortalSignupSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", this.servicePath(scope, "signup"), body, options);
  }

  /** `PUT .../signup` — create or update Sign-Up settings. */
  async signUpSettingsCreateOrUpdate(
    scope: ServiceScope,
    body: PortalSignupSettings,
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>("PUT", this.servicePath(scope, "signup"), body, options);
  }

  /** `HEAD .../delegation` — entity tag of the Delegation settings. */
  async delegationSettingsGetEntityTag(scope: ServiceScope, options: RequestOptions = {}): Promise<string | null> {
    const response = await this.send("HEAD", this.servicePath(scope, "delegation"), undefined, options);
    return response.headers.get("ETag");
  }

  /** `GET .../delegation` — Delegation settings. */
  async delegationSettingsGet(scope: ServiceScope, options: RequestOptions = {}): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>("GET", this.servicePath(scope, "delegation"), undefined, options);
  }

  /** `PATCH .../delegation` — update Delegation settings. */
  async delegationSettingsUpdate(
    scope: ServiceScope,
    body: PortalDelegationSettings,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>("PATCH", this.servicePath(scope, "delegation"), body, options);
  }

  /** `PUT .../delegation` — create or update Delegation settings. */
  async delegationSettingsCreateOrUpdate(
    scope: ServiceScope,
    body: PortalDelegationSettings,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>(
      "PUT",
      this.servicePath(scope, "delegation"),
      body,
      options
    );
  }

  /** `POST .../delegation/listSecrets` — secret validation key of the Delegation settings. */
  async delegationSettingsListSecrets(
    scope: ServiceScope,
    options: RequestOptions = {}
  ): Promise<PortalSettingValidationKeyContract> {
    return this.request<PortalSettingValidationKeyContract>(
      "POST",
      this.servicePath(scope, "delegation/listSecrets"),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, path, body, options);
    const text = await response.text();
    return parseBody(text, true) as T;
  }

  private async send(
    method: string,
    path: string,
    body: unknown,
    options: RequestOptions
  ): Promise<Response> {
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        if (options.ifMatch !== undefined) {
          headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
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

        if (response.ok) {
          return response;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        const text = await response.text();
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parseBody(text, false));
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
