/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * IdentityProvider resource (api-version 2021-01-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface IdentityProviderContractProperties {
  clientId?: string;
  clientSecret?: string;
  type?: string;
  allowedTenants?: string[];
  signinTenant?: string;
  authority?: string;
  signupPolicyName?: string;
  signinPolicyName?: string;
  profileEditingPolicyName?: string;
  passwordResetPolicyName?: string;
}

export interface IdentityProviderContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: IdentityProviderContractProperties;
}

export interface IdentityProviderList {
  value?: IdentityProviderContract[];
  nextLink?: string;
  count?: number;
}

export interface ClientSecretContract {
  clientSecret?: string;
}

export interface IdentityProviderCreateContract {
  properties?: IdentityProviderContractProperties;
}

export interface IdentityProviderUpdateParameters {
  properties?: IdentityProviderContractProperties;
}

export interface EntityTag {
  readonly etag: string | null;
}

export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface IdentityProviderScope extends ServiceScope {
  identityProviderName: string;
}

export interface ConditionalScope {
  ifMatch?: string;
}

export interface CreateOrUpdateParams extends IdentityProviderScope, ConditionalScope {
  body: IdentityProviderCreateContract;
}

export interface UpdateParams extends IdentityProviderScope, ConditionalScope {
  body: IdentityProviderUpdateParameters;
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

const IDENTITY_PROVIDERS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/identityProviders";
const IDENTITY_PROVIDER_PATH = `${IDENTITY_PROVIDERS_PATH}/{identityProviderName}`;
const LIST_SECRETS_PATH = `${IDENTITY_PROVIDER_PATH}/listSecrets`;

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: IDENTITY_PROVIDERS_PATH, operationId: "IdentityProvider_ListByService" },
  { method: "HEAD", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_GetEntityTag" },
  { method: "GET", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_Get" },
  { method: "PUT", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_CreateOrUpdate" },
  { method: "PATCH", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_Update" },
  { method: "DELETE", path: IDENTITY_PROVIDER_PATH, operationId: "IdentityProvider_Delete" },
  { method: "POST", path: LIST_SECRETS_PATH, operationId: "IdentityProvider_ListSecrets" },
];

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-01-01-preview";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function encodePathParam(key: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  if (/[/\\?#]/.test(value) || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${key}`);
  }
  return encodeURIComponent(value);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathParam(key, value);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const url = new URL(`${base.origin}${basePath}${path}`);
  if (url.origin !== base.origin || !url.pathname.startsWith(`${basePath}${path}`)) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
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

interface RequestSpec {
  method: string;
  path: string;
  pathParams: Record<string, string>;
  headers?: Record<string, string | undefined>;
  body?: unknown;
  raw?: boolean;
}

function scopePath(scope: ServiceScope): Record<string, string> {
  return {
    subscriptionId: scope.subscriptionId,
    resourceGroupName: scope.resourceGroupName,
    serviceName: scope.serviceName,
  };
}

function providerPath(scope: IdentityProviderScope): Record<string, string> {
  return { ...scopePath(scope), identityProviderName: scope.identityProviderName };
}

export class ApiManagementIdentityProviderClient {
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
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const path = fillPath(spec.path, spec.pathParams);
    const url = buildUrl(this.baseUrl, path, { "api-version": this.apiVersion });
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(spec.headers ?? {})) {
        if (value !== undefined) {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }
      let payload: string | undefined;
      if (spec.body !== undefined) {
        payload = JSON.stringify(spec.body);
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: spec.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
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
          if (spec.raw) {
            return { etag: response.headers.get("ETag") } as T;
          }
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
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

  /** IdentityProvider_ListByService (GET identityProviders). */
  listByService(params: ServiceScope): Promise<IdentityProviderList> {
    return this.request<IdentityProviderList>({
      method: "GET",
      path: IDENTITY_PROVIDERS_PATH,
      pathParams: scopePath(params),
    });
  }

  /** IdentityProvider_GetEntityTag (HEAD identityProviders/{name}). */
  getEntityTag(params: IdentityProviderScope): Promise<EntityTag> {
    return this.request<EntityTag>({
      method: "HEAD",
      path: IDENTITY_PROVIDER_PATH,
      pathParams: providerPath(params),
      raw: true,
    });
  }

  /** IdentityProvider_Get (GET identityProviders/{name}). */
  get(params: IdentityProviderScope): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>({
      method: "GET",
      path: IDENTITY_PROVIDER_PATH,
      pathParams: providerPath(params),
    });
  }

  /** IdentityProvider_CreateOrUpdate (PUT identityProviders/{name}). */
  createOrUpdate(params: CreateOrUpdateParams): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>({
      method: "PUT",
      path: IDENTITY_PROVIDER_PATH,
      pathParams: providerPath(params),
      headers: { "If-Match": params.ifMatch },
      body: params.body,
    });
  }

  /** IdentityProvider_Update (PATCH identityProviders/{name}). */
  update(params: UpdateParams): Promise<IdentityProviderContract> {
    return this.request<IdentityProviderContract>({
      method: "PATCH",
      path: IDENTITY_PROVIDER_PATH,
      pathParams: providerPath(params),
      headers: { "If-Match": params.ifMatch },
      body: params.body,
    });
  }

  /** IdentityProvider_Delete (DELETE identityProviders/{name}). */
  async delete(params: IdentityProviderScope & ConditionalScope): Promise<void> {
    await this.request<undefined>({
      method: "DELETE",
      path: IDENTITY_PROVIDER_PATH,
      pathParams: providerPath(params),
      headers: { "If-Match": params.ifMatch },
    });
  }

  /** IdentityProvider_ListSecrets (POST identityProviders/{name}/listSecrets). */
  listSecrets(params: IdentityProviderScope): Promise<ClientSecretContract> {
    return this.request<ClientSecretContract>({
      method: "POST",
      path: LIST_SECRETS_PATH,
      pathParams: providerPath(params),
    });
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementIdentityProviderClient {
  return new ApiManagementIdentityProviderClient(options);
}
