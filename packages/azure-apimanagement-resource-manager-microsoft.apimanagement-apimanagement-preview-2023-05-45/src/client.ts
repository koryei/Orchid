/**
 * Zero-dependency TypeScript SDK for the Azure API Management ApiVersionSet
 * resource provider (api-version 2023-05-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export type HttpMethod = "GET" | "HEAD" | "PUT" | "PATCH" | "DELETE" | "POST";

export const API_VERSION = "2023-05-01-preview";
export const DEFAULT_BASE_URL = "https://management.azure.com";

export const SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}/apiVersionSets";
export const VERSION_SET_PATH = `${SERVICE_PATH}/{versionSetId}`;

export interface ApiVersionSetProperties {
  description?: string;
  displayName?: string;
  apiVersions?: string[];
  versionHeaderName?: string;
  versionQueryName?: string;
  versioningScheme?: "Segment" | "Query" | "Header";
}

export interface ApiVersionSetContract {
  id?: string;
  name?: string;
  type?: string;
  properties?: ApiVersionSetProperties;
}

export interface ApiVersionSetUpdateParameters {
  properties?: Partial<ApiVersionSetProperties>;
}

export interface ApiVersionSetListResult {
  value?: ApiVersionSetContract[];
  count?: number;
  nextLink?: string;
}

export interface SdkResponse<T> {
  status: number;
  etag: string | null;
  body: T | undefined;
}

export interface ClientOptions {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string | (() => string | Promise<string>);
  fetchImpl?: typeof fetch;
  maxRetries?: number;
  retryBaseMs?: number;
  timeoutMs?: number;
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  ifMatch?: string;
  ifNoneMatch?: string;
}

export const SDK_ENDPOINTS: Array<{ method: string; path: string; operationId: string }> = [
  { method: "GET", path: SERVICE_PATH, operationId: "ApiVersionSet_ListByService" },
  { method: "HEAD", path: VERSION_SET_PATH, operationId: "ApiVersionSet_GetEntityTag" },
  { method: "GET", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Get" },
  { method: "PUT", path: VERSION_SET_PATH, operationId: "ApiVersionSet_CreateOrUpdate" },
  { method: "PATCH", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Update" },
  { method: "DELETE", path: VERSION_SET_PATH, operationId: "ApiVersionSet_Delete" },
];

export function fillPath(template: string, values: Record<string, string>): string {
  let out = template;
  for (const key of Object.keys(values)) {
    const value = values[key];
    if (value === undefined) continue;
    out = out.split(`{${key}}`).join(encodeURIComponent(value));
  }
  return out;
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function parseRetryAfter(header: string | null, fallbackMs: number): number {
  if (!header) return fallbackMs;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 60_000);
  const at = Date.parse(header);
  if (Number.isFinite(at)) return Math.max(0, Math.min(at - Date.now(), 60_000));
  return fallbackMs;
}

export class ApiVersionSetClient {
  private readonly subscriptionId: string;
  private readonly resourceGroupName: string;
  private readonly serviceName: string;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | (() => string | Promise<string>) | undefined;
  private readonly fetchImpl: typeof fetch;
  private readonly maxRetries: number;
  private readonly retryBaseMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions) {
    this.subscriptionId = options.subscriptionId;
    this.resourceGroupName = options.resourceGroupName;
    this.serviceName = options.serviceName;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? API_VERSION;
    this.accessToken = options.accessToken;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.maxRetries = options.maxRetries ?? 3;
    this.retryBaseMs = options.retryBaseMs ?? 100;
    this.timeoutMs = options.timeoutMs ?? 0;
  }

  private resourcePath(versionSetId?: string): string {
    const base = fillPath(SERVICE_PATH, {
      subscriptionId: this.subscriptionId,
      resourceGroupName: this.resourceGroupName,
      serviceName: this.serviceName,
    });
    if (versionSetId === undefined) return base;
    return `${base}/${encodeURIComponent(versionSetId)}`;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "string") return this.accessToken;
    if (typeof this.accessToken === "function") return await this.accessToken();
    return undefined;
  }

  async request<T>(method: HttpMethod, path: string, options: RequestOptions = {}): Promise<SdkResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }

    const headers = new Headers({ accept: "application/json" });
    const token = await this.resolveToken();
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (options.body !== undefined) headers.set("content-type", "application/json");
    if (options.ifMatch) headers.set("if-match", options.ifMatch);
    if (options.ifNoneMatch) headers.set("if-none-match", options.ifNoneMatch);

    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const attempts = Math.max(1, this.maxRetries + 1);
    let lastStatus = 0;
    let lastEtag: string | null = null;

    for (let attempt = 0; attempt < attempts; attempt++) {
      const controller = new AbortController();
      const timer = this.timeoutMs > 0 ? setTimeout(() => controller.abort(), this.timeoutMs) : undefined;
      try {
        const res = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        lastStatus = res.status;
        lastEtag = res.headers.get("etag");
        if (RETRYABLE.has(res.status) && attempt < attempts - 1) {
          const wait = parseRetryAfter(res.headers.get("retry-after"), this.retryBaseMs * 2 ** attempt);
          await res.text().catch(() => "");
          await sleep(wait);
          continue;
        }
        if (method === "HEAD" || res.status === 204 || res.status === 205) {
          await res.text().catch(() => "");
          return { status: res.status, etag: lastEtag, body: undefined };
        }
        const text = await res.text();
        if (!res.ok) {
          throw new ApiError(res.status, text || res.statusText, url.toString());
        }
        const parsed = text.length > 0 ? (JSON.parse(text) as T) : undefined;
        return { status: res.status, etag: lastEtag, body: parsed };
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    }

    throw new ApiError(lastStatus, "retries exhausted", url.toString(), lastEtag);
  }

  async listByService(
    params: { filter?: string; top?: number; skip?: number } = {},
  ): Promise<SdkResponse<ApiVersionSetListResult>> {
    return this.request<ApiVersionSetListResult>("GET", this.resourcePath(), {
      query: { $filter: params.filter, $top: params.top, $skip: params.skip },
    });
  }

  async getEntityTag(versionSetId: string): Promise<SdkResponse<undefined>> {
    return this.request<undefined>("HEAD", this.resourcePath(versionSetId));
  }

  async get(versionSetId: string): Promise<SdkResponse<ApiVersionSetContract>> {
    return this.request<ApiVersionSetContract>("GET", this.resourcePath(versionSetId));
  }

  async createOrUpdate(
    versionSetId: string,
    body: ApiVersionSetContract,
    ifMatch?: string,
  ): Promise<SdkResponse<ApiVersionSetContract>> {
    return this.request<ApiVersionSetContract>("PUT", this.resourcePath(versionSetId), { body, ifMatch });
  }

  async update(
    versionSetId: string,
    body: ApiVersionSetUpdateParameters,
    ifMatch: string,
  ): Promise<SdkResponse<ApiVersionSetContract>> {
    return this.request<ApiVersionSetContract>("PATCH", this.resourcePath(versionSetId), { body, ifMatch });
  }

  async remove(versionSetId: string, ifMatch: string): Promise<SdkResponse<undefined>> {
    return this.request<undefined>("DELETE", this.resourcePath(versionSetId), { ifMatch });
  }
}

export class ApiError extends Error {
  readonly status: number;
  readonly url: string;
  readonly etag: string | null;

  constructor(status: number, message: string, url: string, etag: string | null = null) {
    super(`HTTP ${status}: ${message}`);
    this.name = "ApiError";
    this.status = status;
    this.url = url;
    this.etag = etag;
  }
}

export function createClient(options: ClientOptions): ApiVersionSetClient {
  return new ApiVersionSetClient(options);
}
