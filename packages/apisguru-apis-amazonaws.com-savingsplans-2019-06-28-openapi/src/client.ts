/**
 * Zero-dependency TypeScript SDK for AWS Savings Plans (2019-06-28).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-savingsplans-2019-06-28-openapi.json`.
 */
import { resolveSameOrigin } from "./url";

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

/** Configuration for {@link SavingsPlansClient}. */
export interface SavingsPlansClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class SavingsPlansApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SavingsPlansApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://savingsplans.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWSSavingsPlans";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Savings Plan identifier. */
export type SavingsPlanId = string;
/** Amazon Resource Name of a Savings Plan. */
export type SavingsPlanArn = string;
/** Monetary amount serialized as a decimal string. */
export type Amount = string;
/** Idempotency token for create requests. */
export type ClientToken = string;
/** ISO-8601 timestamp. */
export type DateTime = string;
/** Pagination cursor. */
export type PaginationToken = string;
/** Maximum page size, 1-1000. */
export type MaxResults = number;
/** Page size, 0-1000. */
export type PageSize = number;
/** Currency code. */
export type CurrencyCode = "CNY" | "USD";
/** Payment option of an offering or plan. */
export type SavingsPlanPaymentOption = "All Upfront" | "Partial Upfront" | "No Upfront";
/** Plan type of an offering or plan. */
export type SavingsPlanType = "Compute" | "EC2Instance" | "SageMaker";
/** AWS product type. */
export type SavingsPlanProductType = "EC2" | "Fargate" | "Lambda" | "SageMaker";
/** Service code of a rate line item. */
export type SavingsPlanRateServiceCode =
  | "AmazonEC2"
  | "AmazonECS"
  | "AmazonEKS"
  | "AWSLambda"
  | "AmazonSageMaker";
/** Usage type of a rate line item. */
export type SavingsPlanRateUsageType = string;
/** Operation of a rate line item. */
export type SavingsPlanRateOperation = string;
/** Duration in seconds. */
export type SavingsPlansDuration = number;
/** Description of an offering. */
export type SavingsPlanDescription = string;
/** Service code of an offering. */
export type SavingsPlanServiceCode = string;
/** Usage type of an offering line item. */
export type SavingsPlanUsageType = string;
/** Operation of an offering line item. */
export type SavingsPlanOperation = string;
/** Offering identifier. */
export type SavingsPlanOfferingId = string;
/** Opaque UUID. */
export type UUID = string;
/** State of a Savings Plan. */
export type SavingsPlanState =
  | "payment-pending"
  | "payment-failed"
  | "active"
  | "retired"
  | "queued"
  | "queued-deleted";
/** Tag value. */
export type TagValue = string;
/** Tag key. */
export type TagKey = string;
/** Map of tag key to tag value. */
export type TagMap = Record<string, TagValue>;

/** Filter name accepted by DescribeSavingsPlans. */
export type SavingsPlansFilterName =
  | "region"
  | "ec2-instance-family"
  | "commitment"
  | "upfront"
  | "term"
  | "savings-plan-type"
  | "payment-option"
  | "start"
  | "end";

/** Filter name accepted by DescribeSavingsPlanRates. */
export type SavingsPlanRateFilterName =
  | "region"
  | "instanceType"
  | "productDescription"
  | "tenancy"
  | "productType"
  | "serviceCode"
  | "usageType"
  | "operation";

/** Filter attribute accepted by DescribeSavingsPlansOfferingRates. */
export type SavingsPlanRateFilterAttribute =
  | "region"
  | "instanceFamily"
  | "instanceType"
  | "productDescription"
  | "tenancy"
  | "productId";

/** Filter attribute accepted by DescribeSavingsPlansOfferings. */
export type SavingsPlanOfferingFilterAttribute = "region" | "instanceFamily";

/** Unit of a Savings Plan rate. */
export type SavingsPlanRateUnit = "Hrs" | "Lambda-GB-Second" | "Request";

/** Information about a filter. */
export interface SavingsPlanRateFilter {
  name?: SavingsPlanRateFilterName;
  values?: string[];
}

/** Information about a filter. */
export interface SavingsPlanFilter {
  name?: SavingsPlansFilterName;
  values?: string[];
}

/** Information about a filter. */
export interface SavingsPlanOfferingRateFilterElement {
  name?: SavingsPlanRateFilterAttribute;
  values?: string[];
}

/** Information about a filter. */
export interface SavingsPlanOfferingFilterElement {
  name?: SavingsPlanOfferingFilterAttribute;
  values?: string[];
}

/** Information about a Savings Plan. */
export interface SavingsPlan {
  offeringId?: SavingsPlanOfferingId;
  savingsPlanId?: SavingsPlanId;
  savingsPlanArn?: SavingsPlanArn;
  description?: string;
  start?: string;
  end?: string;
  state?: SavingsPlanState;
  region?: string;
  ec2InstanceFamily?: string;
  savingsPlanType?: SavingsPlanType;
  paymentOption?: SavingsPlanPaymentOption;
  productTypes?: SavingsPlanProductType[];
  currency?: CurrencyCode;
  commitment?: Amount;
  upfrontPaymentAmount?: Amount;
  recurringPaymentAmount?: Amount;
  termDurationInSeconds?: number;
  tags?: TagMap;
}

