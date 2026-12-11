/**
 * Zero-dependency TypeScript SDK for the Azure API Management authorization
 * provider resource provider (`2023-03-01-preview`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const PROVIDERS = `${SERVICE}/authorizationProviders`;
const PROVIDER = `${PROVIDERS}/{authorizationProviderId}`;
const AUTHORIZATIONS = `${PROVIDER}/authorizations`;
const AUTHORIZATION = `${AUTHORIZATIONS}/{authorizationId}`;
const LOGIN_LINKS = `${AUTHORIZATION}/getLoginLinks`;
const CONSENT_CODE = `${AUTHORIZATION}/confirmConsentCode`;
const ACCESS_POLICIES = `${AUTHORIZATION}/accessPolicies`;
const ACCESS_POLICY = `${ACCESS_POLICIES}/{authorizationAccessPolicyId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: PROVIDERS, operationId: "AuthorizationProvider_ListByService" },
  { method: "GET", path: PROVIDER, operationId: "AuthorizationProvider_Get" },
  { method: "PUT", path: PROVIDER, operationId: "AuthorizationProvider_CreateOrUpdate" },
  { method: "DELETE", path: PROVIDER, operationId: "AuthorizationProvider_Delete" },
  { method: "GET", path: AUTHORIZATIONS, operationId: "Authorization_ListByAuthorizationProvider" },
  { method: "GET", path: AUTHORIZATION, operationId: "Authorization_Get" },
  { method: "PUT", path: AUTHORIZATION, operationId: "Authorization_CreateOrUpdate" },
  { method: "DELETE", path: AUTHORIZATION, operationId: "Authorization_Delete" },
  { method: "POST", path: LOGIN_LINKS, operationId: "AuthorizationLoginLinks_Post" },
  { method: "POST", path: CONSENT_CODE, operationId: "Authorization_ConfirmConsentCode" },
  { method: "GET", path: ACCESS_POLICIES, operationId: "AuthorizationAccessPolicy_ListByAuthorization" },
  { method: "GET", path: ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_Get" },
  { method: "PUT", path: ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_CreateOrUpdate" },
  { method: "DELETE", path: ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_Delete" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated service routes. */
export type PathValue = string | number | boolean;

/** Resource metadata shared by every API Management entity. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** Authorization provider OAuth2 settings (secrets are write-only). */
export interface AuthorizationProviderOAuth2Settings {
  readonly redirectUrl?: string;
  readonly grantTypes?: {
    readonly authorizationCode?: { readonly clientId?: string; readonly clientSecret?: string };
    readonly clientCredentials?: { readonly clientId?: string; readonly clientSecret?: string };
  };
}

/** Authorization provider contract properties. */
export interface AuthorizationProviderContractProperties {
  readonly displayName?: string;
  readonly identityProvider?: string;
  readonly oauth2?: AuthorizationProviderOAuth2Settings;
}

/** Authorization provider details. */
export interface AuthorizationProviderContract extends Resource {
  readonly properties?: AuthorizationProviderContractProperties;
}

/** Paged authorization provider collection. */
export interface AuthorizationProviderCollection {
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationProviderContract[];
}

/** Authorization contract properties. */
export interface AuthorizationContractProperties {
  readonly authorizationType?: string;
  readonly error?: { readonly code?: string; readonly message?: string };
  readonly oauth2GrantType?: string;
  readonly parameters?: Record<string, string>;
  readonly status?: string;
}

/** Authorization details. */
export interface AuthorizationContract extends Resource {
  readonly properties?: AuthorizationContractProperties;
}

/** Paged authorization collection. */
export interface AuthorizationCollection {
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationContract[];
}

/** Request payload for the login-link operation. */
export interface AuthorizationLoginRequestContract {
  readonly postLoginRedirectUrl?: string;
}

/** Response payload of the login-link operation. */
export interface AuthorizationLoginResponseContract {
  readonly loginLink?: string;
}

/** Request payload for the consent-code confirmation operation. */
export interface AuthorizationConfirmConsentCodeRequestContract {
  readonly consentCode?: string;
}

/** Authorization access policy contract properties. */
export interface AuthorizationAccessPolicyContractProperties {
  readonly appIds?: readonly string[] | null;
  readonly objectId?: string;
  readonly tenantId?: string;
}

