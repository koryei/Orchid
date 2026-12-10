/**
 * Zero-dependency TypeScript SDK for the Azure API Management 2020-06-01-preview
 * apisByTags surface. Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export interface EndpointDescriptor {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;

export type QueryParams = Readonly<Record<string, QueryValue>>;

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2020-06-01-preview";

export const APIS_BY_TAGS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/apisByTags";

export const SDK_ENDPOINTS: readonly EndpointDescriptor[] = [
  { method: "GET", path: APIS_BY_TAGS_PATH, operationId: "Api_ListByTags" },
];

export interface ApiContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly properties?: {
    readonly displayName?: string;
    readonly apiRevision?: string;
    readonly description?: string;
    readonly serviceUrl?: string;
    readonly path?: string;
    readonly isCurrent?: boolean;
    readonly isOnline?: boolean;
    readonly subscriptionRequired?: boolean;
    readonly subscriptionKeyParameterNames?: {
      readonly header?: string;
      readonly query?: string;
    };
  };
}

export interface TagResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly tagValue?: string;
  readonly properties?: {
    readonly api?: ApiContract;
    readonly operation?: ApiContract;
    readonly product?: ApiContract;
  };
}

export interface TagResourceCollection {
  readonly value?: readonly TagResource[];
  readonly count?: number;
  readonly nextLink?: string;
}

export interface ApiListByTagsParams {
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  readonly filter?: string;
  readonly top?: number;
  readonly skip?: number;
  readonly includeNotTaggedApis?: boolean;
  readonly apiVersion?: string;
  readonly signal?: AbortSignal;
}

export interface RetryPolicy {
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly maxDelayMs: number;
  readonly retryStatusCodes: readonly number[];
}

export const DEFAULT_RETRY_POLICY: RetryPolicy = {
  maxRetries: 2,
  baseDelayMs: 50,
  maxDelayMs: 2000,
  retryStatusCodes: [429, 502, 503, 504],
};

export interface ApiManagementClientOptions {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  readonly apiVersion?: string;
  readonly accessToken?: string;
  readonly apiKey?: string;
  readonly apiKeyHeader?: string;
  readonly headers?: Readonly<Record<string, string>>;
  readonly fetch?: FetchLike;
  readonly timeoutMs?: number;
  readonly retry?: Partial<RetryPolicy>;
  readonly sleep?: (ms: number) => Promise<void>;
}

export interface RequestOptions {
  readonly method: HttpMethod;
  readonly path: string;
  readonly pathParams?: Readonly<Record<string, string | undefined>>;
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: string,
    readonly url: string
  ) {
    super(`Request to ${url} failed with status ${status}`);
    this.name = "ApiError";
  }
}

export class NetworkError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "NetworkError";
  }
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJson<T>(text: string): T {
  const parsed: unknown = text.length > 0 ? JSON.parse(text) : null;
  return parsed as T;
}

function retryDelay(response: Response, attempt: number, policy: RetryPolicy): number {
  const header = response.headers.get("retry-after");
  if (header !== null) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) {
      return Math.min(seconds * 1000, policy.maxDelayMs);
    }
    const epoch = Date.parse(header);
    if (!Number.isNaN(epoch)) {
      return Math.min(Math.max(epoch - Date.now(), 0), policy.maxDelayMs);
    }
  }
  return Math.min(policy.baseDelayMs * 2 ** attempt, policy.maxDelayMs);
}

function linkSignal(signal: AbortSignal | undefined, controller: AbortController): () => void {
  if (!signal) {
    return () => undefined;
  }
  if (signal.aborted) {
    controller.abort();
    return () => undefined;
  }
  const onAbort = (): void => {
    controller.abort();
  };
  signal.addEventListener("abort", onAbort, { once: true });
  return () => {
    signal.removeEventListener("abort", onAbort);
  };
}

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
  readonly apiVersion: string;
  readonly accessToken: string;
  readonly apiKey: string;
  readonly apiKeyHeader: string;
  readonly extraHeaders: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly retry: RetryPolicy;
  private readonly fetchImpl: FetchLike;
  private readonly sleepImpl: (ms: number) => Promise<void>;

  constructor(options: ApiManagementClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.resourceGroupName = options.resourceGroupName ?? "";
    this.serviceName = options.serviceName ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken ?? "";
    this.apiKey = options.apiKey ?? "";
    this.apiKeyHeader = options.apiKeyHeader ?? "ocp-apim-subscription-key";
    this.extraHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.retry = { ...DEFAULT_RETRY_POLICY, ...options.retry };
    this.fetchImpl = options.fetch ?? ((url, init) => fetch(url, init));
    this.sleepImpl = options.sleep ?? defaultSleep;
  }

  buildUrl(options: RequestOptions): string {
    const pathParams = options.pathParams ?? {};
    const path = options.path.replace(/\{([^{}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
    const url = new URL(path, this.baseUrl);
    for (const [key, value] of Object.entries(options.query ?? {})) {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  private buildHeaders(extra?: Readonly<Record<string, string>>): Headers {
    const headers = new Headers({ accept: "application/json" });
    if (this.apiKey.length > 0) {
      headers.set(this.apiKeyHeader, this.apiKey);
    }
    if (this.accessToken.length > 0) {
      headers.set("authorization", `Bearer ${this.accessToken}`);
    }
    for (const [key, value] of Object.entries(this.extraHeaders)) {
      headers.set(key, value);
    }
    for (const [key, value] of Object.entries(extra ?? {})) {
      headers.set(key, value);
    }
    return headers;
  }

  async request<T = unknown>(options: RequestOptions): Promise<T> {
    const url = this.buildUrl(options);
    const headers = this.buildHeaders(options.headers);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    if (payload !== undefined) {
      headers.set("content-type", "application/json");
    }

    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, this.timeoutMs);
      const unlink = linkSignal(options.signal, controller);
      try {
        const response = await this.fetchImpl(url, {
          method: options.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        if (this.retry.retryStatusCodes.includes(response.status) && attempt < this.retry.maxRetries) {
          const delay = retryDelay(response, attempt, this.retry);
          attempt += 1;
          await response.text().catch(() => "");
          await this.sleepImpl(delay);
          continue;
        }
        const text = await response.text();
        if (!response.ok) {
          throw new ApiError(response.status, text, url);
        }
        return parseJson<T>(text);
      } catch (error) {
        if (error instanceof ApiError || attempt >= this.retry.maxRetries) {
          if (error instanceof Error) {
            throw error;
          }
          throw new NetworkError(`Request to ${url} failed`);
        }
        attempt += 1;
        await this.sleepImpl(Math.min(this.retry.baseDelayMs * 2 ** (attempt - 1), this.retry.maxDelayMs));
      } finally {
        clearTimeout(timer);
        unlink();
      }
    }
  }

  async apiListByTags(params: ApiListByTagsParams = {}): Promise<TagResourceCollection> {
    return this.request<TagResourceCollection>({
      method: "GET",
      path: APIS_BY_TAGS_PATH,
      pathParams: {
        subscriptionId: params.subscriptionId ?? this.subscriptionId,
        resourceGroupName: params.resourceGroupName ?? this.resourceGroupName,
        serviceName: params.serviceName ?? this.serviceName,
      },
      query: {
        $filter: params.filter,
        $top: params.top,
        $skip: params.skip,
        includeNotTaggedApis: params.includeNotTaggedApis,
        "api-version": params.apiVersion ?? this.apiVersion,
      },
      signal: params.signal,
    });
  }
}

export function createClient(options: ApiManagementClientOptions = {}): ApiManagementClient {
  return new ApiManagementClient(options);
}
