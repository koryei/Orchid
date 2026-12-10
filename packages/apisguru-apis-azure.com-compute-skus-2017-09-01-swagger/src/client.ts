/**
 * Zero-dependency TypeScript SDK for the Azure Compute Resource SKUs API
 * (`apisguru-apis-azure.com-compute-skus-2017-09-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus",
    operationId: "ResourceSkus_List",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number | boolean;

/** A name/value pair describing one SKU capability. */
export interface ResourceSkuCapabilities {
  readonly name?: string;
  readonly value?: string;
}

/** Scale type applicable to a SKU. */
export type ResourceSkuCapacityScaleType = "Automatic" | "Manual" | "None";

/** Scaling information for a SKU. */
export interface ResourceSkuCapacity {
  readonly default?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly scaleType?: ResourceSkuCapacityScaleType;
}

/** Metadata used for retrieving price information. */
export interface ResourceSkuCosts {
  readonly extendedUnit?: string;
  readonly meterID?: string;
  readonly quantity?: number;
}

/** Locations and availability zones where a SKU is available. */
export interface ResourceSkuLocationInfo {
  readonly location?: string;
  readonly zones?: readonly string[];
}

/** Locations and zones where a SKU is restricted. */
export interface ResourceSkuRestrictionInfo {
  readonly locations?: readonly string[];
  readonly zones?: readonly string[];
}

/** Reason a SKU is restricted. */
export type ResourceSkuRestrictionsReasonCode = "QuotaId" | "NotAvailableForSubscription";

/** Type of a SKU restriction. */
export type ResourceSkuRestrictionsType = "Location" | "Zone";

/** A restriction that prevents a SKU from being used. */
export interface ResourceSkuRestrictions {
  readonly reasonCode?: ResourceSkuRestrictionsReasonCode;
  readonly restrictionInfo?: ResourceSkuRestrictionInfo;
  readonly type?: ResourceSkuRestrictionsType;
  readonly values?: readonly string[];
}

/** Describes an available Compute SKU. */
export interface ResourceSku {
  readonly apiVersions?: readonly string[];
  readonly capabilities?: readonly ResourceSkuCapabilities[];
  readonly capacity?: ResourceSkuCapacity;
  readonly costs?: readonly ResourceSkuCosts[];
  readonly family?: string;
  readonly kind?: string;
  readonly locationInfo?: readonly ResourceSkuLocationInfo[];
  readonly locations?: readonly string[];
  readonly name?: string;
  readonly resourceType?: string;
  readonly restrictions?: readonly ResourceSkuRestrictions[];
  readonly size?: string;
  readonly tier?: string;
}

/** The List Resource Skus operation response. */
export interface ResourceSkusResult {
  readonly nextLink?: string;
  readonly value: readonly ResourceSku[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Bearer token sent in the `Authorization` header. */
  accessToken?: string | (() => string | Promise<string>);
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
  readonly apiVersion?: string;
}

/** Parameters for the SKU listing operation. */
export interface ListResourceSkusParams {
  /** Subscription credentials which uniquely identify the Azure subscription. */
  readonly subscriptionId?: string;
  /** Filter the results to only those SKUs available in the given location. */
  readonly filter?: string;
  /** Client API version override. */
  readonly apiVersion?: string;
}

/** Error thrown for non-2xx responses or malformed payloads. */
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
const DEFAULT_API_VERSION = "2017-09-01";
const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Compute Resource SKUs API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN, subscriptionId });
 * const skus = await client.listResourceSkus();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions & { subscriptionId?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus` — list available Compute SKUs. */
  async listResourceSkus(
    params: ListResourceSkusParams = {},
    options: RequestOptions = {}
  ): Promise<ResourceSkusResult> {
    const pathParams: Record<string, PathValue> = {};
    if (params.subscriptionId !== undefined) {
      pathParams.subscriptionId = params.subscriptionId;
    }
    return this.request<ResourceSkusResult>(
      "GET",
      SKUS_PATH,
      pathParams,
      { "$filter": params.filter, "api-version": params.apiVersion ?? options.apiVersion },
      undefined,
      options
    );
  }

  /** Follow the `nextLink` of a previous listing response. */
  async listResourceSkusNext(nextLink: string, options: RequestOptions = {}): Promise<ResourceSkusResult> {
    const url = new URL(nextLink);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    return this.request<ResourceSkusResult>("GET", url, {}, {}, undefined, options);
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private async request<T>(
    method: string,
    target: string | URL,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url =
      target instanceof URL
        ? target
        : this.buildUrl(target, pathParams, {
            ...query,
            "api-version": query["api-version"] ?? options.apiVersion ?? this.apiVersion,
          });
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const label = target instanceof URL ? url.pathname : target;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${label}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${label}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions & { subscriptionId?: string } = {}): OrchidClient {
  return new OrchidClient(options);
}
