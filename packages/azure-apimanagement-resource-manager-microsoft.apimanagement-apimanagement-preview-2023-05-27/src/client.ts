/**
 * Zero-dependency TypeScript SDK for the Azure API Management certificate
 * plane (api-version 2023-05-01-preview).
 *
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

/** Minimal fetch surface the client depends on. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ClientOptions {
  /** Management plane origin, e.g. https://management.azure.com */
  baseUrl?: string;
  /** Azure AD bearer token (user_impersonation scope). */
  accessToken?: string;
  /** API version query value. */
  apiVersion?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Injected fetch implementation (tests, proxies). */
  fetch?: FetchLike;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
}

export interface RequestOptions {
  /** Query string values; undefined/null entries are dropped. */
  query?: Record<string, string | number | boolean | undefined | null>;
  /** Extra headers for this request only. */
  headers?: Record<string, string>;
  /** JSON request body. */
  body?: unknown;
  /** Abort signal from the caller. */
  signal?: AbortSignal;
}

export interface ApiErrorBody {
  error?: { code?: string; message?: string; target?: string };
}

export class ApiError extends Error {
  readonly status: number;
  readonly requestId: string | null;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown, requestId: string | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
    this.requestId = requestId;
  }
}

export interface ApiResponse<T> {
  data: T;
  status: number;
  etag: string | null;
  requestId: string | null;
  headers: Headers;
}

export interface CertificateContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: {
    subject?: string;
    thumbprint?: string;
    expirationDate?: string;
    keyVault?: Record<string, unknown>;
    [key: string]: unknown;
  };
}

export interface CertificateCreateOrUpdateParameters {
  properties: {
    data?: string;
    password?: string;
    keyVault?: Record<string, unknown>;
  };
}

export interface CertificateCollection {
  value?: CertificateContract[];
  nextLink?: string;
  count?: number;
}

export interface ResourceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface CertificateParams extends ResourceParams {
  certificateId: string;
}

export const SDK_ENDPOINTS: SDKEndpoint[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates",
    operationId: "Certificate_ListByService",
  },
  {
    method: "HEAD",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_GetEntityTag",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_Get",
  },
  {
    method: "PUT",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}",
    operationId: "Certificate_Delete",
  },
  {
    method: "POST",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}/refreshSecret",
    operationId: "Certificate_RefreshSecret",
  },
];

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2023-05-01-preview";

const LIST_PATH = SDK_ENDPOINTS[0]?.path ?? "";
const ITEM_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates/{certificateId}";
const REFRESH_PATH = `${ITEM_PATH}/refreshSecret`;

function fillPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`missing path parameter: ${key}`);
    return encodeURIComponent(value);
  });
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export class ApiManagementCertificateClient {
  private readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiVersion: string;
  private readonly baseHeaders: Record<string, string>;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.accessToken = options.accessToken;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.baseHeaders = { accept: "application/json", ...(options.headers ?? {}) };
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  /** Low-level request helper shared by every operation. */
  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined || value === null) continue;
      url.searchParams.set(key, String(value));
    }

    const headers = new Headers({ ...this.baseHeaders, ...(options.headers ?? {}) });
    if (this.accessToken) headers.set("authorization", `Bearer ${this.accessToken}`);
    let body: string | undefined;
    if (options.body !== undefined) {
      headers.set("content-type", "application/json");
      body = JSON.stringify(options.body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = () => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchImpl(url.toString(), {
        method,
        headers,
        body,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed: unknown = text ? safeJson(text) : undefined;
      if (!response.ok) {
        const detail = (parsed as ApiErrorBody | undefined)?.error;
        throw new ApiError(
          response.status,
          detail?.message ?? `request failed with status ${response.status}`,
          parsed,
          response.headers.get("x-ms-request-id")
        );
      }
      return {
        data: parsed as T,
        status: response.status,
        etag: response.headers.get("etag"),
        requestId: response.headers.get("x-ms-request-id"),
        headers: response.headers,
      };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  private itemPath(params: CertificateParams): string {
    return fillPath(ITEM_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      certificateId: params.certificateId,
    });
  }

  /** Certificate_ListByService */
  listByService(
    params: ResourceParams,
    query: { filter?: string; top?: number; skip?: number; isKeyVaultRefreshFailed?: boolean } = {}
  ): Promise<ApiResponse<CertificateCollection>> {
    const path = fillPath(LIST_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
    });
    return this.request<CertificateCollection>("GET", path, {
      query: {
        $filter: query.filter,
        $top: query.top,
        $skip: query.skip,
        isKeyVaultRefreshFailed: query.isKeyVaultRefreshFailed,
      },
    });
  }

  /** Certificate_GetEntityTag */
  getEntityTag(params: CertificateParams): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("HEAD", this.itemPath(params));
  }

  /** Certificate_Get */
  get(params: CertificateParams): Promise<ApiResponse<CertificateContract>> {
    return this.request<CertificateContract>("GET", this.itemPath(params));
  }

  /** Certificate_CreateOrUpdate */
  createOrUpdate(
    params: CertificateParams,
    body: CertificateCreateOrUpdateParameters,
    ifMatch?: string
  ): Promise<ApiResponse<CertificateContract>> {
    return this.request<CertificateContract>("PUT", this.itemPath(params), {
      body,
      headers: ifMatch ? { "if-match": ifMatch } : {},
    });
  }

  /** Certificate_Delete */
  delete(params: CertificateParams, ifMatch: string): Promise<ApiResponse<undefined>> {
    return this.request<undefined>("DELETE", this.itemPath(params), {
      headers: { "if-match": ifMatch },
    });
  }

  /** Certificate_RefreshSecret */
  refreshSecret(params: CertificateParams): Promise<ApiResponse<CertificateContract>> {
    const path = fillPath(REFRESH_PATH, {
      subscriptionId: params.subscriptionId,
      resourceGroupName: params.resourceGroupName,
      serviceName: params.serviceName,
      certificateId: params.certificateId,
    });
    return this.request<CertificateContract>("POST", path);
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementCertificateClient {
  return new ApiManagementCertificateClient(options);
}
