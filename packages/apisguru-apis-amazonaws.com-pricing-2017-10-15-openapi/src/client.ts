/**
 * Zero-dependency TypeScript SDK for the AWS Price List Service (2017-10-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-pricing-2017-10-15-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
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

/** Configuration for {@link PricingClient}. */
export interface PricingClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class PricingApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "PricingApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://api.pricing.us-east-1.amazonaws.com";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Generic string value. */
export type String_ = string;
/** Number of results per page, between 1 and 100. */
export type BoxedInteger = number;
/** Opaque pagination token. */
export type NextToken = string;
/** Three letter ISO-4217 currency code. */
export type CurrencyCode = string;
/** Service code, for example `AmazonEC2`. */
export type ServiceCode = string;
/** AWS region code, for example `us-east-1`. */
export type RegionCode = string;
/** ISO-8601 effective date of a price list. */
export type EffectiveDate = string;
/** Price list file format, for example `json` or `csv`. */
export type FileFormat = string;
/** ARN identifying one price list. */
export type PriceListArn = string;
/** Maximum number of results returned by a price list query. */
export type MaxResults = number;
/** Type of product filter. */
export type FilterType = "TERM_MATCH";

/** One value of a product attribute. */
export interface AttributeValue extends JsonObject {
  Value?: String_;
}

/** Metadata for one AWS service. */
export interface Service extends JsonObject {
  ServiceCode: String_;
  AttributeNames?: String_[];
}

/** A single product filter. */
export interface Filter extends JsonObject {
  Type: FilterType;
  Field: String_;
  Value: String_;
}

/** One price list reference. */
export interface PriceList extends JsonObject {
  PriceListArn?: PriceListArn;
  RegionCode?: RegionCode;
  CurrencyCode?: CurrencyCode;
  FileFormats?: FileFormat[];
}

export interface DescribeServicesRequest extends JsonObject {
  ServiceCode?: String_;
  FormatVersion?: String_;
  NextToken?: NextToken;
  MaxResults?: BoxedInteger;
}

export interface DescribeServicesResponse extends JsonObject {
  Services?: Service[];
  FormatVersion?: String_;
  NextToken?: NextToken;
}

export interface GetAttributeValuesRequest extends JsonObject {
  ServiceCode: String_;
  AttributeName: String_;
  NextToken?: NextToken;
  MaxResults?: BoxedInteger;
}

export interface GetAttributeValuesResponse extends JsonObject {
  AttributeValues?: AttributeValue[];
  NextToken?: NextToken;
}

export interface GetProductsRequest extends JsonObject {
  ServiceCode: String_;
  Filters?: Filter[];
  FormatVersion?: String_;
  NextToken?: NextToken;
  MaxResults?: BoxedInteger;
}

export interface GetProductsResponse extends JsonObject {
  FormatVersion?: String_;
  PriceList?: String_[];
  NextToken?: NextToken;
}

export interface GetPriceListFileUrlRequest extends JsonObject {
  PriceListArn: PriceListArn;
  FileFormat: FileFormat;
}

export interface GetPriceListFileUrlResponse extends JsonObject {
  Url?: String_;
}

export interface ListPriceListsRequest extends JsonObject {
  ServiceCode: ServiceCode;
  EffectiveDate: EffectiveDate;
  RegionCode?: RegionCode;
  CurrencyCode: CurrencyCode;
  NextToken?: NextToken;
  MaxResults?: MaxResults;
}

export interface ListPriceListsResponse extends JsonObject {
  PriceLists?: PriceList[];
  NextToken?: NextToken;
}

const TARGET_PREFIX = "/#X-Amz-Target=AWSPriceListService.";

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: `${TARGET_PREFIX}DescribeServices`,
    operationId: "DescribeServices",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}GetAttributeValues`,
    operationId: "GetAttributeValues",
  },
  {
    method: "POST",
    path: `${TARGET_PREFIX}GetPriceListFileUrl`,
    operationId: "GetPriceListFileUrl",
  },
  { method: "POST", path: `${TARGET_PREFIX}GetProducts`, operationId: "GetProducts" },
  { method: "POST", path: `${TARGET_PREFIX}ListPriceLists`, operationId: "ListPriceLists" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the AWS Price List Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class PricingClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: PricingClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `AWSPriceListService.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new PricingApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof PricingApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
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

  /** Returns service metadata for one service or for every service. */
  describeServices(
    body: DescribeServicesRequest = {},
    options?: RequestOptions
  ): Promise<DescribeServicesResponse> {
    const path = appendQuery(`${TARGET_PREFIX}DescribeServices`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<DescribeServicesResponse>("DescribeServices", path, body, options);
  }

  /** Returns the available values of one service attribute. */
  getAttributeValues(
    body: GetAttributeValuesRequest,
    options?: RequestOptions
  ): Promise<GetAttributeValuesResponse> {
    const path = appendQuery(`${TARGET_PREFIX}GetAttributeValues`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<GetAttributeValuesResponse>(
      "GetAttributeValues",
      path,
      body,
      options
    );
  }

  /** Returns the download URL of one price list file. */
  getPriceListFileUrl(
    body: GetPriceListFileUrlRequest,
    options?: RequestOptions
  ): Promise<GetPriceListFileUrlResponse> {
    return this.request<GetPriceListFileUrlResponse>(
      "GetPriceListFileUrl",
      `${TARGET_PREFIX}GetPriceListFileUrl`,
      body,
      options
    );
  }

  /** Returns every product that matches the supplied filters. */
  getProducts(
    body: GetProductsRequest,
    options?: RequestOptions
  ): Promise<GetProductsResponse> {
    const path = appendQuery(`${TARGET_PREFIX}GetProducts`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<GetProductsResponse>("GetProducts", path, body, options);
  }

  /** Lists the price list references visible to the caller. */
  listPriceLists(
    body: ListPriceListsRequest,
    options?: RequestOptions
  ): Promise<ListPriceListsResponse> {
    const path = appendQuery(`${TARGET_PREFIX}ListPriceLists`, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListPriceListsResponse>("ListPriceLists", path, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: PricingClientConfig = {}): PricingClient {
  return new PricingClient(config);
}
