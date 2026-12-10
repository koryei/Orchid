/**
 * Zero-dependency TypeScript SDK for the AWS Account API (2021-02-01).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-account-2021-02-01-openapi.json`.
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

/** Configuration for {@link AccountClient}. */
export interface AccountClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AccountApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AccountApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://account.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** 12 digit AWS account identifier. */
export type AccountId = string;
/** Region code such as `us-east-1`. */
export type RegionName = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Kind of alternate contact. */
export type AlternateContactType = "BILLING" | "OPERATIONS" | "SECURITY";
/** Opt-in status of a region. */
export type RegionOptStatus =
  | "ENABLED"
  | "ENABLING"
  | "DISABLING"
  | "DISABLED"
  | "ENABLED_BY_DEFAULT";
/** ISO-3166 two letter country code. */
export type CountryCode = string;
/** Email address of an alternate contact. */
export type EmailAddress = string;

/** An alternate contact attached to an account. */
export interface AlternateContact {
  AlternateContactType?: AlternateContactType;
  EmailAddress?: EmailAddress;
  Name?: string;
  PhoneNumber?: string;
  Title?: string;
}

/** The primary contact information of an account. */
export interface ContactInformation {
  AddressLine1: string;
  AddressLine2?: string;
  AddressLine3?: string;
  City: string;
  CompanyName?: string;
  CountryCode: CountryCode;
  DistrictOrCounty?: string;
  FullName: string;
  PhoneNumber: string;
  PostalCode: string;
  StateOrRegion?: string;
  WebsiteUrl?: string;
}

/** A region with its opt-in status for the account. */
export interface Region {
  RegionName?: RegionName;
  RegionOptStatus?: RegionOptStatus;
}

export interface DeleteAlternateContactRequest extends JsonObject {
  AccountId?: AccountId;
  AlternateContactType: AlternateContactType;
}

export type DeleteAlternateContactResponse = JsonObject;

export interface DisableRegionRequest extends JsonObject {
  AccountId?: AccountId;
  RegionName: RegionName;
}

export type DisableRegionResponse = JsonObject;

export interface EnableRegionRequest extends JsonObject {
  AccountId?: AccountId;
  RegionName: RegionName;
}

export type EnableRegionResponse = JsonObject;

export interface GetAlternateContactRequest extends JsonObject {
  AccountId?: AccountId;
  AlternateContactType: AlternateContactType;
}

export interface GetAlternateContactResponse extends JsonObject {
  AlternateContact?: AlternateContact;
}

export interface GetContactInformationRequest extends JsonObject {
  AccountId?: AccountId;
}

export interface GetContactInformationResponse extends JsonObject {
  ContactInformation?: ContactInformation;
}

export interface GetRegionOptStatusRequest extends JsonObject {
  AccountId?: AccountId;
  RegionName: RegionName;
}

export interface GetRegionOptStatusResponse extends JsonObject {
  RegionName?: RegionName;
  RegionOptStatus?: RegionOptStatus;
}

export interface ListRegionsRequest extends JsonObject {
  AccountId?: AccountId;
  MaxResults?: number;
  NextToken?: NextToken;
  RegionOptStatusContains?: RegionOptStatus[];
}

export interface ListRegionsResponse extends JsonObject {
  NextToken?: NextToken;
  Regions?: Region[];
}

export interface PutAlternateContactRequest extends JsonObject {
  AccountId?: AccountId;
  AlternateContactType: AlternateContactType;
  EmailAddress: EmailAddress;
  Name: string;
  PhoneNumber: string;
  Title: string;
}

export type PutAlternateContactResponse = JsonObject;

export interface PutContactInformationRequest extends JsonObject {
  AccountId?: AccountId;
  ContactInformation: ContactInformation;
}