/** Information about a Savings Plan offering. */
export interface ParentSavingsPlanOffering {
  offeringId?: UUID;
  paymentOption?: SavingsPlanPaymentOption;
  planType?: SavingsPlanType;
  durationSeconds?: SavingsPlansDuration;
  currency?: CurrencyCode;
  planDescription?: SavingsPlanDescription;
}

/** Information about a Savings Plan offering. */
export interface SavingsPlanOffering {
  offeringId?: UUID;
  productTypes?: SavingsPlanProductType[];
  planType?: SavingsPlanType;
  description?: SavingsPlanDescription;
  paymentOption?: SavingsPlanPaymentOption;
  durationSeconds?: SavingsPlansDuration;
  currency?: CurrencyCode;
  serviceCode?: SavingsPlanServiceCode;
  usageType?: SavingsPlanUsageType;
  operation?: SavingsPlanOperation;
  properties?: SavingsPlanOfferingProperty[];
}

/** Information about a property. */
export interface SavingsPlanOfferingProperty {
  name?: SavingsPlanOfferingFilterAttribute;
  value?: string;
}

/** Information about a Savings Plan offering rate. */
export interface SavingsPlanOfferingRate {
  savingsPlanOffering?: ParentSavingsPlanOffering;
  rate?: string;
  unit?: SavingsPlanRateUnit;
  productType?: SavingsPlanProductType;
  serviceCode?: SavingsPlanRateServiceCode;
  usageType?: SavingsPlanRateUsageType;
  operation?: SavingsPlanRateOperation;
  properties?: SavingsPlanOfferingRateProperty[];
}

/** Information about a property. */
export interface SavingsPlanOfferingRateProperty {
  name?: string;
  value?: string;
}

/** Information about a Savings Plan rate. */
export interface SavingsPlanRate {
  rate?: Amount;
  currency?: CurrencyCode;
  unit?: SavingsPlanRateUnit;
  productType?: SavingsPlanProductType;
  serviceCode?: SavingsPlanRateServiceCode;
  usageType?: SavingsPlanRateUsageType;
  operation?: SavingsPlanRateOperation;
  properties?: SavingsPlanRateProperty[];
}

/** Information about a property. */
export interface SavingsPlanRateProperty {
  name?: SavingsPlanRateFilterName;
  value?: string;
}

export interface CreateSavingsPlanRequest extends JsonObject {
  savingsPlanOfferingId: SavingsPlanOfferingId;
  commitment: Amount;
  upfrontPaymentAmount?: Amount;
  purchaseTime?: DateTime;
  clientToken?: ClientToken;
  tags?: TagMap;
}

export interface CreateSavingsPlanResponse extends JsonObject {
  savingsPlanId?: SavingsPlanId;
}

export interface DeleteQueuedSavingsPlanRequest extends JsonObject {
  savingsPlanId: SavingsPlanId;
}

export type DeleteQueuedSavingsPlanResponse = JsonObject;

export interface DescribeSavingsPlanRatesRequest extends JsonObject {
  savingsPlanId: SavingsPlanId;
  filters?: SavingsPlanRateFilter[];
  nextToken?: PaginationToken;
  maxResults?: MaxResults;
}

export interface DescribeSavingsPlanRatesResponse extends JsonObject {
  savingsPlanId?: SavingsPlanId;
  searchResults?: SavingsPlanRate[];
  nextToken?: PaginationToken;
}

export interface DescribeSavingsPlansRequest extends JsonObject {
  savingsPlanArns?: SavingsPlanArn[];
  savingsPlanIds?: SavingsPlanId[];
  nextToken?: PaginationToken;
  maxResults?: MaxResults;
  states?: SavingsPlanState[];
  filters?: SavingsPlanFilter[];
}

export interface DescribeSavingsPlansResponse extends JsonObject {
  savingsPlans?: SavingsPlan[];
  nextToken?: PaginationToken;
}

export interface DescribeSavingsPlansOfferingRatesRequest extends JsonObject {
  savingsPlanOfferingIds?: UUID[];
  savingsPlanPaymentOptions?: SavingsPlanPaymentOption[];
  savingsPlanTypes?: SavingsPlanType[];
  products?: SavingsPlanProductType[];
  serviceCodes?: SavingsPlanRateServiceCode[];
  usageTypes?: SavingsPlanRateUsageType[];
  operations?: SavingsPlanRateOperation[];
  filters?: SavingsPlanOfferingRateFilterElement[];
  nextToken?: PaginationToken;
  maxResults?: PageSize;
}

export interface DescribeSavingsPlansOfferingRatesResponse extends JsonObject {
  searchResults?: SavingsPlanOfferingRate[];
  nextToken?: PaginationToken;
}

