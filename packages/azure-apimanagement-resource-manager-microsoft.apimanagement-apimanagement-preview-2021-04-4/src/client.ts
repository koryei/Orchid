export interface ClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  subscriptionId: string;
  token?: string;
  getToken?: () => Promise<string> | string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  retryDelayMs?: number;
  timeoutMs?: number;
}

export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export interface RequestOptions {
  signal?: AbortSignal;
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
export const DEFAULT_API_VERSION = "2021-04-01-preview";

export const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus";

export const SDK_ENDPOINTS: readonly EndpointSpec[] = Object.freeze([
  { method: "GET", path: SKUS_PATH, operationId: "ApiManagementSkus_List" },
]);

export interface SkuCapabilities {
  name?: string;
  value?: string;
}

export interface SkuCost {
  meterID?: string;
  quantity?: number;
  extendedUnit?: string;
}

export interface SkuCapacity {
  minimum?: number;
  maximum?: number;
  default?: number;
  scaleType?: string;
}

export interface SkuZoneDetails {
  name?: string[];
  capabilities?: SkuCapabilities[];
}

export interface SkuLocationInfo {
  location?: string;
  zones?: string[];
  zoneDetails?: SkuZoneDetails[];
}

export interface SkuRestrictionInfo {
  locations?: string[];
  zones?: string[];
}

export interface SkuRestrictions {
  type?: string;
  values?: string[];
  restrictionInfo?: SkuRestrictionInfo;
  reasonCode?: string;
}

export interface ApiManagementSku {
  resourceType?: string;
  name?: string;
  tier?: string;
  size?: string;
  family?: string;
  kind?: string;
  capacity?: SkuCapacity;
  locations?: string[];
  locationInfo?: SkuLocationInfo[];
  apiVersions?: string[];
  costs?: SkuCost[];
  capabilities?: SkuCapabilities[];
  restrictions?: SkuRestrictions[];
}

export interface ApiManagementSkusResult {
  value: ApiManagementSku[];
  nextLink?: string;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathSegment(value: string): string {
  if (value.length === 0 || value === "." || value === ".." || /[/\\]/.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseJsonOrText(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

export class ApiManagementClient {
  private readonly config: ClientConfig;

  constructor(config: ClientConfig) {
    if (!config.subscriptionId) {
      throw new Error("subscriptionId is required");
    }
    this.config = config;
  }

  private buildUrl(extra?: Record<string, string | undefined>): URL {
    const base = new URL(this.config.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const sub = sanitizePathSegment(this.config.subscriptionId);
    const path = SKUS_PATH.replace("{subscriptionId}", sub);
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${path}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    url.searchParams.set("api-version", this.config.apiVersion ?? DEFAULT_API_VERSION);
    if (extra) {
      for (const [key, value] of Object.entries(extra)) {
        if (value !== undefined) {
          url.searchParams.set(key, value);
        }
      }
    }
    return url;
  }

  private async authHeader(): Promise<string | undefined> {
    if (this.config.getToken) {
      const token = await this.config.getToken();
      return token ? `Bearer ${sanitizeHeaderValue(token)}` : undefined;
    }
    return this.config.token ? `Bearer ${sanitizeHeaderValue(this.config.token)}` : undefined;
  }

  async request<T>(url: URL, options?: RequestOptions): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const retryDelayMs = this.config.retryDelayMs ?? 10;
    const timeoutMs = this.config.timeoutMs ?? 15_000;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      if (this.config.headers) {
        for (const [key, value] of Object.entries(this.config.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
      }
      const auth = await this.authHeader();
      if (auth) {
        headers.set("Authorization", auth);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options?.signal?.addEventListener("abort", onAbort);
      try {
        const res = await fetchFn(url.toString(), { method: "GET", headers, signal: controller.signal });
        const text = await res.text();
        if (res.ok) {
          return parseJsonOrText(text) as T;
        }
        const retryable = res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504;
        if (retryable && attempt < maxRetries) {
          const retryAfter = Number(res.headers.get("Retry-After") ?? "0");
          await sleep(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : retryDelayMs * (attempt + 1));
          continue;
        }
        throw new ApiError(`HTTP ${res.status}`, res.status, parseJsonOrText(text));
      } catch (err) {
        if (err instanceof ApiError) {
          throw err;
        }
        if (attempt >= maxRetries) {
          throw err;
        }
        await sleep(retryDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options?.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw new ApiError("Request failed after retries", 0, undefined);
  }

  async listSkus(options?: RequestOptions & { skipToken?: string }): Promise<ApiManagementSkusResult> {
    const url = this.buildUrl({ $skipToken: options?.skipToken });
    return this.request<ApiManagementSkusResult>(url, options);
  }

  async listSkusNext(nextLink: string, options?: RequestOptions): Promise<ApiManagementSkusResult> {
    const base = new URL(this.config.baseUrl ?? DEFAULT_BASE_URL);
    const target = new URL(nextLink, base.origin);
    if (target.origin !== base.origin) {
      throw new Error("Refusing to follow a nextLink to a foreign origin");
    }
    return this.request<ApiManagementSkusResult>(target, options);
  }
}

export function createClient(config: ClientConfig): ApiManagementClient {
  return new ApiManagementClient(config);
}
