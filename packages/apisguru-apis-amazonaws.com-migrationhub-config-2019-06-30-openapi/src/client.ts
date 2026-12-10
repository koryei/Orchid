/**
 * Zero-dependency TypeScript SDK for the AWS Migration Hub Config API
 * (2019-06-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation via the `X-Amz-Target` header, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-migrationhub-config-2019-06-30-openapi.json`.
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

/** Configuration for {@link MigrationHubConfigClient}. */
export interface MigrationHubConfigClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MigrationHubConfigApiError extends Error {
  readonly status: number;
  readonly code: string | undefined;
  readonly body: unknown;

  constructor(message: string, status: number, code: string | undefined, body: unknown) {
    super(message);
    this.name = "MigrationHubConfigApiError";
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://migrationhub-config.${DEFAULT_REGION}.amazonaws.com`;
/** AWS JSON protocol target prefix for this service. */
export const SERVICE_TARGET = "AWSMigrationHubMultiAccountService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Unique identifier of a home region control, e.g. `hrc-1234567890ab`. */
export type ControlId = string;
/** AWS region name, e.g. `us-west-2`. */
export type HomeRegion = string;
/** 12-character account identifier. */
export type TargetId = string;
/** Pagination token. */
export type Token = string;
/** Target type is always `ACCOUNT`. */
export type TargetType = "ACCOUNT";
/** Maximum number of filtering results per page, between 1 and 100. */
export type DescribeHomeRegionControlsMaxResults = number;

/** The account to which a home region control applies. */
export interface Target {
  Type: TargetType;
  Id?: TargetId;
}

/** A home region control for an account. */
export interface HomeRegionControl {
  ControlId?: ControlId;
  HomeRegion?: HomeRegion;
  Target?: Target;
  RequestedTime?: string;
}

export interface CreateHomeRegionControlRequest extends JsonObject {
  HomeRegion: HomeRegion;
  Target: Target;
  DryRun?: boolean;
}

export interface CreateHomeRegionControlResult extends JsonObject {
  HomeRegionControl?: HomeRegionControl;
}

export interface DescribeHomeRegionControlsRequest extends JsonObject {
  ControlId?: ControlId;
  HomeRegion?: HomeRegion;
  Target?: Target;
  MaxResults?: DescribeHomeRegionControlsMaxResults;
  NextToken?: Token;
}

export interface DescribeHomeRegionControlsResult extends JsonObject {
  HomeRegionControls?: HomeRegionControl[];
  NextToken?: Token;
}

export interface GetHomeRegionRequest extends JsonObject {}

export interface GetHomeRegionResult extends JsonObject {
  HomeRegion?: HomeRegion;
}

/**
 * Canonical operation id to OpenAPI path map. The paths are the literal keys of
 * the OpenAPI `paths` object, including the `X-Amz-Target` selector fragment.
 */
export const OPERATION_PATHS = {
  CreateHomeRegionControl: "/#X-Amz-Target=AWSMigrationHubMultiAccountService.CreateHomeRegionControl",
  DescribeHomeRegionControls:
    "/#X-Amz-Target=AWSMigrationHubMultiAccountService.DescribeHomeRegionControls",
  GetHomeRegion: "/#X-Amz-Target=AWSMigrationHubMultiAccountService.GetHomeRegion",
} as const;

/** Operation ids supported by this SDK. */
export type OperationId = keyof typeof OPERATION_PATHS;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = Object.entries(OPERATION_PATHS).map(
  ([operationId, path]) => ({ method: "POST", path, operationId })
);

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

function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object") {
    const record = body as Record<string, unknown>;
    const raw = record.__type ?? record.code ?? record.Code;
    if (typeof raw === "string") {
      const hash = raw.indexOf("#");
      return hash < 0 ? raw : raw.slice(hash + 1);
    }
  }
  return undefined;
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
 * Client for the AWS Migration Hub Config API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class MigrationHubConfigClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MigrationHubConfigClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://migrationhub-config.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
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
    operationId: OperationId,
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
        headers.set("X-Amz-Target", `${SERVICE_TARGET}.${operationId}`);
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
        const code = errorCode(parsed);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new MigrationHubConfigApiError(
          `HTTP ${response.status} for ${operationId}${code === undefined ? "" : ` (${code})`}`,
          response.status,
          code,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MigrationHubConfigApiError) {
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
   * Sets up the home region for the calling account only. Write actions must be
   * issued from the home region.
   */
  createHomeRegionControl(
    body: CreateHomeRegionControlRequest,
    options?: RequestOptions
  ): Promise<CreateHomeRegionControlResult> {
    return this.request(
      "CreateHomeRegionControl",
      OPERATION_PATHS.CreateHomeRegionControl,
      body,
      options
    );
  }

  /**
   * Lists home region controls, filterable by `ControlId` and `HomeRegion`.
   * Pagination parameters are mirrored into the query string.
   */
  describeHomeRegionControls(
    body: DescribeHomeRegionControlsRequest = {},
    options?: RequestOptions
  ): Promise<DescribeHomeRegionControlsResult> {
    const path = appendQuery(OPERATION_PATHS.DescribeHomeRegionControls, {
      MaxResults: body.MaxResults,
      NextToken: body.NextToken,
    });
    return this.request("DescribeHomeRegionControls", path, body, options);
  }

  /** Returns the calling account's home region, if configured. */
  getHomeRegion(
    body: GetHomeRegionRequest = {},
    options?: RequestOptions
  ): Promise<GetHomeRegionResult> {
    return this.request("GetHomeRegion", OPERATION_PATHS.GetHomeRegion, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: MigrationHubConfigClientConfig = {}
): MigrationHubConfigClient {
  return new MigrationHubConfigClient(config);
}
