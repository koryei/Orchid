/**
 * Zero-dependency TypeScript SDK for the Azure API Management TagResource API.
 *
 * Pure Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) so the same
 * code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly apiVersion?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Resource kind reported by Azure for a resource associated with a tag. */
export interface TagResourceContract {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly api?: AssociatedResource;
  readonly operation?: AssociatedResource;
  readonly product?: AssociatedResource;
  readonly tag?: AssociatedResource;
}

export interface AssociatedResource {
  readonly id?: string;
  readonly name?: string;
  readonly description?: string;
  readonly serviceUrl?: string;
  readonly method?: string;
  readonly urlTemplate?: string;
  readonly path?: string;
  readonly apiRevision?: string;
  readonly isCurrent?: boolean;
  readonly state?: string;
  readonly displayName?: string;
  readonly terms?: string;
  readonly subscriptionRequired?: boolean;
  readonly approvalRequired?: boolean;
}

export interface TagResourceCollection {
  readonly value: TagResourceContract[];
  readonly count?: number;
  readonly nextLink?: string;
}

export interface ErrorResponse {
  readonly error?: {
    readonly code?: string;
    readonly message?: string;
    readonly details?: Array<{ readonly code?: string; readonly message?: string }>;
  };
}

export interface TagResourceListQuery {
  readonly $filter?: string;
  readonly $top?: number;
  readonly $skip?: number;
  readonly apiVersion?: string;
}

export interface TagResourcePathParams {
  readonly subscriptionId: string;
  readonly resourceGroupName: string;
  readonly serviceName: string;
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

export const DEFAULT_BASE_URL = "https://management.azure.com";
export const DEFAULT_API_VERSION = "2023-05-01-preview";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter ${name}: ${value}`);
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
    return encodePathSegment(key, value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

const TAG_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/tagResources";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TAG_RESOURCES_PATH, operationId: "TagResource_ListByService" },
];

export class ApiManagementClient {
  readonly baseUrl: string;
  readonly subscriptionId: string | undefined;
  readonly apiVersion: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = config.subscriptionId;
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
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
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `ApiManagement request failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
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
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  private resolveSubscription(subscriptionId?: string): string {
    const resolved = subscriptionId ?? this.subscriptionId;
    if (!resolved) throw new Error("subscriptionId is required");
    return resolved;
  }

  listTagResources(
    resourceGroupName: string,
    serviceName: string,
    query?: TagResourceListQuery,
    subscriptionId?: string
  ): Promise<TagResourceCollection> {
    return this.request<TagResourceCollection>("GET", TAG_RESOURCES_PATH, {
      subscriptionId: this.resolveSubscription(subscriptionId),
      resourceGroupName,
      serviceName,
    }, {
      query: {
        "$filter": query?.$filter,
        "$top": query?.$top,
        "$skip": query?.$skip,
        "api-version": query?.apiVersion ?? this.apiVersion,
      },
    });
  }

  /** Alias matching the OpenAPI operationId exactly. */
  TagResource_ListByService(
    resourceGroupName: string,
    serviceName: string,
    query?: TagResourceListQuery,
    subscriptionId?: string
  ): Promise<TagResourceCollection> {
    return this.listTagResources(resourceGroupName, serviceName, query, subscriptionId);
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementClient {
  return new ApiManagementClient(config);
}
