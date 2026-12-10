/**
 * Zero-dependency TypeScript SDK for the Amazon Macie Classic API
 * (2017-12-19).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose `X-Amz-Target` header
 * selects the operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-macie-2017-12-19-openapi.json`.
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

/** Configuration for {@link MacieClient}. */
export interface MacieClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MacieApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MacieApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://macie.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "MacieService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** 12 digit Amazon Web Services account identifier. */
export type AWSAccountId = string;
/** Name of an S3 bucket, at most 500 characters. */
export type BucketName = string;
/** Prefix inside an S3 bucket, at most 10000 characters. */
export type Prefix = string;
/** Opaque pagination token, at most 500 characters. */
export type NextToken = string;
/** Page size hint, at most 250. */
export type MaxResults = number;
/** Error code reported for a failed S3 resource. */
export type ErrorCode = string;
/** Human readable error message. */
export type ExceptionMessage = string;
/** One-time classification mode for an S3 bucket. */
export type S3OneTimeClassificationType = "FULL" | "NONE";
/** Continuous classification mode for an S3 bucket. */
export type S3ContinuousClassificationType = "FULL";

/** (Discontinued) Classification applied to associated S3 resources. */
export interface ClassificationType {
  oneTime: S3OneTimeClassificationType;
  continuous: S3ContinuousClassificationType;
}

/** (Discontinued) Partial classification update; at least one field is needed. */
export interface ClassificationTypeUpdate {
  oneTime?: S3OneTimeClassificationType;
  continuous?: S3ContinuousClassificationType;
}

/** (Discontinued) An S3 bucket (and optional prefix) known to Macie Classic. */
export interface S3Resource {
  bucketName: BucketName;
  prefix?: Prefix;
}

/** (Discontinued) An S3 resource plus the classification applied to it. */
export interface S3ResourceClassification {
  bucketName: BucketName;
  prefix?: Prefix;
  classificationType: ClassificationType;
}

/** (Discontinued) An S3 resource plus the classification update to apply. */
export interface S3ResourceClassificationUpdate {
  bucketName: BucketName;
  prefix?: Prefix;
  classificationTypeUpdate: ClassificationTypeUpdate;
}

/** (Discontinued) Details about an S3 resource that could not be processed. */
export interface FailedS3Resource {
  failedItem?: S3Resource;
  errorCode?: ErrorCode;
  errorMessage?: ExceptionMessage;
}

/** (Discontinued) A Macie Classic member account. */
export interface MemberAccount {
  accountId?: AWSAccountId;
}

export interface AssociateMemberAccountRequest extends JsonObject {
  memberAccountId: AWSAccountId;
}

export interface DisassociateMemberAccountRequest extends JsonObject {
  memberAccountId: AWSAccountId;
}

export interface AssociateS3ResourcesRequest extends JsonObject {
  memberAccountId?: AWSAccountId;
  s3Resources: S3ResourceClassification[];
}

export interface AssociateS3ResourcesResult extends JsonObject {
  failedS3Resources?: FailedS3Resource[];
}

export interface DisassociateS3ResourcesRequest extends JsonObject {
  memberAccountId?: AWSAccountId;
  associatedS3Resources: S3Resource[];
}

export interface DisassociateS3ResourcesResult extends JsonObject {
  failedS3Resources?: FailedS3Resource[];
}

