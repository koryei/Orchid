/**
 * Zero-dependency TypeScript SDK for the Azure API Management certificate API
 * (`Microsoft.ApiManagement` 2018-06-01-preview).
 *
 * Only Web Standards are used (`fetch`, `URL`, `Headers`, `AbortController`),
 * so the client runs unchanged in browsers, Bun, Deno and Node 18+.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "HEAD" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Common Azure resource contract fields. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

export interface CertificateContract extends Resource {
  readonly properties?: CertificateContractProperties;
}

export interface CertificateContractProperties {
  /** Expiration date of the certificate, in ISO 8601 format. */
  readonly expirationDate?: string;
  /** Subject attribute of the certificate. */
  readonly subject?: string;
  /** Thumbprint of the certificate. */
  readonly thumbprint?: string;
}

export interface CertificateCreateOrUpdateParameters {
  readonly properties: CertificateCreateOrUpdateProperties;
}

export interface CertificateCreateOrUpdateProperties {
  /** Base64 encoded certificate data. */
  readonly data: string;
  /** Password for the certificate. */
  readonly password?: string;
}

export interface CertificateCollection {
  readonly value?: CertificateContract[];
  readonly nextLink?: string;
  readonly count?: number;
}

export interface ErrorResponse {
  readonly error?: ErrorBody;
}

export interface ErrorBody {
  readonly code?: string;
  readonly message?: string;
  readonly details?: ErrorBody[];
}

export interface EntityTag {
  readonly etag: string | null;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface CertificateListQuery {
  /** OData filter, e.g. `name eq 'cert1'`. */
  readonly filter?: string;
  /** Number of records to return. */
  readonly top?: number;
  /** Number of records to skip. */
  readonly skip?: number;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiVersion?: string;
  readonly subscriptionId?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2018-06-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const CERTIFICATE_PATH = `${SERVICE_PATH}/certificates`;
const CERTIFICATE_ID_PATH = `${CERTIFICATE_PATH}/{certificateId}`;

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: CERTIFICATE_PATH, operationId: "Certificate_ListByService" },
  { method: "HEAD", path: CERTIFICATE_ID_PATH, operationId: "Certificate_GetEntityTag" },
  { method: "GET", path: CERTIFICATE_ID_PATH, operationId: "Certificate_Get" },
  { method: "PUT", path: CERTIFICATE_ID_PATH, operationId: "Certificate_CreateOrUpdate" },
  { method: "DELETE", path: CERTIFICATE_ID_PATH, operationId: "Certificate_Delete" },
];

export interface ServiceParams {
  readonly resourceGroupName: string;
  readonly serviceName: string;
}

export class ApiManagementCertificateClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = config.subscriptionId;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private pathParams(service: ServiceParams, certificateId?: string): { [key: string]: string } {
    const subscriptionId = this.subscriptionId;
    if (subscriptionId === undefined || subscriptionId.length === 0) {
      throw new Error("subscriptionId is required for this operation");
    }
    const params: { [key: string]: string } = {
      subscriptionId,
      resourceGroupName: service.resourceGroupName,
      serviceName: service.serviceName,
    };
    if (certificateId !== undefined) params.certificateId = certificateId;
    return params;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<Response> {
    const query: QueryParams = { ...options?.query, "api-version": this.apiVersion };
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        if (response.ok) return response;
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Azure request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const response = await this.send(method, pathTemplate, pathParams, options);
    const text = await response.text();
    return parseBody(text) as T;
  }

  /** `Certificate_ListByService` — lists certificates in the service instance. */
  listByService(service: ServiceParams, query: CertificateListQuery = {}): Promise<CertificateCollection> {
    return this.request<CertificateCollection>("GET", CERTIFICATE_PATH, this.pathParams(service), {
      query: { $filter: query.filter, $top: query.top, $skip: query.skip },
    });
  }

  /** `Certificate_GetEntityTag` — returns the ETag of the certificate. */
  async getEntityTag(service: ServiceParams, certificateId: string): Promise<EntityTag> {
    const response = await this.send("HEAD", CERTIFICATE_ID_PATH, this.pathParams(service, certificateId));
    return { etag: response.headers.get("etag") };
  }

  /** `Certificate_Get` — returns the certificate details. */
  get(service: ServiceParams, certificateId: string): Promise<CertificateContract> {
    return this.request<CertificateContract>("GET", CERTIFICATE_ID_PATH, this.pathParams(service, certificateId));
  }

  /** `Certificate_CreateOrUpdate` — creates or updates a certificate. */
  createOrUpdate(
    service: ServiceParams,
    certificateId: string,
    parameters: CertificateCreateOrUpdateParameters,
    ifMatch?: string
  ): Promise<CertificateContract> {
    return this.request<CertificateContract>("PUT", CERTIFICATE_ID_PATH, this.pathParams(service, certificateId), {
      body: parameters,
      headers: ifMatch === undefined ? {} : { "If-Match": ifMatch },
    });
  }

  /** `Certificate_Delete` — deletes the certificate. */
  async delete(service: ServiceParams, certificateId: string, ifMatch: string): Promise<void> {
    await this.send("DELETE", CERTIFICATE_ID_PATH, this.pathParams(service, certificateId), {
      headers: { "If-Match": ifMatch },
    });
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementCertificateClient {
  return new ApiManagementCertificateClient(config);
}
