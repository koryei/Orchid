/**
 * Zero-dependency TypeScript SDK for the Azure API Management SKUs provider
 * (`azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-5`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SKUS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.ApiManagement/skus";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: SKUS_PATH, operationId: "ApiManagementSkus_List" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters accepted by the templated routes. */
export type PathValue = string | number | boolean;

/** Describes scaling information of a SKU. */
export interface ApiManagementSkuCapacity {
  /** The minimum capacity. */
  readonly minimum?: number;
  /** The maximum capacity that can be set. */
  readonly maximum?: number;
  /** The default capacity. */
  readonly default?: number;
  /** The scale type applicable to the SKU. */
  readonly scaleType?: "Automatic" | "Manual" | "None";
}

/** Describes metadata for retrieving price info. */
export interface ApiManagementSkuCosts {
  /** Used for querying price from commerce. */
  readonly meterID?: string;
  /** The multiplier is needed to extend the base metered cost. */
  readonly quantity?: number;
  /** An invariant to show the extended unit. */
  readonly extendedUnit?: string;
}

/** Describes the SKU capabilities object. */
export interface ApiManagementSkuCapabilities {
  /** An invariant to describe the feature. */
  readonly name?: string;
  /** An invariant if the feature is measured by quantity. */
  readonly value?: string;
}

/** Describes the zonal capabilities of a SKU. */
export interface ApiManagementSkuZoneDetails {
  /** The set of zones that the SKU is available in with the specified capabilities. */
  readonly name?: readonly string[];
  /** A list of capabilities that are available for the SKU in the specified list of zones. */
  readonly capabilities?: readonly ApiManagementSkuCapabilities[];
}

/** Locations and availability zones where a SKU is restricted. */
export interface ApiManagementSkuRestrictionInfo {
  /** Locations where the SKU is restricted. */
  readonly locations?: readonly string[];
  /** List of availability zones where the SKU is restricted. */
  readonly zones?: readonly string[];
}

/** Describes scaling information of a SKU restriction. */
export interface ApiManagementSkuRestrictions {
  /** The type of restrictions. */
  readonly type?: "Location" | "Zone";
  /** The value of restrictions. */
  readonly values?: readonly string[];
  /** Information about the restriction where the SKU cannot be used. */
  readonly restrictionInfo?: ApiManagementSkuRestrictionInfo;
  /** The reason for restriction. */
  readonly reasonCode?: "QuotaId" | "NotAvailableForSubscription";
}

/** Describes a location and its availability zones for a SKU. */
export interface ApiManagementSkuLocationInfo {
  /** Location of the SKU. */
  readonly location?: string;
  /** List of availability zones where the SKU is supported. */
  readonly zones?: readonly string[];
  /** Details of capabilities available to a SKU in specific zones. */
  readonly zoneDetails?: readonly ApiManagementSkuZoneDetails[];
}

/** Describes an available ApiManagement SKU. */
export interface ApiManagementSku {
  /** The type of resource the SKU applies to. */
  readonly resourceType?: string;
  /** The name of SKU. */
  readonly name?: string;
  /** Specifies the tier of virtual machines in a scale set. */
  readonly tier?: string;
  /** The Size of the SKU. */
  readonly size?: string;
  /** The Family of this particular SKU. */
  readonly family?: string;
  /** The Kind of resources that are supported in this SKU. */
  readonly kind?: string;
  /** The scaling information of the SKU. */
  readonly capacity?: ApiManagementSkuCapacity;
  /** The set of locations that the SKU is available. */
  readonly locations?: readonly string[];
  /** A list of locations and availability zones in those locations where the SKU is available. */
  readonly locationInfo?: readonly ApiManagementSkuLocationInfo[];
  /** The api versions that support this SKU. */
  readonly apiVersions?: readonly string[];
  /** Metadata for retrieving price info. */
  readonly costs?: readonly ApiManagementSkuCosts[];
  /** A name value pair to describe the capability. */
  readonly capabilities?: readonly ApiManagementSkuCapabilities[];
  /** The restrictions because of which SKU cannot be used. */
  readonly restrictions?: readonly ApiManagementSkuRestrictions[];
}

