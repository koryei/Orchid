/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * PortalSettings resource provider (api-version 2023-03-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Identifies the API Management service instance that owns the portal settings. */
export interface ServiceScope {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiVersion?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface RequestOptions {
  query?: Record<string, string | undefined>;
  body?: unknown;
  ifMatch?: string;
}

export interface SendResult {
  readonly status: number;
  readonly etag?: string;
  readonly payload: unknown;
}

export interface TermsOfUseProperties {
  text?: string;
  href?: string;
}

export interface PortalIdentityProvider {
  uri?: string;
  id?: string;
}

export interface PortalSigninSettings {
  properties?: {
    enabled?: boolean;
    termsOfUse?: TermsOfUseProperties;
    identityProviders?: PortalIdentityProvider[];
  };
}

export interface PortalSignupSettings {
  properties?: {
    enabled?: boolean;
    termsOfUse?: TermsOfUseProperties;
  };
}

export interface PortalDelegationSettings {
  properties?: {
    url?: string;
    validationKey?: string;
    subscriptions?: { enabled?: boolean };
    userRegistration?: { enabled?: boolean; termsOfUse?: TermsOfUseProperties };
  };
}

export interface PortalSettingValidationKeyContract {
  validationKey?: string;
}

export interface PortalSettingsCollection {
  value?: Array<PortalSigninSettings | PortalSignupSettings | PortalDelegationSettings>;
  nextLink?: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings",
    operationId: "PortalSettings_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signin",
    operationId: "SignInSettings_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signin",
    operationId: "SignInSettings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signin",
    operationId: "SignInSettings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signin",
    operationId: "SignInSettings_CreateOrUpdate",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signup",
    operationId: "SignUpSettings_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signup",
    operationId: "SignUpSettings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signup",
    operationId: "SignUpSettings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/signup",
    operationId: "SignUpSettings_CreateOrUpdate",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/delegation",
    operationId: "DelegationSettings_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/delegation",
    operationId: "DelegationSettings_Get",
  },
  {
    method: "PATCH",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/delegation",
    operationId: "DelegationSettings_Update",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/delegation",
    operationId: "DelegationSettings_CreateOrUpdate",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/portalsettings/delegation/listSecrets",
    operationId: "DelegationSettings_ListSecrets",
  },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2023-03-01-preview";
const API_VERSION_PARAM = "api-version";
const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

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

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Builds the PortalSettings resource path for a service scope. */
export function portalSettingsPath(scope: ServiceScope, suffix = ""): string {
  const base = SERVICE_PATH.replace("{subscriptionId}", encodeURIComponent(scope.subscriptionId))
    .replace("{resourceGroupName}", encodeURIComponent(scope.resourceGroupName))
    .replace("{serviceName}", encodeURIComponent(scope.serviceName));
  return `${base}/portalsettings${suffix}`;
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    return Math.max(0, Math.min(date - Date.now(), 2000));
  }
  return undefined;
}

export class PortalSettingsClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private versionQuery(apiVersion?: string): Record<string, string> {
    return { [API_VERSION_PARAM]: apiVersion ?? this.apiVersion };
  }

  private async send(method: string, path: string, options: RequestOptions = {}): Promise<SendResult> {
    const url = buildUrl(this.baseUrl, path, options.query ?? {});
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (options.ifMatch !== undefined) {
        headers.set("If-Match", sanitizeHeaderValue(options.ifMatch));
      }
      let payloadText: string | undefined;
      if (options.body !== undefined) {
        payloadText = JSON.stringify(options.body);
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payloadText !== undefined) {
          init.body = payloadText;
        }
        const response = await this.fetchFn(url, init);
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          const etag = response.headers.get("ETag") ?? undefined;
          return { status: response.status, etag, payload: parsed };
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const wait =
            parseRetryAfter(response.headers.get("Retry-After")) ?? this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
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

  /** GET portalsettings — lists the portal settings of a service instance. */
  async listPortalSettings(
    scope: ServiceScope,
    apiVersion?: string
  ): Promise<PortalSettingsCollection> {
    const result = await this.send("GET", portalSettingsPath(scope), {
      query: this.versionQuery(apiVersion),
    });
    return (result.payload ?? {}) as PortalSettingsCollection;
  }

  /** HEAD portalsettings/signin — returns the current entity tag. */
  async getSignInEntityTag(scope: ServiceScope, apiVersion?: string): Promise<string | undefined> {
    const result = await this.send("HEAD", portalSettingsPath(scope, "/signin"), {
      query: this.versionQuery(apiVersion),
    });
    return result.etag;
  }

  /** GET portalsettings/signin. */
  async getSignIn(scope: ServiceScope, apiVersion?: string): Promise<PortalSigninSettings> {
    const result = await this.send("GET", portalSettingsPath(scope, "/signin"), {
      query: this.versionQuery(apiVersion),
    });
    return (result.payload ?? {}) as PortalSigninSettings;
  }

  /** PATCH portalsettings/signin. */
  async updateSignIn(
    scope: ServiceScope,
    body: PortalSigninSettings,
    ifMatch: string,
    apiVersion?: string
  ): Promise<void> {
    await this.send("PATCH", portalSettingsPath(scope, "/signin"), {
      query: this.versionQuery(apiVersion),
      body,
      ifMatch,
    });
  }

  /** PUT portalsettings/signin. */
  async createOrUpdateSignIn(
    scope: ServiceScope,
    body: PortalSigninSettings,
    ifMatch?: string,
    apiVersion?: string
  ): Promise<PortalSigninSettings> {
    const result = await this.send("PUT", portalSettingsPath(scope, "/signin"), {
      query: this.versionQuery(apiVersion),
      body,
      ifMatch,
    });
    return (result.payload ?? {}) as PortalSigninSettings;
  }

  /** HEAD portalsettings/signup — returns the current entity tag. */
  async getSignUpEntityTag(scope: ServiceScope, apiVersion?: string): Promise<string | undefined> {
    const result = await this.send("HEAD", portalSettingsPath(scope, "/signup"), {
      query: this.versionQuery(apiVersion),
    });
    return result.etag;
  }

  /** GET portalsettings/signup. */
  async getSignUp(scope: ServiceScope, apiVersion?: string): Promise<PortalSignupSettings> {
    const result = await this.send("GET", portalSettingsPath(scope, "/signup"), {
      query: this.versionQuery(apiVersion),
    });
    return (result.payload ?? {}) as PortalSignupSettings;
  }

  /** PATCH portalsettings/signup. */
  async updateSignUp(
    scope: ServiceScope,
    body: PortalSignupSettings,
    ifMatch: string,
    apiVersion?: string
  ): Promise<void> {
    await this.send("PATCH", portalSettingsPath(scope, "/signup"), {
      query: this.versionQuery(apiVersion),
      body,
      ifMatch,
    });
  }

  /** PUT portalsettings/signup. */
  async createOrUpdateSignUp(
    scope: ServiceScope,
    body: PortalSignupSettings,
    ifMatch?: string,
    apiVersion?: string
  ): Promise<PortalSignupSettings> {
    const result = await this.send("PUT", portalSettingsPath(scope, "/signup"), {
      query: this.versionQuery(apiVersion),
      body,
      ifMatch,
    });
    return (result.payload ?? {}) as PortalSignupSettings;
  }

  /** HEAD portalsettings/delegation — returns the current entity tag. */
  async getDelegationEntityTag(
    scope: ServiceScope,
    apiVersion?: string
  ): Promise<string | undefined> {
    const result = await this.send("HEAD", portalSettingsPath(scope, "/delegation"), {
      query: this.versionQuery(apiVersion),
    });
    return result.etag;
  }

  /** GET portalsettings/delegation. */
  async getDelegation(
    scope: ServiceScope,
    apiVersion?: string
  ): Promise<PortalDelegationSettings> {
    const result = await this.send("GET", portalSettingsPath(scope, "/delegation"), {
      query: this.versionQuery(apiVersion),
    });
    return (result.payload ?? {}) as PortalDelegationSettings;
  }

  /** PATCH portalsettings/delegation. */
  async updateDelegation(
    scope: ServiceScope,
    body: PortalDelegationSettings,
    ifMatch: string,
    apiVersion?: string
  ): Promise<void> {
    await this.send("PATCH", portalSettingsPath(scope, "/delegation"), {
      query: this.versionQuery(apiVersion),
      body,
      ifMatch,
    });
  }

  /** PUT portalsettings/delegation. */
  async createOrUpdateDelegation(
    scope: ServiceScope,
    body: PortalDelegationSettings,
    ifMatch?: string,
    apiVersion?: string
  ): Promise<PortalDelegationSettings> {
    const result = await this.send("PUT", portalSettingsPath(scope, "/delegation"), {
      query: this.versionQuery(apiVersion),
      body,
      ifMatch,
    });
    return (result.payload ?? {}) as PortalDelegationSettings;
  }

  /** POST portalsettings/delegation/listSecrets — returns the validation key. */
  async listDelegationSecrets(
    scope: ServiceScope,
    apiVersion?: string
  ): Promise<PortalSettingValidationKeyContract> {
    const result = await this.send("POST", portalSettingsPath(scope, "/delegation/listSecrets"), {
      query: this.versionQuery(apiVersion),
    });
    return (result.payload ?? {}) as PortalSettingValidationKeyContract;
  }
}

export function createClient(options: ClientOptions = {}): PortalSettingsClient {
  return new PortalSettingsClient(options);
}