/** Authorization access policy details. */
export interface AuthorizationAccessPolicyContract extends Resource {
  readonly properties?: AuthorizationAccessPolicyContractProperties;
}

/** Paged authorization access policy collection. */
export interface AuthorizationAccessPolicyCollection {
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationAccessPolicyContract[];
}

/** Error Field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error Response. */
export interface ErrorResponse {
  readonly error?: { readonly code?: string; readonly details?: readonly ErrorFieldContract[]; readonly message?: string };
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly accessToken?: string | (() => string | Promise<string>);
  readonly headers?: Record<string, string>;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters identifying an API Management service instance. */
export interface ServiceParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

/** Optional OData paging / filtering for list operations. */
export interface ListParams extends ServiceParams {
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
}

/** Parameters identifying an authorization provider. */
export interface ProviderParams extends ServiceParams {
  readonly authorizationProviderId: string;
}

/** Parameters identifying an authorization. */
export interface AuthorizationParams extends ProviderParams {
  readonly authorizationId: string;
}

/** Parameters identifying an authorization access policy. */
export interface AccessPolicyParams extends AuthorizationParams {
  readonly authorizationAccessPolicyId: string;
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
const RETRYABLE = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function headerValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function pathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function query(entries: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Azure API Management authorization provider API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const providers = await client.authorizationProviderListByService({ subscriptionId, resourceGroupName, serviceName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly token: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    search: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return pathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(search)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET .../authorizationProviders` — lists authorization providers in a service. */
  authorizationProviderListByService(p: ListParams, o: RequestOptions = {}): Promise<AuthorizationProviderCollection> {
    return this.send("GET", PROVIDERS, service(p), query({ "$filter": p.filter, "$top": p.top, "$skip": p.skip }), o);
  }

  /** `GET .../authorizationProviders/{authorizationProviderId}`. */
  authorizationProviderGet(p: ProviderParams, o: RequestOptions = {}): Promise<AuthorizationProviderContract> {
    return this.send("GET", PROVIDER, provider(p), {}, o);
  }

  /** `PUT .../authorizationProviders/{authorizationProviderId}`. */
  authorizationProviderCreateOrUpdate(
    p: ProviderParams & { readonly body: AuthorizationProviderContract; readonly ifMatch?: string },
    o: RequestOptions = {}
  ): Promise<AuthorizationProviderContract> {
    const q = query({});
    return this.sendWrapped("PUT", PROVIDER, provider(p), q, o, p.body, p.ifMatch);
  }

  /** `DELETE .../authorizationProviders/{authorizationProviderId}`. */
  authorizationProviderDelete(
    p: ProviderParams & { readonly ifMatch: string },
    o: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", PROVIDER, provider(p), {}, o, undefined, p.ifMatch);
  }

  /** `GET .../authorizations` — lists authorizations of a provider. */
  authorizationListByAuthorizationProvider(
    p: ProviderParams & { readonly filter?: string; readonly top?: number; readonly skip?: number },
    o: RequestOptions = {}
  ): Promise<AuthorizationCollection> {
    return this.send(
      "GET",
      AUTHORIZATIONS,
      provider(p),
      query({ "$filter": p.filter, "$top": p.top, "$skip": p.skip }),
      o
    );
  }

  /** `GET .../authorizations/{authorizationId}`. */
  authorizationGet(p: AuthorizationParams, o: RequestOptions = {}): Promise<AuthorizationContract> {
    return this.send("GET", AUTHORIZATION, authorization(p), {}, o);
  }

  /** `PUT .../authorizations/{authorizationId}`. */
  authorizationCreateOrUpdate(
    p: AuthorizationParams & { readonly body: AuthorizationContract; readonly ifMatch?: string },
    o: RequestOptions = {}
  ): Promise<AuthorizationContract> {
    return this.send("PUT", AUTHORIZATION, authorization(p), {}, o, p.body, p.ifMatch);
  }

  /** `DELETE .../authorizations/{authorizationId}`. */
  authorizationDelete(p: AuthorizationParams & { readonly ifMatch: string }, o: RequestOptions = {}): Promise<void> {
    return this.send<void>("DELETE", AUTHORIZATION, authorization(p), {}, o, undefined, p.ifMatch);
  }

  /** `POST .../authorizations/{authorizationId}/getLoginLinks`. */
  authorizationLoginLinksPost(
    p: AuthorizationParams & { readonly body: AuthorizationLoginRequestContract },
    o: RequestOptions = {}
  ): Promise<AuthorizationLoginResponseContract> {
    return this.send("POST", LOGIN_LINKS, authorization(p), {}, o, p.body);
  }

  /** `POST .../authorizations/{authorizationId}/confirmConsentCode`. */
  authorizationConfirmConsentCode(
    p: AuthorizationParams & { readonly body: AuthorizationConfirmConsentCodeRequestContract },
    o: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("POST", CONSENT_CODE, authorization(p), {}, o, p.body);
  }

  /** `GET .../accessPolicies` — lists access policies of an authorization. */
  authorizationAccessPolicyListByAuthorization(
    p: AuthorizationParams & { readonly filter?: string; readonly top?: number; readonly skip?: number },
    o: RequestOptions = {}
  ): Promise<AuthorizationAccessPolicyCollection> {
    return this.send(
      "GET",
      ACCESS_POLICIES,
      authorization(p),
      query({ "$filter": p.filter, "$top": p.top, "$skip": p.skip }),
      o
    );
  }

  /** `GET .../accessPolicies/{authorizationAccessPolicyId}`. */
  authorizationAccessPolicyGet(p: AccessPolicyParams, o: RequestOptions = {}): Promise<AuthorizationAccessPolicyContract> {
    return this.send("GET", ACCESS_POLICY, accessPolicy(p), {}, o);
  }

  /** `PUT .../accessPolicies/{authorizationAccessPolicyId}`. */
  authorizationAccessPolicyCreateOrUpdate(
    p: AccessPolicyParams & { readonly body: AuthorizationAccessPolicyContract; readonly ifMatch?: string },
    o: RequestOptions = {}
  ): Promise<AuthorizationAccessPolicyContract> {
    return this.send("PUT", ACCESS_POLICY, accessPolicy(p), {}, o, p.body, p.ifMatch);
  }

  /** `DELETE .../accessPolicies/{authorizationAccessPolicyId}`. */
  authorizationAccessPolicyDelete(
    p: AccessPolicyParams & { readonly ifMatch: string },
    o: RequestOptions = {}
  ): Promise<void> {
    return this.send<void>("DELETE", ACCESS_POLICY, accessPolicy(p), {}, o, undefined, p.ifMatch);
  }

  private async sendWrapped<T>(
    method: string,
    template: string,
    pathParams: Record<string, PathValue>,
    search: Record<string, QueryValue>,
    options: RequestOptions,
    body: unknown,
    ifMatch?: string
  ): Promise<T> {
    return this.send<T>(method, template, pathParams, search, options, body, ifMatch);
  }

  private async send<T>(
    method: string,
    template: string,
    pathParams: Record<string, PathValue>,
    search: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown,
    ifMatch?: string
  ): Promise<T> {
    const url = this.buildUrl(template, pathParams, {
      ...search,
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const hasBody = body !== undefined;
    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      options.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, headerValue(value));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }
        if (ifMatch !== undefined) {
          headers.set("If-Match", headerValue(ifMatch));
        }
        const token = typeof this.token === "function" ? await this.token() : this.token;
        if (token) {
          headers.set("Authorization", headerValue(`Bearer ${token}`));
        }
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: hasBody ? JSON.stringify(body) : undefined,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) {
          return (text.length === 0 ? undefined : JSON.parse(text)) as T;
        }
        const payload: unknown = text.length === 0 ? undefined : safeJson(text);
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await sleep(
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(retryAfter * 1000, 2_000)
              : this.baseDelayMs * (attempt + 1)
          );
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, payload);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error instanceof Error ? error : new Error(String(error));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forward);
      }
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function service(p: ServiceParams): Record<string, PathValue> {
  return { subscriptionId: p.subscriptionId, resourceGroupName: p.resourceGroupName, serviceName: p.serviceName };
}

function provider(p: ProviderParams): Record<string, PathValue> {
  return { ...service(p), authorizationProviderId: p.authorizationProviderId };
}

function authorization(p: AuthorizationParams): Record<string, PathValue> {
  return { ...provider(p), authorizationId: p.authorizationId };
}

function accessPolicy(p: AccessPolicyParams): Record<string, PathValue> {
  return { ...authorization(p), authorizationAccessPolicyId: p.authorizationAccessPolicyId };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
