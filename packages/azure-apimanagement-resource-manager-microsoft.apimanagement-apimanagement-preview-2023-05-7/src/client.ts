/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * Authorization Providers API (2023-05-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export const API_VERSION = "2023-05-01-preview";
export const DEFAULT_BASE_URL = "https://management.azure.com";

const P_AUTH_PROVIDERS =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/authorizationProviders";
const P_AUTH_PROVIDER = `${P_AUTH_PROVIDERS}/{authorizationProviderId}`;
const P_AUTHORIZATIONS = `${P_AUTH_PROVIDER}/authorizations`;
const P_AUTHORIZATION = `${P_AUTHORIZATIONS}/{authorizationId}`;
const P_LOGIN_LINKS = `${P_AUTHORIZATION}/getLoginLinks`;
const P_CONFIRM_CONSENT = `${P_AUTHORIZATION}/confirmConsentCode`;
const P_ACCESS_POLICIES = `${P_AUTHORIZATION}/accessPolicies`;
const P_ACCESS_POLICY = `${P_ACCESS_POLICIES}/{authorizationAccessPolicyId}`;

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

export const SDK_ENDPOINTS: SDKEndpoint[] = [
  { method: "GET", path: P_AUTH_PROVIDERS, operationId: "AuthorizationProvider_ListByService" },
  { method: "GET", path: P_AUTH_PROVIDER, operationId: "AuthorizationProvider_Get" },
  { method: "PUT", path: P_AUTH_PROVIDER, operationId: "AuthorizationProvider_CreateOrUpdate" },
  { method: "DELETE", path: P_AUTH_PROVIDER, operationId: "AuthorizationProvider_Delete" },
  { method: "GET", path: P_AUTHORIZATIONS, operationId: "Authorization_ListByAuthorizationProvider" },
  { method: "GET", path: P_AUTHORIZATION, operationId: "Authorization_Get" },
  { method: "PUT", path: P_AUTHORIZATION, operationId: "Authorization_CreateOrUpdate" },
  { method: "DELETE", path: P_AUTHORIZATION, operationId: "Authorization_Delete" },
  { method: "POST", path: P_LOGIN_LINKS, operationId: "AuthorizationLoginLinks_Post" },
  { method: "POST", path: P_CONFIRM_CONSENT, operationId: "Authorization_ConfirmConsentCode" },
  { method: "GET", path: P_ACCESS_POLICIES, operationId: "AuthorizationAccessPolicy_ListByAuthorization" },
  { method: "GET", path: P_ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_Get" },
  { method: "PUT", path: P_ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_CreateOrUpdate" },
  { method: "DELETE", path: P_ACCESS_POLICY, operationId: "AuthorizationAccessPolicy_Delete" },
];

export interface Collection<T> {
  value?: T[];
  nextLink?: string;
  count?: number;
}

export interface AuthorizationProviderContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: Record<string, unknown>;
}

export interface AuthorizationContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: Record<string, unknown>;
}

export interface AuthorizationAccessPolicyContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: Record<string, unknown>;
}

export interface AuthorizationLoginRequestContract {
  postLoginRedirectUrl?: string;
}

export interface AuthorizationLoginResponseContract {
  loginLink?: string;
}

export interface AuthorizationConfirmConsentCodeRequestContract {
  consentCode?: string;
}

export type PathParams = Record<string, string>;

export interface ListQuery {
  filter?: string;
  top?: number;
  skip?: number;
}

export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface OrchidClientOptions {
  baseUrl?: string;
  subscriptionId?: string;
  apiVersion?: string;
  token?: string;
  fetch?: typeof fetch;
  signal?: AbortSignal;
}

export interface ApiResponse<T> {
  status: number;
  headers: Headers;
  data: T | undefined;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, message: string, body = "") {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new OrchidApiError(0, `missing path parameter: ${key}`, template);
    }
    return encodeURIComponent(value);
  });
}

function buildQuery(query: ListQuery | undefined, apiVersion: string): string {
  const search = new URLSearchParams();
  search.set("api-version", apiVersion);
  if (query) {
    if (query.filter !== undefined) search.set("$filter", query.filter);
    if (query.top !== undefined) search.set("$top", String(query.top));
    if (query.skip !== undefined) search.set("$skip", String(query.skip));
  }
  return search.toString();
}

