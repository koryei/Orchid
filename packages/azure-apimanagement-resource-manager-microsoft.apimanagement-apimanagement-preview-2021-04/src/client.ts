/**
 * Zero-dependency TypeScript SDK for the Azure API Management outbound
 * network dependencies REST API (2021-04-01-preview).
 *
 * Only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) are used, so
 * the same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Current TCP connectivity information for a single endpoint. */
export interface EndpointDetail {
  readonly port?: number;
  readonly region?: string;
}

/** A domain name the Api Management service reaches a dependency at. */
export interface EndpointDependency {
  readonly domainName?: string;
  readonly endpointDetails?: EndpointDetail[];
}

/** Endpoints accessed for a common purpose by the Api Management service. */
export interface OutboundEnvironmentEndpoint {
  readonly category?: string;
  readonly endpoints?: EndpointDependency[];
}

/** Collection of outbound environment endpoints. */
export interface OutboundEnvironmentEndpointList {
  readonly value: OutboundEnvironmentEndpoint[];
  readonly nextLink?: string;
}

/** Azure resource-manager error body. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly subscriptionId?: string;
  readonly resourceGroupName?: string;
  readonly serviceName?: string;
  readonly accessToken?: string;
  readonly apiVersion?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly headers?: { readonly [key: string]: string };
}

/** Parameters identifying an API Management service resource. */
export interface ServiceParams {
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2021-04-01-preview";
const RETRYABLE_STATUS = new Set<number>([408, 429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;
const SEGMENT_PATTERN = /^[A-Za-z0-9._~-]+$/;

/** Path template of the outbound network dependencies operation. */
export const OUTBOUND_DEPENDENCIES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/outboundNetworkDependenciesEndpoints";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: OUTBOUND_DEPENDENCIES_PATH,
    operationId: "OutboundNetworkDependenciesEndpoints_ListByService",
  },
];

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(name: string, value: string): string {
  if (value.length === 0 || !SEGMENT_PATTERN.test(value) || value === "." || value === "..") {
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
  query?: { readonly [key: string]: string | undefined }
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
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined) url.searchParams.set(key, value);
  }
  return url;
}

export class ApiManagementOutboundNetworkClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly apiVersion: string;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly defaults: ServiceParams | undefined;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.apiVersion = config.apiVersion ?? DEFAULT_API_VERSION;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;
    if (config.subscriptionId && config.resourceGroupName && config.serviceName) {
      this.defaults = {
        subscriptionId: config.subscriptionId,
        resourceGroupName: config.resourceGroupName,
        serviceName: config.serviceName,
      };
    } else {
      this.defaults = undefined;
    }

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private resolveParams(params?: Partial<ServiceParams>): ServiceParams {
    const subscriptionId = params?.subscriptionId ?? this.defaults?.subscriptionId;
    const resourceGroupName = params?.resourceGroupName ?? this.defaults?.resourceGroupName;
    const serviceName = params?.serviceName ?? this.defaults?.serviceName;
    if (!subscriptionId || !resourceGroupName || !serviceName) {
      throw new Error("subscriptionId, resourceGroupName and serviceName are required");
    }
    return { subscriptionId, resourceGroupName, serviceName };
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, { "api-version": this.apiVersion });
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, signal: controller.signal });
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
          `Azure API Management request failed with status ${response.status}`,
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

  /**
   * Gets the network endpoints of all outbound dependencies of an API
   * Management service.
   */
  async outboundNetworkDependenciesEndpointsListByService(
    params?: Partial<ServiceParams>,
    options?: RequestOptions
  ): Promise<OutboundEnvironmentEndpointList> {
    const resolved = this.resolveParams(params);
    const payload = await this.send(
      "GET",
      OUTBOUND_DEPENDENCIES_PATH,
      {
        subscriptionId: resolved.subscriptionId,
        resourceGroupName: resolved.resourceGroupName,
        serviceName: resolved.serviceName,
      },
      options
    );
    return payload as OutboundEnvironmentEndpointList;
  }
}

export function createClient(config: ClientConfig = {}): ApiManagementOutboundNetworkClient {
  return new ApiManagementOutboundNetworkClient(config);
}
