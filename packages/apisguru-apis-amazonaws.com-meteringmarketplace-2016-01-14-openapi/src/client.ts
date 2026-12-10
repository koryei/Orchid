/**
 * Zero-dependency TypeScript SDK for the AWS Marketplace Metering Service
 * (2016-01-14).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-meteringmarketplace-2016-01-14-openapi.json`.
 */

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

/** Configuration for {@link MeteringClient}. */
export interface MeteringClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MeteringApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MeteringApiError";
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
  return `https://metering.marketplace.${region}.${endpointSuffix(region)}`;
}

export const DEFAULT_BASE_URL = endpointForRegion(DEFAULT_REGION);

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

/** Product code that uniquely identifies a product in AWS Marketplace. */
export type ProductCode = string;
/** String constrained to at least one non-whitespace character. */
export type NonEmptyString = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Generic string value. */
export type String_ = string;
/** Integer quantity between 0 and 2147483647. */
export type UsageQuantity = number;
/** Integer allocated quantity between 0 and 2147483647. */
export type AllocatedUsageQuantity = number;
/** Boolean flag. */
export type Boolean_ = boolean;
/** Public key version integer, at least 1. */
export type VersionInteger = number;
/** Customer identifier issued by ResolveCustomer. */
export type CustomerIdentifier = string;
/** AWS account id of the customer. */
export type CustomerAWSAccountId = string;
/** Usage dimension name. */
export type UsageDimension = string;
/** Optional nonce used to guard against replay attacks. */
export type Nonce = string;
/** Key of a tag. */
export type TagKey = string;
/** Value of a tag. */
export type TagValue = string;

/** Metadata assigned to an allocation. */
export interface Tag {
  Key: TagKey;
  Value: TagValue;
}

/** List of tags, between 1 and 5 entries. */
export type TagList = Tag[];

/** Splits usage into buckets by tags. */
export interface UsageAllocation {
  AllocatedUsageQuantity: AllocatedUsageQuantity;
  Tags?: TagList;
}

/** List of usage allocations, between 1 and 2500 entries. */
export type UsageAllocations = UsageAllocation[];

/** A quantity of usage for a product, customer, dimension and time. */
export interface UsageRecord {
  Timestamp: Timestamp;
  CustomerIdentifier: CustomerIdentifier;
  Dimension: UsageDimension;
  Quantity?: UsageQuantity;
  UsageAllocations?: UsageAllocations;
}

/** List of usage records, up to 25 entries. */
export type UsageRecordList = UsageRecord[];

/** Status of one processed usage record. */
export type UsageRecordResultStatus = "Success" | "CustomerNotSubscribed" | "DuplicateRecord";

/** Status of a given usage record processed by BatchMeterUsage. */
export interface UsageRecordResult {
  UsageRecord?: UsageRecord;
  MeteringRecordId?: String_;
  Status?: UsageRecordResultStatus;
}

/** List of usage record results. */
export type UsageRecordResultList = UsageRecordResult[];

/** Parameters for the BatchMeterUsage operation. */
export interface BatchMeterUsageRequest extends JsonObject {
  UsageRecords: UsageRecordList;
  ProductCode: ProductCode;
}

/** Results returned by the BatchMeterUsage operation. */
export interface BatchMeterUsageResult extends JsonObject {
  Results?: UsageRecordResultList;
  UnprocessedRecords?: UsageRecordList;
}

/** Parameters for the MeterUsage operation. */
export interface MeterUsageRequest extends JsonObject {
  ProductCode: ProductCode;
  Timestamp: Timestamp;
  UsageDimension: UsageDimension;
  UsageQuantity?: UsageQuantity;
  DryRun?: Boolean_;
  UsageAllocations?: UsageAllocations;
}

/** Results returned by the MeterUsage operation. */
export interface MeterUsageResult extends JsonObject {
  MeteringRecordId?: String_;
}

/** Parameters for the RegisterUsage operation. */
export interface RegisterUsageRequest extends JsonObject {
  ProductCode: ProductCode;
  PublicKeyVersion: VersionInteger;
  Nonce?: Nonce;
}

/** Results returned by the RegisterUsage operation. */
export interface RegisterUsageResult extends JsonObject {
  PublicKeyRotationTimestamp?: Timestamp;
  Signature?: NonEmptyString;
}

/** Parameters for the ResolveCustomer operation. */
export interface ResolveCustomerRequest extends JsonObject {
  RegistrationToken: NonEmptyString;
}

/** Results returned by the ResolveCustomer operation. */
export interface ResolveCustomerResult extends JsonObject {
  CustomerIdentifier?: CustomerIdentifier;
  ProductCode?: ProductCode;
  CustomerAWSAccountId?: CustomerAWSAccountId;
}

/** Wire path split into the HTTP request path and the `X-Amz-Target` value. */
export interface TargetPath {
  readonly requestPath: string;
  readonly target?: string;
}

const TARGET_PREFIX = "X-Amz-Target=";

/**
 * Splits an OpenAPI JSON-RPC style path such as
 * `/#X-Amz-Target=AWSMPMeteringService.MeterUsage` into the path sent on the
 * wire plus the value of the `X-Amz-Target` header.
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
    path: "/#X-Amz-Target=AWSMPMeteringService.BatchMeterUsage",
    operationId: "BatchMeterUsage",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSMPMeteringService.MeterUsage",
    operationId: "MeterUsage",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSMPMeteringService.RegisterUsage",
    operationId: "RegisterUsage",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=AWSMPMeteringService.ResolveCustomer",
    operationId: "ResolveCustomer",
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
 * Client for the AWS Marketplace Metering Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MeteringClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MeteringClientConfig = {}) {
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
        throw new MeteringApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MeteringApiError) {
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
   * Posts metering records for a set of customers.
   *
   * Idempotent for identical requests; accepts up to 25 usage records.
   */
  batchMeterUsage(
    body: BatchMeterUsageRequest,
    options?: RequestOptions
  ): Promise<BatchMeterUsageResult> {
    return this.request<BatchMeterUsageResult>(
      "BatchMeterUsage",
      SDK_ENDPOINTS[0].path,
      body,
      options
    );
  }

  /** Emits a metering record and returns the metering record id. */
  meterUsage(body: MeterUsageRequest, options?: RequestOptions): Promise<MeterUsageResult> {
    return this.request<MeterUsageResult>("MeterUsage", SDK_ENDPOINTS[1].path, body, options);
  }

  /** Registers paid container usage for entitlement and metering. */
  registerUsage(
    body: RegisterUsageRequest,
    options?: RequestOptions
  ): Promise<RegisterUsageResult> {
    return this.request<RegisterUsageResult>(
      "RegisterUsage",
      SDK_ENDPOINTS[2].path,
      body,
      options
    );
  }

  /** Resolves a buyer registration token into customer identifiers. */
  resolveCustomer(
    body: ResolveCustomerRequest,
    options?: RequestOptions
  ): Promise<ResolveCustomerResult> {
    return this.request<ResolveCustomerResult>(
      "ResolveCustomer",
      SDK_ENDPOINTS[3].path,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MeteringClientConfig = {}): MeteringClient {
  return new MeteringClient(config);
}