export type PutContactInformationResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/deleteAlternateContact", operationId: "DeleteAlternateContact" },
  { method: "POST", path: "/disableRegion", operationId: "DisableRegion" },
  { method: "POST", path: "/enableRegion", operationId: "EnableRegion" },
  { method: "POST", path: "/getAlternateContact", operationId: "GetAlternateContact" },
  { method: "POST", path: "/getContactInformation", operationId: "GetContactInformation" },
  { method: "POST", path: "/getRegionOptStatus", operationId: "GetRegionOptStatus" },
  { method: "POST", path: "/listRegions", operationId: "ListRegions" },
  { method: "POST", path: "/putAlternateContact", operationId: "PutAlternateContact" },
  { method: "POST", path: "/putContactInformation", operationId: "PutContactInformation" },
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
 * Client for the AWS Account API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class AccountClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AccountClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://account.${region}.amazonaws.com`).replace(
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
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `Account.${operationId}`);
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
        throw new AccountApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AccountApiError) {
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

  /** Deletes the specified alternate contact from an account. */
  deleteAlternateContact(
    body: DeleteAlternateContactRequest,
    options?: RequestOptions
  ): Promise<DeleteAlternateContactResponse> {
    return this.request<DeleteAlternateContactResponse>(
      "DeleteAlternateContact",
      "/deleteAlternateContact",
      body,
      options
    );
  }

  /** Disables (opts-out) a particular region for an account. */
  disableRegion(
    body: DisableRegionRequest,
    options?: RequestOptions
  ): Promise<DisableRegionResponse> {
    return this.request<DisableRegionResponse>("DisableRegion", "/disableRegion", body, options);
  }

  /** Enables (opts-in) a particular region for an account. */
  enableRegion(body: EnableRegionRequest, options?: RequestOptions): Promise<EnableRegionResponse> {
    return this.request<EnableRegionResponse>("EnableRegion", "/enableRegion", body, options);
  }

  /** Retrieves the specified alternate contact attached to an account. */
  getAlternateContact(
    body: GetAlternateContactRequest,
    options?: RequestOptions
  ): Promise<GetAlternateContactResponse> {
    return this.request<GetAlternateContactResponse>(
      "GetAlternateContact",
      "/getAlternateContact",
      body,
      options
    );
  }

  /** Retrieves the primary contact information of an account. */
  getContactInformation(
    body: GetContactInformationRequest = {},
    options?: RequestOptions
  ): Promise<GetContactInformationResponse> {
    return this.request<GetContactInformationResponse>(
      "GetContactInformation",
      "/getContactInformation",
      body,
      options
    );
  }

  /** Retrieves the opt-in status of a particular region. */
  getRegionOptStatus(
    body: GetRegionOptStatusRequest,
    options?: RequestOptions
  ): Promise<GetRegionOptStatusResponse> {
    return this.request<GetRegionOptStatusResponse>(
      "GetRegionOptStatus",
      "/getRegionOptStatus",
      body,
      options
    );
  }

  /** Lists all regions for an account and their opt-in statuses. */
  listRegions(body: ListRegionsRequest = {}, options?: RequestOptions): Promise<ListRegionsResponse> {
    const path = appendQuery("/listRegions", {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request<ListRegionsResponse>("ListRegions", path, body, options);
  }

  /** Modifies the specified alternate contact attached to an account. */
  putAlternateContact(
    body: PutAlternateContactRequest,
    options?: RequestOptions
  ): Promise<PutAlternateContactResponse> {
    return this.request<PutAlternateContactResponse>(
      "PutAlternateContact",
      "/putAlternateContact",
      body,
      options
    );
  }

  /** Updates the primary contact information of an account. */
  putContactInformation(
    body: PutContactInformationRequest,
    options?: RequestOptions
  ): Promise<PutContactInformationResponse> {
    return this.request<PutContactInformationResponse>(
      "PutContactInformation",
      "/putContactInformation",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: AccountClientConfig = {}): AccountClient {
  return new AccountClient(config);
}
