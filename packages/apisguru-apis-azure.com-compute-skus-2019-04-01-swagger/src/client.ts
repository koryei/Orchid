/**
 * Zero-dependency TypeScript SDK for the Azure Compute Resource SKUs API
 * (`apisguru-apis-azure.com-compute-skus-2019-04-01-swagger`).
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

/** A name/value pair describing a capability of a SKU. */
export interface ResourceSkuCapabilities {
  readonly name?: string;
  readonly value?: string;
}

/** The scale type applicable to a SKU. */
export type ResourceSkuCapacityScaleType = "Automatic" | "Manual" | "None";

/** Scaling information of a SKU. */
export interface ResourceSkuCapacity {
  readonly default?: number;
  readonly maximum?: number;
  readonly minimum?: number;
  readonly scaleType?: ResourceSkuCapacityScaleType;
}

/** Metadata used to retrieve price info for a SKU. */
export interface ResourceSkuCosts {
  readonly extendedUnit?: string;
  readonly meterID?: string;
  readonly quantity?: number;
}

/** Zonal capabilities of a SKU. */
export interface ResourceSkuZoneDetails {
  readonly capabilities?: readonly ResourceSkuCapabilities[];
  readonly name?: readonly string[];
}

/** Locations and availability zones where a SKU is available. */
export interface ResourceSkuLocationInfo {
  readonly location?: string;
  readonly zoneDetails?: readonly ResourceSkuZoneDetails[];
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

/** A restriction preventing use of a SKU. */
export interface ResourceSkuRestrictions {
  readonly reasonCode?: ResourceSkuRestrictionsReasonCode;
  readonly restrictionInfo?: ResourceSkuRestrictionInfo;
  readonly type?: ResourceSkuRestrictionsType;
  readonly values?: readonly string[];
}

/** An available Compute SKU. */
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

/** Response of the List Resource SKUs operation. */
export interface ResourceSkusResult {
  readonly nextLink?: string;
  readonly value: readonly ResourceSku[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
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
  signal?: AbortSignal;
}

/** Options accepted by `ResourceSkus_List`. */
export interface ResourceSkusListParams {
  /** The subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
  /** The filter to apply on the operation, e.g. `location eq 'westus'`. */
  filter?: string;
  /** Client API version query parameter. */
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2019-04-01";
const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Compute Resource SKUs API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const skus = await client.resourceSkusList({ subscriptionId: "sub" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /subscriptions/{subscriptionId}/providers/Microsoft.Compute/skus`
   * — gets the list of Microsoft.Compute SKUs available for the subscription.
   */
  async resourceSkusList(
    params: ResourceSkusListParams,
    options: RequestOptions = {}
  ): Promise<ResourceSkusResult> {
    const path = SKUS_PATH.replace(
      "{subscriptionId}",
      encodeSegment(params.subscriptionId, "subscriptionId")
    );
    return this.request<ResourceSkusResult>(
      "GET",
      path,
      { "api-version": params.apiVersion ?? this.apiVersion, $filter: params.filter },
      undefined,
      options
    );
  }

  /** Follow `nextLink` returned by `resourceSkusList` until the last page. */
  async resourceSkusListAll(
    params: ResourceSkusListParams,
    options: RequestOptions = {}
  ): Promise<readonly ResourceSku[]> {
    const apiVersion = params.apiVersion ?? this.apiVersion;
    const first = await this.resourceSkusList({ ...params, apiVersion }, options);
    const collected: ResourceSku[] = [...first.value];
    let next = first.nextLink;
    let guard = 0;
    while (next !== undefined && next.length > 0 && guard < 1_000) {
      guard += 1;
      const target = new URL(this.relativePath(next), this.baseUrl);
      if (!target.searchParams.has("api-version")) {
        target.searchParams.set("api-version", apiVersion);
      }
      const page = await this.request<ResourceSkusResult>(
        "GET",
        `${target.pathname}${target.search}`,
        {},
        undefined,
        options
      );
      collected.push(...page.value);
      next = page.nextLink;
    }
    return collected;
  }

  private relativePath(nextLink: string): string {
    const url = new URL(nextLink, this.baseUrl);
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("nextLink origin mismatch (SSRF blocked)");
    }
    return `${url.pathname}${url.search}`;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const [pathname = path, existingSearch] = path.split("?");
    const url = this.buildUrl(pathname, query);
    if (existingSearch !== undefined) {
      for (const [key, value] of new URLSearchParams(existingSearch)) {
        if (!url.searchParams.has(key)) {
          url.searchParams.set(key, value);
        }
      }
    }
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathname}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${pathname}`);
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
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