export interface DescribeSavingsPlansOfferingsRequest extends JsonObject {
  offeringIds?: UUID[];
  paymentOptions?: SavingsPlanPaymentOption[];
  productType?: SavingsPlanProductType;
  planTypes?: SavingsPlanType[];
  durations?: SavingsPlansDuration[];
  currencies?: CurrencyCode[];
  descriptions?: SavingsPlanDescription[];
  serviceCodes?: SavingsPlanServiceCode[];
  usageTypes?: SavingsPlanUsageType[];
  operations?: SavingsPlanOperation[];
  filters?: SavingsPlanOfferingFilterElement[];
  nextToken?: PaginationToken;
  maxResults?: PageSize;
}

export interface DescribeSavingsPlansOfferingsResponse extends JsonObject {
  searchResults?: SavingsPlanOffering[];
  nextToken?: PaginationToken;
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: SavingsPlanArn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: SavingsPlanArn;
  tags: TagMap;
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  resourceArn: SavingsPlanArn;
  tagKeys: TagKey[];
}

export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/CreateSavingsPlan", operationId: "CreateSavingsPlan" },
  { method: "POST", path: "/DeleteQueuedSavingsPlan", operationId: "DeleteQueuedSavingsPlan" },
  { method: "POST", path: "/DescribeSavingsPlanRates", operationId: "DescribeSavingsPlanRates" },
  { method: "POST", path: "/DescribeSavingsPlans", operationId: "DescribeSavingsPlans" },
  {
    method: "POST",
    path: "/DescribeSavingsPlansOfferingRates",
    operationId: "DescribeSavingsPlansOfferingRates",
  },
  {
    method: "POST",
    path: "/DescribeSavingsPlansOfferings",
    operationId: "DescribeSavingsPlansOfferings",
  },
  { method: "POST", path: "/ListTagsForResource", operationId: "ListTagsForResource" },
  { method: "POST", path: "/TagResource", operationId: "TagResource" },
  { method: "POST", path: "/UntagResource", operationId: "UntagResource" },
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
 * Client for the AWS Savings Plans API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class SavingsPlansClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: SavingsPlansClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://savingsplans.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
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

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${SERVICE_TARGET_PREFIX}.${operationId}`);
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
        throw new SavingsPlansApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof SavingsPlansApiError) {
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
    throw new SavingsPlansApiError(`Retries exhausted for ${operationId}`, 0, undefined);
  }

  /** Creates a Savings Plan. */
  createSavingsPlan(
    body: CreateSavingsPlanRequest,
    options?: RequestOptions
  ): Promise<CreateSavingsPlanResponse> {
    return this.request<CreateSavingsPlanResponse>(
      "CreateSavingsPlan",
      "/CreateSavingsPlan",
      body,
      options
    );
  }

  /** Deletes the queued purchase for the specified Savings Plan. */
  deleteQueuedSavingsPlan(
    body: DeleteQueuedSavingsPlanRequest,
    options?: RequestOptions
  ): Promise<DeleteQueuedSavingsPlanResponse> {
    return this.request<DeleteQueuedSavingsPlanResponse>(
      "DeleteQueuedSavingsPlan",
      "/DeleteQueuedSavingsPlan",
      body,
      options
    );
  }

  /** Describes the specified Savings Plans rates. */
  describeSavingsPlanRates(
    body: DescribeSavingsPlanRatesRequest,
    options?: RequestOptions
  ): Promise<DescribeSavingsPlanRatesResponse> {
    return this.request<DescribeSavingsPlanRatesResponse>(
      "DescribeSavingsPlanRates",
      "/DescribeSavingsPlanRates",
      body,
      options
    );
  }

  /** Describes the specified Savings Plans. */
  describeSavingsPlans(
    body: DescribeSavingsPlansRequest,
    options?: RequestOptions
  ): Promise<DescribeSavingsPlansResponse> {
    return this.request<DescribeSavingsPlansResponse>(
      "DescribeSavingsPlans",
      "/DescribeSavingsPlans",
      body,
      options
    );
  }

  /** Describes the specified Savings Plans offering rates. */
  describeSavingsPlansOfferingRates(
    body: DescribeSavingsPlansOfferingRatesRequest,
    options?: RequestOptions
  ): Promise<DescribeSavingsPlansOfferingRatesResponse> {
    return this.request<DescribeSavingsPlansOfferingRatesResponse>(
      "DescribeSavingsPlansOfferingRates",
      "/DescribeSavingsPlansOfferingRates",
      body,
      options
    );
  }

  /** Describes the specified Savings Plans offerings. */
  describeSavingsPlansOfferings(
    body: DescribeSavingsPlansOfferingsRequest,
    options?: RequestOptions
  ): Promise<DescribeSavingsPlansOfferingsResponse> {
    return this.request<DescribeSavingsPlansOfferingsResponse>(
      "DescribeSavingsPlansOfferings",
      "/DescribeSavingsPlansOfferings",
      body,
      options
    );
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "/ListTagsForResource",
      body,
      options
    );
  }

  /** Adds the specified tags to the specified resource. */
  tagResource(
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>("TagResource", "/TagResource", body, options);
  }

  /** Removes the specified tags from the specified resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>("UntagResource", "/UntagResource", body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: SavingsPlansClientConfig = {}): SavingsPlansClient {
  return new SavingsPlansClient(config);
}
