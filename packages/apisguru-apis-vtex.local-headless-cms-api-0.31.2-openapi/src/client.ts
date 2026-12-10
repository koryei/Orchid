/**
 * Zero-dependency TypeScript SDK for the VTEX Headless CMS API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface ConfigurationSchemaSet {
  configurations?: ReadonlyArray<Record<string, unknown>>;
  name?: string;
}

export interface ContentType {
  configurationSchemaSets?: ReadonlyArray<ConfigurationSchemaSet>;
  id?: string;
  name?: string;
}

export interface ContentTypesResponse {
  contentTypes?: ReadonlyArray<ContentType>;
}

export interface PageSection {
  data?: Record<string, unknown>;
  id?: string;
  name?: string;
}

export interface CmsPageSummary {
  id?: string;
  name?: string;
  parameters?: Record<string, unknown>;
  sections?: ReadonlyArray<PageSection>;
  status?: string;
  type?: string;
  versionId?: string;
  versionStatus?: string;
}

export interface PagesResponse {
  data?: ReadonlyArray<CmsPageSummary>;
  hasNextPage?: boolean;
  totalItems?: number;
}

export interface CmsPage {
  id?: string;
  name?: string;
  sections?: ReadonlyArray<PageSection>;
  status?: string;
  type?: string;
  versionId?: string;
  versionStatus?: string;
}

export interface GetPagesParams {
  builderId: string;
  contentType: string;
  versionId?: string;
  releaseId?: string;
  filters?: Record<string, string>;
}

export interface GetPageParams {
  builderId: string;
  contentType: string;
  documentId: string;
  versionId?: string;
  releaseId?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/_v/cms/api/{builderId}/", operationId: "GetAllContentTypes" },
  {
    method: "GET",
    path: "/_v/cms/api/{builderId}/{content-type}",
    operationId: "GetPagesbyContentType",
  },
  {
    method: "GET",
    path: "/_v/cms/api/{builderId}/{content-type}/{document-id}/",
    operationId: "GetCMSpage",
  },
];

const DEFAULT_BASE_URL = "https://vtex.local";

function encodeSegment(value: string): string {
  if (!value || value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Invalid path segment: ${value}`);
  }
  return encodeURIComponent(value);
}

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Readonly<Record<string, string | undefined>>
): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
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

export class HeadlessCmsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Readonly<Record<string, string | undefined>>
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
          return parsed as T;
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

  /** Get all Content Types (GET /_v/cms/api/{builderId}/). */
  async getAllContentTypes(builderId: string): Promise<ContentTypesResponse> {
    const path = `/_v/cms/api/${encodeSegment(builderId)}/`;
    return this.request<ContentTypesResponse>("GET", path, {});
  }

  /** Get all CMS pages of a Content Type (GET /_v/cms/api/{builderId}/{content-type}). */
  async getPagesByContentType(params: GetPagesParams): Promise<PagesResponse> {
    const path = `/_v/cms/api/${encodeSegment(params.builderId)}/${encodeSegment(params.contentType)}`;
    const query: Record<string, string | undefined> = {
      versionId: params.versionId,
      releaseId: params.releaseId,
    };
    for (const [field, value] of Object.entries(params.filters ?? {})) {
      query[`filters[${field}]`] = value;
    }
    return this.request<PagesResponse>("GET", path, query);
  }

  /** Get a single CMS page (GET /_v/cms/api/{builderId}/{content-type}/{document-id}/). */
  async getCmsPage(params: GetPageParams): Promise<CmsPage> {
    const path = `/_v/cms/api/${encodeSegment(params.builderId)}/${encodeSegment(params.contentType)}/${encodeSegment(params.documentId)}/`;
    return this.request<CmsPage>("GET", path, {
      versionId: params.versionId,
      releaseId: params.releaseId,
    });
  }
}

export function createClient(options: ClientOptions = {}): HeadlessCmsClient {
  return new HeadlessCmsClient(options);
}