export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly subscriptionId: string | undefined;
  private readonly signal: AbortSignal | undefined;

  constructor(options: OrchidClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.token = options.token;
    this.fetchImpl = options.fetch ?? globalThis.fetch;
    this.subscriptionId = options.subscriptionId;
    this.signal = options.signal;
  }

  private async request<T>(
    method: string,
    template: string,
    params: PathParams,
    query?: ListQuery,
    body?: unknown,
    options?: RequestOptions,
  ): Promise<ApiResponse<T>> {
    const merged: PathParams = { ...params };
    if (merged.subscriptionId === undefined && this.subscriptionId !== undefined) {
      merged.subscriptionId = this.subscriptionId;
    }
    const url = new URL(this.baseUrl + fillPath(template, merged));
    url.search = buildQuery(query, this.apiVersion);

    const headers = new Headers({ Accept: "application/json" });
    if (this.token !== undefined) headers.set("Authorization", `Bearer ${this.token}`);
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (options?.headers) {
      for (const [key, value] of Object.entries(options.headers)) headers.set(key, value);
    }

    const init: RequestInit = {
      method,
      headers,
      signal: options?.signal ?? this.signal,
    };
    if (body !== undefined) init.body = JSON.stringify(body);

    const response = await this.fetchImpl(url, init);
    const text = await response.text();
    if (!response.ok) {
      throw new OrchidApiError(response.status, `HTTP ${response.status} for ${method} ${template}`, text);
    }
    let data: T | undefined;
    if (text.length > 0) data = JSON.parse(text) as T;
    return { status: response.status, headers: response.headers, data };
  }

  authorizationProviders = {
    listByService: (params: PathParams, query?: ListQuery, options?: RequestOptions) =>
      this.request<Collection<AuthorizationProviderContract>>("GET", P_AUTH_PROVIDERS, params, query, undefined, options),
    get: (params: PathParams, options?: RequestOptions) =>
      this.request<AuthorizationProviderContract>("GET", P_AUTH_PROVIDER, params, undefined, undefined, options),
    createOrUpdate: (params: PathParams, body: AuthorizationProviderContract, options?: RequestOptions) =>
      this.request<AuthorizationProviderContract>("PUT", P_AUTH_PROVIDER, params, undefined, body, options),
    delete: (params: PathParams, options?: RequestOptions) =>
      this.request<void>("DELETE", P_AUTH_PROVIDER, params, undefined, undefined, options),
  };

  authorizations = {
    listByAuthorizationProvider: (params: PathParams, query?: ListQuery, options?: RequestOptions) =>
      this.request<Collection<AuthorizationContract>>("GET", P_AUTHORIZATIONS, params, query, undefined, options),
    get: (params: PathParams, options?: RequestOptions) =>
      this.request<AuthorizationContract>("GET", P_AUTHORIZATION, params, undefined, undefined, options),
    createOrUpdate: (params: PathParams, body: AuthorizationContract, options?: RequestOptions) =>
      this.request<AuthorizationContract>("PUT", P_AUTHORIZATION, params, undefined, body, options),
    delete: (params: PathParams, options?: RequestOptions) =>
      this.request<void>("DELETE", P_AUTHORIZATION, params, undefined, undefined, options),
    postLoginLinks: (params: PathParams, body: AuthorizationLoginRequestContract, options?: RequestOptions) =>
      this.request<AuthorizationLoginResponseContract>("POST", P_LOGIN_LINKS, params, undefined, body, options),
    confirmConsentCode: (
      params: PathParams,
      body: AuthorizationConfirmConsentCodeRequestContract,
      options?: RequestOptions,
    ) => this.request<void>("POST", P_CONFIRM_CONSENT, params, undefined, body, options),
  };

  accessPolicies = {
    listByAuthorization: (params: PathParams, query?: ListQuery, options?: RequestOptions) =>
      this.request<Collection<AuthorizationAccessPolicyContract>>(
        "GET",
        P_ACCESS_POLICIES,
        params,
        query,
        undefined,
        options,
      ),
    get: (params: PathParams, options?: RequestOptions) =>
      this.request<AuthorizationAccessPolicyContract>("GET", P_ACCESS_POLICY, params, undefined, undefined, options),
    createOrUpdate: (params: PathParams, body: AuthorizationAccessPolicyContract, options?: RequestOptions) =>
      this.request<AuthorizationAccessPolicyContract>("PUT", P_ACCESS_POLICY, params, undefined, body, options),
    delete: (params: PathParams, options?: RequestOptions) =>
      this.request<void>("DELETE", P_ACCESS_POLICY, params, undefined, undefined, options),
  };
}

export function createClient(options: OrchidClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
