/**
 * Zero-dependency TypeScript SDK for the Azure API Management network status
 * preview API (2023-05-01-preview). Pure Web Standards only: fetch, URL,
 * Headers and AbortController.
 */

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export const SDK_ENDPOINTS = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/networkstatus",
    operationId: "NetworkStatus_ListByService",
  },
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/locations/{locationName}/networkstatus",
    operationId: "NetworkStatus_ListByLocation",
  },
] as const satisfies readonly EndpointSpec[];

export type OperationId = (typeof SDK_ENDPOINTS)[number]["operationId"];

export interface ConnectivityStatusContract {
  name: string;
  status: "initializing" | "success" | "failure";
  error?: string;
  lastUpdated: string;
  lastStatusChange: string;
  resourceType: string;
  isOptional: boolean;
}

export interface NetworkStatusContract {
  dnsServers: string[];
  connectivityStatus: ConnectivityStatusContract[];
}

export interface NetworkStatusContractByLocation {
  location?: string;
  networkStatus?: NetworkStatusContract;
}

export interface SdkConfig {
  /** Management endpoint, e.g. `https://management.azure.com`. */
  baseUrl: string;
  /** Azure API version query value. */
  apiVersion?: string;
  /** Static headers (for example a bearer token) sent with each request. */
  headers?: Record<string, string>;
  /** Resolved lazily on each call, so rotating tokens are picked up. */
  getAuthHeader?: () => string | Promise<string>;
  fetch?: typeof globalThis.fetch;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ServiceScope {
  subscriptionId: string;
  resourceGroupName: string;
  serviceName: string;
}

export interface LocationScope extends ServiceScope {
  locationName: string;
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

const DEFAULT_API_VERSION = "2023-05-01-preview";
const RETRYABLE: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

function assertSafeSegment(name: string, value: string): string {
  if (value.length === 0 || value === "." || value === "..") {
    throw new Error(`Invalid path parameter: ${name}`);
  }
  if (/[/\\]/.test(value) || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${name}`);
  }
  return encodeURIComponent(value);
}

function expand(template: string, params: Record<string, string>): string {
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return assertSafeSegment(key, value);
  });
}

function resolveUrl(baseUrl: string, path: string): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${path}`);
  if (url.origin !== base.origin) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url;
}

function assertHeader(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

export class ApiManagementClient {
  private readonly cfg: SdkConfig;

  constructor(cfg: SdkConfig) {
    this.cfg = cfg;
  }

  private async send<T>(pathTemplate: string, params: Record<string, string>, query: Record<string, string>): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = resolveUrl(this.cfg.baseUrl, expand(pathTemplate, params));
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }

    let lastError: unknown = undefined;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, assertHeader(value));
      }
      if (this.cfg.getAuthHeader) {
        const auth = await this.cfg.getAuthHeader();
        if (auth) {
          headers.set("Authorization", assertHeader(auth));
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetchFn(url.toString(), { method: "GET", headers, signal: controller.signal });
        const text = await res.text();
        let body: unknown = undefined;
        if (text.length > 0) {
          try {
            body = JSON.parse(text);
          } catch {
            body = text;
          }
        }
        if (res.ok) {
          return body as T;
        }
        const retryable = RETRYABLE.has(res.status);
        if (!retryable || attempt === maxRetries) {
          throw new ApiError(`HTTP ${res.status}`, res.status, body);
        }
        const retryAfter = Number(res.headers.get("Retry-After") ?? "0");
        const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError) {
          throw error;
        }
        if (attempt === maxRetries) {
          throw error;
        }
        await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError instanceof Error ? lastError : new Error("Request failed");
  }

  /** Gets the connectivity status of every region a service is deployed in. */
  listByService(scope: ServiceScope): Promise<NetworkStatusContractByLocation[]> {
    return this.send<NetworkStatusContractByLocation[]>(
      SDK_ENDPOINTS[0].path,
      { ...scope },
      { "api-version": this.cfg.apiVersion ?? DEFAULT_API_VERSION }
    );
  }

  /** Gets the connectivity status of the service in one specific location. */
  listByLocation(scope: LocationScope): Promise<NetworkStatusContract> {
    return this.send<NetworkStatusContract>(
      SDK_ENDPOINTS[1].path,
      { ...scope },
      { "api-version": this.cfg.apiVersion ?? DEFAULT_API_VERSION }
    );
  }
}

export function createClient(cfg: SdkConfig): ApiManagementClient {
  return new ApiManagementClient(cfg);
}
