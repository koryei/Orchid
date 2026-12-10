/**
 * Zero-dependency TypeScript SDK for the Azure API Management Portal Settings API
 * (Microsoft.ApiManagement 2021-01-01-preview).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface TermsOfServiceProperties {
  text?: string;
  enabled?: boolean;
  consentRequired?: boolean;
}

export interface SubscriptionDelegationSettingProperties {
  subscriptionDelegationEnabled?: boolean;
}

export interface RegistrationDelegationSettingProperties {
  userRegistrationDelegationEnabled?: boolean;
}

export interface PortalSettingsProperties {
  url?: string;
  validationKey?: string;
  enabled?: boolean;
  termsOfService?: TermsOfServiceProperties;
  subscriptions?: SubscriptionDelegationSettingProperties;
  userRegistration?: RegistrationDelegationSettingProperties;
}

export interface PortalSettingsContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: PortalSettingsProperties;
}

export interface PortalSettingsCollection {
  value?: PortalSettingsContract[];
  nextLink?: string;
}

export interface PortalSigninSettings {
  id?: string;
  name?: string;
  type?: string;
  properties?: { enabled?: boolean };
}

export interface PortalSignupSettings {
  id?: string;
  name?: string;
  type?: string;
  properties?: { enabled?: boolean; termsOfService?: TermsOfServiceProperties };
}

export interface PortalDelegationSettings {
  id?: string;
  name?: string;
  type?: string;
  properties?: {
    url?: string;
    validationKey?: string;
    subscriptions?: SubscriptionDelegationSettingProperties;
    userRegistration?: RegistrationDelegationSettingProperties;
  };
}

export interface PortalSettingValidationKeyContract {
  validationKey?: string;
}

export interface ErrorResponse {
  error?: { code?: string; message?: string };
}

export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface ListPortalSettingsParams extends ServiceScope {
  filter?: string;
  top?: number;
  skiptoken?: string;
}

export interface UpdateSettingsParams<TBody> extends ServiceScope {
  ifMatch: string;
  body: TBody;
}

export interface CreateOrUpdateSettingsParams<TBody> extends ServiceScope {
  ifMatch?: string;
  body: TBody;
}

export interface EntityTagResult {
  status: number;
  etag: string | null;
}

export interface ApiResponse {
  status: number;
  etag: string | null;
  data: unknown;
}

export interface ClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  getAccessToken?: () => Promise<string | undefined> | string | undefined;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: `${SERVICE_PATH}/portalsettings`, operationId: "PortalSettings_ListByService" },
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-01-01-preview";

function encodePathParam(key: string, value: string): string {
  const raw = String(value ?? "");
  if (raw.length === 0) {
    throw new Error(`Missing required path parameter: ${key}`);
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /[\r\n]/.test(raw)) {
    throw new Error(`Unsafe path parameter ${key}: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildUrl(
  baseUrl: string,
  apiVersion: string,
  path: string,
  pathParams: Record<string, string>,
  query: Record<string, string | undefined>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) =>
    encodePathParam(key, pathParams[key] ?? "")
  );
  const prefix = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${relative}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  url.searchParams.set("api-version", apiVersion);
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeader(name: string, value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error(`Invalid CRLF sequence in header ${name}`);
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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

interface RequestExtras {
  body?: unknown;
  ifMatch?: string;
  query?: Record<string, string | undefined>;
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly getAccessToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.getAccessToken = options.getAccessToken;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async send(
    method: string,
    path: string,
    scope: ServiceScope,
    extras: RequestExtras = {}
  ): Promise<ApiResponse> {
    const url = buildUrl(
      this.baseUrl,
      this.apiVersion,
      path,
      {
        subscriptionId: scope.subscriptionId,
        resourceGroupName: scope.resourceGroupName,
        serviceName: scope.serviceName,
      },
      extras.query ?? {}
    );
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeader(key, value));
      }
      headers.set("Accept", "application/json");
      if (extras.ifMatch !== undefined) {
        headers.set("If-Match", sanitizeHeader("If-Match", extras.ifMatch));
      }
      if (this.getAccessToken) {
        const token = await this.getAccessToken();
        if (token) {
          headers.set("Authorization", sanitizeHeader("Authorization", `Bearer ${token}`));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (extras.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(extras.body);
        }
        const response = await this.fetchFn(url, init);
        const etag = response.headers.get("ETag") ?? response.headers.get("etag");
        const text = await response.text();
        let data: unknown;
        if (text.length > 0) {
          try {
            data = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            data = text;
          }
        }
        if (response.ok) {
          return { status: response.status, etag, data };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, data);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  private async settings(
    method: string,
    suffix: string,
    scope: ServiceScope,
    extras: RequestExtras = {}
  ): Promise<ApiResponse> {
    return this.send(method, `${SERVICE_PATH}/portalsettings${suffix}`, scope, extras);
  }

  /** GET /portalsettings — lists the portal settings of an API Management service. */
  async listPortalSettings(params: ListPortalSettingsParams): Promise<PortalSettingsCollection> {
    const response = await this.settings("GET", "", params, {
      query: {
        $filter: params.filter,
        $top: params.top === undefined ? undefined : String(params.top),
        $skiptoken: params.skiptoken,
      },
    });
    return (response.data ?? {}) as PortalSettingsCollection;
  }

  /** HEAD /portalsettings/signin — reads the entity tag of the sign-in settings. */
  async getSignInSettingsEntityTag(scope: ServiceScope): Promise<EntityTagResult> {
    const response = await this.settings("HEAD", "/signin", scope);
    return { status: response.status, etag: response.etag };
  }

  /** GET /portalsettings/signin — reads the developer portal sign-in settings. */
  async getSignInSettings(scope: ServiceScope): Promise<PortalSigninSettings> {
    const response = await this.settings("GET", "/signin", scope);
    return (response.data ?? {}) as PortalSigninSettings;
  }

  /** PATCH /portalsettings/signin — updates the sign-in settings. */
  async updateSignInSettings(params: UpdateSettingsParams<PortalSigninSettings>): Promise<void> {
    await this.settings("PATCH", "/signin", params, { body: params.body, ifMatch: params.ifMatch });
  }

  /** PUT /portalsettings/signin — creates or replaces the sign-in settings. */
  async createOrUpdateSignInSettings(
    params: CreateOrUpdateSettingsParams<PortalSigninSettings>
  ): Promise<PortalSigninSettings> {
    const response = await this.settings("PUT", "/signin", params, {
      body: params.body,
      ifMatch: params.ifMatch,
    });
    return (response.data ?? {}) as PortalSigninSettings;
  }

  /** HEAD /portalsettings/signup — reads the entity tag of the sign-up settings. */
  async getSignUpSettingsEntityTag(scope: ServiceScope): Promise<EntityTagResult> {
    const response = await this.settings("HEAD", "/signup", scope);
    return { status: response.status, etag: response.etag };
  }

  /** GET /portalsettings/signup — reads the developer portal sign-up settings. */
  async getSignUpSettings(scope: ServiceScope): Promise<PortalSignupSettings> {
    const response = await this.settings("GET", "/signup", scope);
    return (response.data ?? {}) as PortalSignupSettings;
  }

  /** PATCH /portalsettings/signup — updates the sign-up settings. */
  async updateSignUpSettings(params: UpdateSettingsParams<PortalSignupSettings>): Promise<void> {
    await this.settings("PATCH", "/signup", params, { body: params.body, ifMatch: params.ifMatch });
  }

  /** PUT /portalsettings/signup — creates or replaces the sign-up settings. */
  async createOrUpdateSignUpSettings(
    params: CreateOrUpdateSettingsParams<PortalSignupSettings>
  ): Promise<PortalSignupSettings> {
    const response = await this.settings("PUT", "/signup", params, {
      body: params.body,
      ifMatch: params.ifMatch,
    });
    return (response.data ?? {}) as PortalSignupSettings;
  }

  /** HEAD /portalsettings/delegation — reads the entity tag of the delegation settings. */
  async getDelegationSettingsEntityTag(scope: ServiceScope): Promise<EntityTagResult> {
    const response = await this.settings("HEAD", "/delegation", scope);
    return { status: response.status, etag: response.etag };
  }

  /** GET /portalsettings/delegation — reads the developer portal delegation settings. */
  async getDelegationSettings(scope: ServiceScope): Promise<PortalDelegationSettings> {
    const response = await this.settings("GET", "/delegation", scope);
    return (response.data ?? {}) as PortalDelegationSettings;
  }

  /** PATCH /portalsettings/delegation — updates the delegation settings. */
  async updateDelegationSettings(params: UpdateSettingsParams<PortalDelegationSettings>): Promise<void> {
    await this.settings("PATCH", "/delegation", params, { body: params.body, ifMatch: params.ifMatch });
  }

  /** PUT /portalsettings/delegation — creates or replaces the delegation settings. */
  async createOrUpdateDelegationSettings(
    params: CreateOrUpdateSettingsParams<PortalDelegationSettings>
  ): Promise<PortalDelegationSettings> {
    const response = await this.settings("PUT", "/delegation", params, {
      body: params.body,
      ifMatch: params.ifMatch,
    });
    return (response.data ?? {}) as PortalDelegationSettings;
  }

  /** POST /portalsettings/delegation/listSecrets — reads the delegation validation key. */
  async listDelegationSettingsSecrets(scope: ServiceScope): Promise<PortalSettingValidationKeyContract> {
    const response = await this.settings("POST", "/delegation/listSecrets", scope);
    return (response.data ?? {}) as PortalSettingValidationKeyContract;
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
