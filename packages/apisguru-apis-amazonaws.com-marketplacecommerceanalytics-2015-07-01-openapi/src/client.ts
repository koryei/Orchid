/**
 * Zero-dependency TypeScript SDK for AWS Marketplace Commerce Analytics
 * (2015-07-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation via the
 * `X-Amz-Target` header, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-marketplacecommerceanalytics-2015-07-01-openapi.json`.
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

/** Configuration for {@link MarketplaceCommerceAnalyticsClient}. */
export interface MarketplaceCommerceAnalyticsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MarketplaceCommerceAnalyticsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MarketplaceCommerceAnalyticsApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** AWS partition suffix for a region (`amazonaws.com` or `amazonaws.com.cn`). */
export function endpointSuffix(region: string): string {
  return region.startsWith("cn-") ? "amazonaws.com.cn" : "amazonaws.com";
}

/** Service endpoint for a region. */
export function endpointForRegion(region: string = DEFAULT_REGION): string {
  return `https://marketplacecommerceanalytics.${region}.${endpointSuffix(region)}`;
}

export const DEFAULT_BASE_URL = endpointForRegion(DEFAULT_REGION);

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** String constrained to at least one non-whitespace character. */
export type NonEmptyString = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Unique identifier of an asynchronous data set request. */
export type DataSetRequestId = string;
/** Amazon Resource Name of an IAM role. */
export type RoleNameArn = string;
/** Name of the destination S3 bucket. */
export type DestinationS3BucketName = string;
/** Optional key prefix inside the destination bucket. */
export type DestinationS3Prefix = string;
/** Amazon Resource Name of an SNS topic. */
export type SnsTopicArn = string;
/** Free-form value stored alongside a request. */
export type OptionalValue = string;

/** Data set types supported by the GenerateDataSet operation. */
export type DataSetType =
  | "customer_subscriber_hourly_monthly_subscriptions"
  | "customer_subscriber_annual_subscriptions"
  | "daily_business_usage_by_instance_type"
  | "daily_business_fees"
  | "daily_business_free_trial_conversions"
  | "daily_business_new_instances"
  | "daily_business_new_product_subscribers"
  | "daily_business_canceled_product_subscribers"
  | "monthly_revenue_billing_and_revenue_data"
  | "monthly_revenue_annual_subscriptions"
  | "monthly_revenue_field_demonstration_usage"
  | "monthly_revenue_flexible_payment_schedule"
  | "disbursed_amount_by_product"
  | "disbursed_amount_by_product_with_uncollected_funds"
  | "disbursed_amount_by_instance_hours"
  | "disbursed_amount_by_customer_geo"
  | "disbursed_amount_by_age_of_uncollected_funds"
  | "disbursed_amount_by_age_of_disbursed_funds"
  | "disbursed_amount_by_age_of_past_due_funds"
  | "disbursed_amount_by_uncollected_funds_breakdown"
  | "customer_profile_by_industry"
  | "customer_profile_by_revenue"
  | "customer_profile_by_geography"
  | "sales_compensation_billed_revenue"
  | "us_sales_and_use_tax_records";

/** Data set types supported by the StartSupportDataExport operation. */
export type SupportDataSetType =
  | "customer_support_contacts_data"
  | "test_customer_support_contacts_data";

/** Key-value pairs echoed back in the SNS notification and metadata file. */
export type CustomerDefinedValues = Record<string, OptionalValue>;

/** Parameters for the GenerateDataSet operation. */
export interface GenerateDataSetRequest extends JsonObject {
  dataSetType: DataSetType;
  dataSetPublicationDate: Timestamp;
  roleNameArn: RoleNameArn;
  destinationS3BucketName: DestinationS3BucketName;
  snsTopicArn: SnsTopicArn;
  destinationS3Prefix?: DestinationS3Prefix;
  customerDefinedValues?: CustomerDefinedValues;
}