/** The List Resource Skus operation response. */
export interface ApiManagementSkusResult {
  /** The list of skus available for the subscription. */
  readonly value: readonly ApiManagementSku[];
  /** The URI to fetch the next page of Resource Skus. */
  readonly nextLink?: string;
}

/** Error field contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponseBody {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Error response describing why an operation failed. */
export interface ErrorResponse {
  readonly error?: ErrorResponseBody;
}

/** Parameters for {@link OrchidClient.apiManagementSkusList}. */
export interface SkusListParams {
  /** Subscription credentials which uniquely identify the Microsoft Azure subscription. */
  subscriptionId: string;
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
const DEFAULT_API_VERSION = "2023-03-01-preview";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

interface RequestSpec {
  readonly method: string;
  readonly pathTemplate: string;
  readonly pathParams: Record<string, PathValue>;
  readonly query: Record<string, QueryValue>;
  readonly options: RequestOptions;
  /** Absolute pagination URL from a `nextLink`, validated against the base origin. */
  readonly absoluteUrl?: string;
}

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
 * Typed client for the Azure API Management SKUs provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.AZURE_TOKEN });
 * const skus = await client.apiManagementSkusList({ subscriptionId });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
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
      const value = pathParams[key];
      if (value === undefined) {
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

  /**
   * `GET .../Microsoft.ApiManagement/skus` — gets the list of
   * Microsoft.ApiManagement SKUs available for the subscription.
   */
  async apiManagementSkusList(
    params: SkusListParams,
    options: RequestOptions = {}
  ): Promise<ApiManagementSkusResult> {
    return this.request<ApiManagementSkusResult>({
      method: "GET",
      pathTemplate: SKUS_PATH,
      pathParams: { subscriptionId: params.subscriptionId },
      query: {},
      options,
    });
  }

  /**
   * Follows `nextLink` until the whole SKU catalogue for the subscription has
   * been collected.
   */
  async apiManagementSkusListAll(
    params: SkusListParams,
    options: RequestOptions = {}
  ): Promise<readonly ApiManagementSku[]> {
    const collected: ApiManagementSku[] = [];
    let page = await this.apiManagementSkusList(params, options);
    collected.push(...page.value);
    while (page.nextLink) {
      const next = page.nextLink;
      page = await this.request<ApiManagementSkusResult>({
        method: "GET",
        pathTemplate: SKUS_PATH,
        pathParams: { subscriptionId: params.subscriptionId },
        query: {},
        options,
        absoluteUrl: next,
      });
      collected.push(...page.value);
    }
    return collected;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken === "function") {
      return await this.accessToken();
    }
    return this.accessToken;
  }

  private requestUrl(spec: RequestSpec): URL {
    if (spec.absoluteUrl !== undefined) {
      const absolute = new URL(spec.absoluteUrl, this.baseUrl);
      const base = new URL(this.baseUrl);
      if (absolute.origin !== base.origin) {
        throw new Error("URL origin mismatch (SSRF blocked)");
      }
      return absolute;
    }
    return this.buildUrl(spec.pathTemplate, spec.pathParams, {
      ...spec.query,
      "api-version": spec.options.apiVersion ?? this.apiVersion,
    });
  }

  private async request<T>(spec: RequestSpec): Promise<T> {
    const response = await this.send(spec);
    const text = await response.text();
    return parseBody(text, response.ok, response.status) as T;
  }

  private async send(spec: RequestSpec): Promise<Response> {
    const url = this.requestUrl(spec);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      const signal = spec.options.signal;
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method: spec.method, headers, signal: controller.signal });
        if (response.ok) {
          return response;
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${spec.method} ${spec.pathTemplate}`,
          response.status,
          parseBody(text, false, response.status)
        );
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
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.pathTemplate}`);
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
