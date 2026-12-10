/**
 * Zero-dependency TypeScript SDK for the AWS Marketplace Entitlement Service
 * (2017-01-11).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-entitlement.marketplace-2017-01-11-openapi.json`.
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

/** Configuration for {@link EntitlementsClient}. */
export interface EntitlementsClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class EntitlementsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "EntitlementsApiError";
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
  return `https://entitlement.marketplace.${region}.${endpointSuffix(region)}`;
}

export const DEFAULT_BASE_URL = endpointForRegion(DEFAULT_REGION);

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Product code that uniquely identifies a product in AWS Marketplace. */
export type ProductCode = string;
/** String constrained to at least one non-whitespace character. */
export type NonEmptyString = string;
/** Entitlement capacity expressed as an integer. */
export type Integer = number;
/** Entitlement capacity expressed as a double. */
export type Double = number;
/** Entitlement capacity expressed as a boolean. */
export type EntitlementBoolean = boolean;
/** Entitlement capacity expressed as a string. */
export type EntitlementString = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Human readable error message. */
export type ErrorMessage = string;

/** Name of a supported entitlement filter key. */
export type GetEntitlementFilterName = "CUSTOMER_IDENTIFIER" | "DIMENSION";

/** One value of a filter value list. */
export type FilterValue = string;

/** Non-empty list of filter values. */
export type FilterValueList = FilterValue[];

/** Filters mapped by filter name to the values they accept. */
export type GetEntitlementFilters = Partial<Record<GetEntitlementFilterName, FilterValueList>>;

/** The amount of capacity a customer is entitled to for a product. */
export interface EntitlementValue {
  IntegerValue?: Integer;
  DoubleValue?: Double;
  BooleanValue?: EntitlementBoolean;
  StringValue?: EntitlementString;
}

/** An entitlement represents capacity in a product owned by the customer. */
export interface Entitlement {
  ProductCode?: ProductCode;
  Dimension?: NonEmptyString;
  CustomerIdentifier?: NonEmptyString;
  Value?: EntitlementValue;
  ExpirationDate?: Timestamp;
}

/** List of entitlements, possibly empty. */
export type EntitlementList = Entitlement[];

/** Parameters for the GetEntitlements operation. */
export interface GetEntitlementsRequest extends JsonObject {
  ProductCode: ProductCode;
  Filter?: GetEntitlementFilters;
  NextToken?: NonEmptyString;
  MaxResults?: Integer;
}

/** Results returned by the GetEntitlements operation. */
export interface GetEntitlementsResult extends JsonObject {
  Entitlements?: EntitlementList;
  NextToken?: NonEmptyString;
}

/** One or more parameters in your request was invalid. */
export interface InvalidParameterException extends JsonObject {
  message?: ErrorMessage;
}

/** The calls to the GetEntitlements API are throttled. */
export interface ThrottlingException extends JsonObject {
  message?: ErrorMessage;
}

/** An internal error has occurred. Retry your request. */
export interface InternalServiceErrorException extends JsonObject {
  message?: ErrorMessage;
}

/** Wire path split into the HTTP request path and the `X-Amz-Target` value. */
export interface TargetPath {
  readonly requestPath: string;
  readonly target?: string;
}

const TARGET_PREFIX = "X-Amz-Target=";

/**
 * Splits an OpenAPI JSON-RPC style path such as
 * `/#X-Amz-Target=AWSMPEntitlementService.GetEntitlements` into the path sent on
 * the wire plus the value of the `X-Amz-Target` header.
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
    path: "/#X-Amz-Target=AWSMPEntitlementService.GetEntitlements",
    operationId: "GetEntitlements",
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
 * Client for the AWS Marketplace Entitlement Service.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class EntitlementsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: EntitlementsClientConfig = {}) {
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
        throw new EntitlementsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof EntitlementsApiError) {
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
   * Retrieves entitlement values for a given product.
   *
   * Results can be filtered by customer identifier or product dimension.
   */
  getEntitlements(
    body: GetEntitlementsRequest,
    options?: RequestOptions
  ): Promise<GetEntitlementsResult> {
    return this.request<GetEntitlementsResult>(
      "GetEntitlements",
      SDK_ENDPOINTS[0].path,
      body,
      options
    );
  }

  /**
   * Follows `NextToken` until the result is exhausted or `maxPages` is reached,
   * yielding each page of entitlements.
   */
  async *iterateEntitlements(
    body: GetEntitlementsRequest,
    maxPages = 100,
    options?: RequestOptions
  ): AsyncGenerator<EntitlementList, void, undefined> {
    let token: NonEmptyString | undefined = body.NextToken;
    for (let page = 0; page < maxPages; page += 1) {
      const request: GetEntitlementsRequest = { ...body };
      if (token !== undefined) {
        request.NextToken = token;
      } else {
        delete request.NextToken;
      }
      const result = await this.getEntitlements(request, options);
      yield result.Entitlements ?? [];
      token = result.NextToken;
      if (token === undefined || token.length === 0) {
        return;
      }
    }
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: EntitlementsClientConfig = {}): EntitlementsClient {
  return new EntitlementsClient(config);
}
