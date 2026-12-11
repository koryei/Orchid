/**
 * Zero-dependency TypeScript SDK for the Azure API Management
 * (preview 2023-09-10) REST surface.
 *
 * Runtime primitives are pure Web Standards: fetch, URL, Headers and
 * AbortController. There are no third-party runtime dependencies.
 */

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2023-09-10-preview";

export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies",
    operationId: "AllPolicies_ListByService",
  },
];

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface ClientOptions {
  /** Azure AD bearer token forwarded as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** ARM management endpoint, defaults to https://management.azure.com */
  baseUrl?: string;
  /** Optional api-version override. */
  apiVersion?: string;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: FetchLike;
  /** Abort signal applied to every request. */
  signal?: AbortSignal;
  /** Maximum automatic retries for 429/502/503/504 responses. */
  maxRetries?: number;
  /** Base backoff in milliseconds (exponential, honors Retry-After). */
  retryDelayMs?: number;
}

export interface RequestOptions {
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId: string | undefined;
  readonly payload: unknown;

  constructor(status: number, message: string, payload: unknown, requestId?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.payload = payload;
    this.requestId = requestId;
    const code = (payload as { error?: { code?: unknown } } | null)?.error?.code;
    this.code = typeof code === "string" ? code : `HTTP_${status}`;
  }
}

export interface AllPoliciesListByServiceParams {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface PolicyStatusContract {
  policyContent?: string;
  policyName?: string;
  policyType?: string;
}

export interface AllPoliciesCollection {
  value?: PolicyStatusContract[];
  nextLink?: string;
  count?: number;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function retryDelay(attempt: number, base: number, response: Response | undefined): number {
  const header = response?.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(seconds * 1000, 30_000);
  }
  return Math.min(base * 2 ** attempt, 30_000);
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    if (value === undefined) return match;
    return encodeURIComponent(value);
  });
}

export class ApiManagementClient {
  private readonly accessToken: string | undefined;
  private readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly signal: AbortSignal | undefined;
  private readonly maxRetries: number;
  private readonly retryDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.accessToken = options.accessToken;
    this.baseUrl = (options.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = options.fetch ?? ((input, init) => fetch(input, init));
    this.signal = options.signal;
    this.maxRetries = options.maxRetries ?? 3;
    this.retryDelayMs = options.retryDelayMs ?? 200;
  }

  buildUrl(path: string, params: Record<string, string>, query?: RequestOptions["query"]): string {
    const url = new URL(`${this.baseUrl}${fillPath(path, params)}`);
    url.searchParams.set("api-version", this.apiVersion);
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined) continue;
      url.searchParams.set(key, String(value));
    }
    return url.toString();
  }

  async request<T>(method: string, path: string, params: Record<string, string>, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, params, options.query);
    const headers = new Headers({ accept: "application/json" });
    if (this.accessToken) headers.set("authorization", `Bearer ${this.accessToken}`);
    if (options.body !== undefined) headers.set("content-type", "application/json");
    for (const [key, value] of Object.entries(options.headers ?? {})) headers.set(key, value);

    const signal = options.signal ?? this.signal;
    const init: RequestInit = {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal,
    };

    let lastError: ApiError | undefined;
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      let response: Response;
      try {
        response = await this.fetchImpl(url, init);
      } catch (error) {
        if (attempt === this.maxRetries) throw error;
        await sleep(retryDelay(attempt, this.retryDelayMs, undefined));
        continue;
      }

      if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
        await sleep(retryDelay(attempt, this.retryDelayMs, response));
        continue;
      }

      const text = await response.text();
      let payload: unknown = undefined;
      if (text.length > 0) {
        try {
          payload = JSON.parse(text);
        } catch {
          payload = text;
        }
      }

      if (!response.ok) {
        const message = (payload as { error?: { message?: unknown } } | null)?.error?.message;
        lastError = new ApiError(
          response.status,
          typeof message === "string" ? message : `Request failed with status ${response.status}`,
          payload,
          response.headers.get("x-ms-request-id") ?? undefined,
        );
        if (RETRYABLE_STATUS.has(response.status)) continue;
        throw lastError;
      }

      return payload as T;
    }

    throw lastError ?? new ApiError(0, "Request failed after retries", undefined);
  }

  /** AllPolicies_ListByService: status of all policies of an API Management service. */
  async allPoliciesListByService(
    params: AllPoliciesListByServiceParams,
    options: RequestOptions = {},
  ): Promise<AllPoliciesCollection> {
    return this.request<AllPoliciesCollection>(
      "GET",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/allPolicies",
      {
        subscriptionId: params.subscriptionId,
        resourceGroupName: params.resourceGroupName,
        serviceName: params.serviceName,
      },
      options,
    );
  }

  /** Gateway operations endpoint (ARM provider registration), not part of the SDK spec surface. */
  async listOperations(params: { subscriptionId: string }, options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>(
      "GET",
      "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/operations",
      { subscriptionId: params.subscriptionId },
      options,
    );
  }
}

export function createClient(options: ClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
