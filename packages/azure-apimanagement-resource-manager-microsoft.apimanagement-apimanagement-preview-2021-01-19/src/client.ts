/**
 * Zero-dependency TypeScript SDK for the Azure API Management certificate
 * preview API (2021-01-01-preview). Uses only Web Standards: fetch, URL,
 * Headers and AbortController.
 */

export interface KeyVaultContractCreateProperties {
  secretIdentifier?: string;
  identityClientId?: string;
}

export interface CertificateContractProperties {
  subject?: string;
  thumbprint?: string;
  expirationDate?: string;
  keyVault?: KeyVaultContractCreateProperties;
}

export interface CertificateContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: CertificateContractProperties;
}

export interface CertificateCreateOrUpdateParametersProperties {
  data: string;
  password?: string;
  keyVault?: KeyVaultContractCreateProperties;
}

export interface CertificateCreateOrUpdateParameters {
  properties: CertificateCreateOrUpdateParametersProperties;
}

export interface CertificateCollection {
  value: CertificateContract[];
  nextLink?: string;
  count?: number;
}

export interface ErrorResponse {
  error?: {
    code?: string;
    message?: string;
  };
}

export interface ListCertificatesOptions {
  filter?: string;
  top?: number;
  skip?: number;
  isKeyVaultRefreshFailed?: boolean;
}

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ClientOptions {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  apiVersion?: string;
  baseUrl?: string;
  token?: string;
  fetch?: FetchLike;
  signal?: AbortSignal;
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ApiResult<T> {
  status: number;
  data: T;
  etag?: string;
  headers: Headers;
}

export interface EndpointDescriptor {
  method: string;
  path: string;
  operationId: string;
}

export const DEFAULT_API_VERSION = "2021-01-01-preview";
export const DEFAULT_BASE_URL = "https://management.azure.com";

const CERTIFICATES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/certificates";
const CERTIFICATE_PATH = `${CERTIFICATES_PATH}/{certificateId}`;

export const SDK_ENDPOINTS: EndpointDescriptor[] = [
  { method: "GET", path: CERTIFICATES_PATH, operationId: "Certificate_ListByService" },
  { method: "HEAD", path: CERTIFICATE_PATH, operationId: "Certificate_GetEntityTag" },
  { method: "GET", path: CERTIFICATE_PATH, operationId: "Certificate_Get" },
  { method: "PUT", path: CERTIFICATE_PATH, operationId: "Certificate_CreateOrUpdate" },
  { method: "DELETE", path: CERTIFICATE_PATH, operationId: "Certificate_Delete" },
  { method: "POST", path: `${CERTIFICATE_PATH}/refreshSecret`, operationId: "Certificate_RefreshSecret" },
];

export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, body: string) {
    super(`Azure API Management request failed with status ${status}: ${body}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

function serviceBase(options: ClientOptions): string {
  const subscriptionId = encodeURIComponent(options.subscriptionId);
  const resourceGroupName = encodeURIComponent(options.resourceGroupName);
  const serviceName = encodeURIComponent(options.serviceName);
  return `/subscriptions/${subscriptionId}/resourceGroups/${resourceGroupName}/providers/Microsoft.ApiManagement/service/${serviceName}`;
}

function parseBody<T>(raw: string): T {
  if (raw.length === 0) {
    return undefined as T;
  }
  return JSON.parse(raw) as T;
}

export class ApiManagementClient {
  private readonly options: ClientOptions;
  private readonly fetchImpl: FetchLike;

  constructor(options: ClientOptions) {
    this.options = options;
    const fetchImpl = options.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== "function") {
      throw new Error("No fetch implementation available in this environment");
    }
    this.fetchImpl = fetchImpl;
  }

  async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
    const url = new URL(path, this.options.baseUrl ?? DEFAULT_BASE_URL);
    url.searchParams.set("api-version", this.options.apiVersion ?? DEFAULT_API_VERSION);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }

    const headers = new Headers({ Accept: "application/json" });
    headers.set("Authorization", `Bearer ${this.options.token ?? ""}`);
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    for (const [key, value] of Object.entries(options.headers ?? {})) {
      headers.set(key, value);
    }

    const init: RequestInit = {
      method,
      headers,
      signal: options.signal ?? this.options.signal,
    };
    if (options.body !== undefined) {
      init.body = JSON.stringify(options.body);
    }

    const response = await this.fetchImpl(url.toString(), init);
    const rawBody = await response.text();
    if (!response.ok) {
      throw new ApiError(response.status, rawBody);
    }

    const etag = response.headers.get("ETag") ?? undefined;
    return { status: response.status, data: parseBody<T>(rawBody), etag, headers: response.headers };
  }

  async listCertificates(options: ListCertificatesOptions = {}): Promise<ApiResult<CertificateCollection>> {
    return this.request<CertificateCollection>("GET", `${serviceBase(this.options)}/certificates`, {
      query: {
        "$filter": options.filter,
        "$top": options.top,
        "$skip": options.skip,
        isKeyVaultRefreshFailed: options.isKeyVaultRefreshFailed,
      },
    });
  }

  async getCertificateEntityTag(certificateId: string): Promise<ApiResult<undefined>> {
    const id = encodeURIComponent(certificateId);
    return this.request<undefined>("HEAD", `${serviceBase(this.options)}/certificates/${id}`);
  }

  async getCertificate(certificateId: string): Promise<ApiResult<CertificateContract>> {
    const id = encodeURIComponent(certificateId);
    return this.request<CertificateContract>("GET", `${serviceBase(this.options)}/certificates/${id}`);
  }

  async createOrUpdateCertificate(
    certificateId: string,
    parameters: CertificateCreateOrUpdateParameters,
    ifMatch?: string
  ): Promise<ApiResult<CertificateContract>> {
    const id = encodeURIComponent(certificateId);
    return this.request<CertificateContract>("PUT", `${serviceBase(this.options)}/certificates/${id}`, {
      body: parameters,
      headers: ifMatch === undefined ? undefined : { "If-Match": ifMatch },
    });
  }

  async deleteCertificate(certificateId: string, ifMatch: string): Promise<ApiResult<undefined>> {
    const id = encodeURIComponent(certificateId);
    return this.request<undefined>("DELETE", `${serviceBase(this.options)}/certificates/${id}`, {
      headers: { "If-Match": ifMatch },
    });
  }

  async refreshCertificateSecret(certificateId: string): Promise<ApiResult<CertificateContract>> {
    const id = encodeURIComponent(certificateId);
    return this.request<CertificateContract>(
      "POST",
      `${serviceBase(this.options)}/certificates/${id}/refreshSecret`
    );
  }
}

export function createClient(options: ClientOptions): ApiManagementClient {
  return new ApiManagementClient(options);
}