export interface ListMemberAccountsRequest extends JsonObject {
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface ListMemberAccountsResult extends JsonObject {
  memberAccounts?: MemberAccount[];
  nextToken?: NextToken;
}

export interface ListS3ResourcesRequest extends JsonObject {
  memberAccountId?: AWSAccountId;
  nextToken?: NextToken;
  maxResults?: MaxResults;
}

export interface ListS3ResourcesResult extends JsonObject {
  s3Resources?: S3ResourceClassification[];
  nextToken?: NextToken;
}

export interface UpdateS3ResourcesRequest extends JsonObject {
  memberAccountId?: AWSAccountId;
  s3ResourcesUpdate: S3ResourceClassificationUpdate[];
}

export interface UpdateS3ResourcesResult extends JsonObject {
  failedS3Resources?: FailedS3Resource[];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=MacieService.AssociateMemberAccount",
    operationId: "AssociateMemberAccount",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MacieService.AssociateS3Resources",
    operationId: "AssociateS3Resources",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MacieService.DisassociateMemberAccount",
    operationId: "DisassociateMemberAccount",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MacieService.DisassociateS3Resources",
    operationId: "DisassociateS3Resources",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MacieService.ListMemberAccounts",
    operationId: "ListMemberAccounts",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MacieService.ListS3Resources",
    operationId: "ListS3Resources",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=MacieService.UpdateS3Resources",
    operationId: "UpdateS3Resources",
  },
] as const satisfies readonly EndpointSpec[];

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
 * Client for the Amazon Macie Classic API.
 *
 * Transport concerns (timeouts, abort signals, retries with backoff) live in
 * one place so each endpoint method stays a thin, typed wrapper.
 */
export class MacieClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MacieClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://macie.${region}.amazonaws.com`).replace(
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
        throw new MacieApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MacieApiError) {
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

  /** Associates a specified account with Macie Classic as a member account. */
  async associateMemberAccount(
    body: AssociateMemberAccountRequest,
    options?: RequestOptions
  ): Promise<void> {
    await this.request<undefined>(
      "AssociateMemberAccount",
      "/#X-Amz-Target=MacieService.AssociateMemberAccount",
      body,
      options
    );
  }

  /** Associates specified S3 resources with Macie Classic for monitoring. */
  associateS3Resources(
    body: AssociateS3ResourcesRequest,
    options?: RequestOptions
  ): Promise<AssociateS3ResourcesResult> {
    return this.request<AssociateS3ResourcesResult>(
      "AssociateS3Resources",
      "/#X-Amz-Target=MacieService.AssociateS3Resources",
      body,
      options
    );
  }

  /** Removes the specified member account from Macie Classic. */
  async disassociateMemberAccount(
    body: DisassociateMemberAccountRequest,
    options?: RequestOptions
  ): Promise<void> {
    await this.request<undefined>(
      "DisassociateMemberAccount",
      "/#X-Amz-Target=MacieService.DisassociateMemberAccount",
      body,
      options
    );
  }

  /** Removes specified S3 resources from being monitored by Macie Classic. */
  disassociateS3Resources(
    body: DisassociateS3ResourcesRequest,
    options?: RequestOptions
  ): Promise<DisassociateS3ResourcesResult> {
    return this.request<DisassociateS3ResourcesResult>(
      "DisassociateS3Resources",
      "/#X-Amz-Target=MacieService.DisassociateS3Resources",
      body,
      options
    );
  }

  /** Lists all Macie Classic member accounts for the administrator account. */
  listMemberAccounts(
    body: ListMemberAccountsRequest = {},
    options?: RequestOptions
  ): Promise<ListMemberAccountsResult> {
    const path = appendQuery("/#X-Amz-Target=MacieService.ListMemberAccounts", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListMemberAccountsResult>("ListMemberAccounts", path, body, options);
  }

  /** Lists all the S3 resources associated with Macie Classic. */
  listS3Resources(
    body: ListS3ResourcesRequest = {},
    options?: RequestOptions
  ): Promise<ListS3ResourcesResult> {
    const path = appendQuery("/#X-Amz-Target=MacieService.ListS3Resources", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListS3ResourcesResult>("ListS3Resources", path, body, options);
  }

  /** Updates the classification types for the specified S3 resources. */
  updateS3Resources(
    body: UpdateS3ResourcesRequest,
    options?: RequestOptions
  ): Promise<UpdateS3ResourcesResult> {
    return this.request<UpdateS3ResourcesResult>(
      "UpdateS3Resources",
      "/#X-Amz-Target=MacieService.UpdateS3Resources",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MacieClientConfig = {}): MacieClient {
  return new MacieClient(config);
}