/** Result of the GenerateDataSet operation. */
export interface GenerateDataSetResult extends JsonObject {
  dataSetRequestId?: DataSetRequestId;
}

/** Parameters for the StartSupportDataExport operation. */
export interface StartSupportDataExportRequest extends JsonObject {
  dataSetType: SupportDataSetType;
  fromDate: Timestamp;
  roleNameArn: RoleNameArn;
  destinationS3BucketName: DestinationS3BucketName;
  snsTopicArn: SnsTopicArn;
  destinationS3Prefix?: DestinationS3Prefix;
  customerDefinedValues?: CustomerDefinedValues;
}

/** Result of the StartSupportDataExport operation. */
export interface StartSupportDataExportResult extends JsonObject {
  dataSetRequestId?: DataSetRequestId;
}

/** Documented service exception (HTTP 480). */
export interface MarketplaceCommerceAnalyticsException extends JsonObject {
  message?: string;
}

/** Wire path split into the HTTP request path and the `X-Amz-Target` value. */
export interface TargetPath {
  readonly requestPath: string;
  readonly target?: string;
}

const TARGET_PREFIX = "X-Amz-Target=";

/**
 * Splits an OpenAPI JSON-RPC style path such as
 * `/#X-Amz-Target=MarketplaceCommerceAnalytics20150701.GenerateDataSet` into the
 * path sent on the wire plus the value of the `X-Amz-Target` header.
 */
export function splitTarget(path: string): TargetPath {
  const hashAt = path.indexOf("#");
  if (hashAt < 0) {
    return { requestPath: path };
  }
  const fragment = path.slice(hashAt + 1);
  if (!fragment.startsWith(TARGET_PREFIX)) {
    return { requestPath: path };
  }
  const head = path.slice(0, hashAt);
  return {
    requestPath: head.length === 0 ? "/" : head,
    target: fragment.slice(TARGET_PREFIX.length),
  };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=MarketplaceCommerceAnalytics20150701.GenerateDataSet",
    operationId: "GenerateDataSet",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MarketplaceCommerceAnalytics20150701.StartSupportDataExport",
    operationId: "StartSupportDataExport",
  },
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
 * Client for AWS Marketplace Commerce Analytics.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MarketplaceCommerceAnalyticsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MarketplaceCommerceAnalyticsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? endpointForRegion(region)).replace(/\/+$/, "");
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

  /** URL actually used on the wire for an endpoint (target header removed). */
  requestUrl(path: string): string {
    return this.buildUrl(splitTarget(path).requestPath);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const { requestPath, target } = splitTarget(path);
    const url = this.buildUrl(requestPath);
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
        headers.set("X-Amz-Target", target ?? operationId);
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
        throw new MarketplaceCommerceAnalyticsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MarketplaceCommerceAnalyticsApiError) {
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

  /**
   * Given a data set type and publication date, asynchronously publishes the
   * requested data set to the destination S3 bucket and notifies the SNS topic.
   */
  generateDataSet(
    body: GenerateDataSetRequest,
    options?: RequestOptions
  ): Promise<GenerateDataSetResult> {
    return this.request<GenerateDataSetResult>(
      "GenerateDataSet",
      SDK_ENDPOINTS[0].path,
      body,
      options
    );
  }

  /**
   * Given a data set type and a from date, asynchronously publishes the
   * requested customer support data to the destination S3 bucket and notifies
   * the SNS topic.
   */
  startSupportDataExport(
    body: StartSupportDataExportRequest,
    options?: RequestOptions
  ): Promise<StartSupportDataExportResult> {
    return this.request<StartSupportDataExportResult>(
      "StartSupportDataExport",
      SDK_ENDPOINTS[1].path,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: MarketplaceCommerceAnalyticsClientConfig = {}
): MarketplaceCommerceAnalyticsClient {
  return new MarketplaceCommerceAnalyticsClient(config);
}
