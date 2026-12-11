/**
 * Zero-dependency TypeScript SDK for the Azure API Management Issue API
 * (2023-03-01-preview).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import { buildRequestUrl } from "./url";
import { normalizeBaseUrl } from "./fragment.tmp";
import { collectPages, type Page } from "./nextlink.patch";

export { appendQuery, buildRequestUrl, encodeSegment, resolvePath } from "./url";
export { ForeignNextLinkError, resolveNextLink } from "./pagination";
export { collectPages, iteratePages } from "./nextlink.patch";
export type { Page, PageFetcher } from "./nextlink.patch";
export { normalizeBaseUrl } from "./fragment.tmp";

/** Loose JSON object shape used for free-form Azure payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ApiManagementClient}. */
export interface ApiManagementClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ApiManagementError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiManagementError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2023-03-01-preview";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return Math.min(50 * 2 ** attempt, 1000);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Error payload returned by Azure Resource Manager on failure. */
export interface ErrorResponse extends JsonObject {
  error?: {
    code?: string;
    message?: string;
    target?: string;
  };
}

/** Mutable properties of an issue reported by API Management. */
export interface IssueContractProperties extends JsonObject {
  apiId?: string;
  createdDate?: string;
  description?: string;
  state?: string;
  title?: string;
  userId?: string;
}

/** An issue in an API Management service instance. */
export interface IssueContract extends JsonObject {
  id?: string;
  name?: string;
  type?: string;
  properties?: IssueContractProperties;
}

/** Paged collection of issues. */
export interface IssueCollection extends Page<IssueContract> {
  count?: number;
}

/** Path parameters shared by every issue operation. */
export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

/** Parameters of `Issue_ListByService`. */
export interface ListIssuesParams extends ServiceScope {
  filter?: string;
  top?: number;
  skip?: number;
}

/** Parameters of `Issue_Get`. */
export interface GetIssueParams extends ServiceScope {
  issueId: string;
}

const ISSUES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/issues";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: ISSUES_PATH, operationId: "Issue_ListByService" },
  { method: "GET", path: `${ISSUES_PATH}/{issueId}`, operationId: "Issue_Get" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/**
 * Client for the Azure API Management Issue API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a one-liner.
 */
export class ApiManagementClient {
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ApiManagementClientConfig = {}) {
    this.baseUrl = normalizeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL);
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves an endpoint path template against the configured base URL. */
  buildUrl(
    template: string,
    params: Record<string, string>,
    query?: Record<string, string | number | undefined>
  ): string {
    return buildRequestUrl(this.baseUrl, template, params, {
      "api-version": this.apiVersion,
      ...query,
    });
  }

  private async requestUrl<T>(method: string, url: string, options?: RequestOptions): Promise<T> {
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ApiManagementError(
          `HTTP ${response.status} for ${method} ${url}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApiManagementError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Runs one endpoint call.
   *
   * URL construction is synchronous and may throw (unsafe path parameter,
   * foreign origin), so it happens inside an async function: every failure is
   * surfaced as a rejected promise, matching the fetch-based transport.
   */
  private async request<T>(
    method: string,
    template: string,
    params: Record<string, string>,
    query?: Record<string, string | number | undefined>,
    options?: RequestOptions
  ): Promise<T> {
    return this.requestUrl<T>(method, this.buildUrl(template, params, query), options);
  }

  /** `Issue_ListByService` — lists issues in the specified service instance. */
  listIssues(params: ListIssuesParams, options?: RequestOptions): Promise<IssueCollection> {
    return this.request<IssueCollection>(
      "GET",
      SDK_ENDPOINTS[0].path,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip },
      options
    );
  }

  /** `Issue_Get` — gets API Management issue details. */
  getIssue(params: GetIssueParams, options?: RequestOptions): Promise<IssueContract> {
    return this.request<IssueContract>(
      "GET",
      SDK_ENDPOINTS[1].path,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
        issueId: params.issueId,
      },
      undefined,
      options
    );
  }

  /**
   * Follows `nextLink` until the collection is exhausted.
   *
   * `nextLink` values are only followed when they stay on the configured origin.
   */
  async listAllIssues(params: ListIssuesParams, options?: RequestOptions): Promise<IssueContract[]> {
    const firstPageUrl = this.buildUrl(
      SDK_ENDPOINTS[0].path,
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      { "$filter": params.filter, "$top": params.top, "$skip": params.skip }
    );
    return collectPages<IssueContract>(
      this.baseUrl,
      firstPageUrl,
      (url) => this.requestUrl<IssueCollection>("GET", url, options)
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ApiManagementClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
