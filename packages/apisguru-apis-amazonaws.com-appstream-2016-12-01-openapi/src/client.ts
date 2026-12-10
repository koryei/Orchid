/**
 * Zero-dependency TypeScript SDK for the Amazon AppStream 2.0 API
 * (2016-12-01, "PhotonAdminProxyService").
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path carries the
 * operation selector, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-appstream-2016-12-01-openapi.json`.
 */
import { appendQuery, resolveSameOrigin, type QueryValue } from "./url";

/** Loose JSON object shape used for the request and response payloads. */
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
  /** Extra headers merged over the client defaults. */
  headers?: Record<string, string>;
  /** Query string parameters appended to the operation path. */
  query?: Record<string, QueryValue>;
  /** Abort signal for this single request. */
  signal?: AbortSignal;
}

/** Configuration for {@link AppStreamClient}. */
export interface AppStreamClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AppStreamApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AppStreamApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://appstream2.${DEFAULT_REGION}.amazonaws.com`;
export const TARGET_PREFIX = "PhotonAdminProxyService";

/** Builds the OpenAPI path selector for an operation id. */
export function operationPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon AppStream 2.0 API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live here once so each endpoint method stays a thin typed wrapper.
 */
export class AppStreamClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AppStreamClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://appstream2.${region}.amazonaws.com`).replace(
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
  buildUrl(path: string, query?: Record<string, QueryValue>): string {
    const withQuery = query === undefined ? path : appendQuery(path, query);
    return resolveSameOrigin(this.baseUrl, withQuery);
  }

  /**
   * Executes one AppStream operation: JSON POST to the operation selector with
   * the `X-Amz-Target` header, retrying transient failures.
   */
  async call(
    operationId: string,
    body: JsonObject = {},
    options?: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(operationPath(operationId), options?.query);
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
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return (parsed ?? {}) as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new AppStreamApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AppStreamApiError) {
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
}

/** Creates a client with the given configuration. */
export function createClient(config: AppStreamClientConfig = {}): AppStreamClient {
  return new AppStreamClient(config);
}

/**
 * Every operation exposed by the AppStream 2.0 OpenAPI document, in spec order.
 * The OpenAPI path for each is `/#X-Amz-Target=PhotonAdminProxyService.<id>`.
 */
export const OPERATION_IDS = [
  "AssociateAppBlockBuilderAppBlock",
  "AssociateApplicationFleet",
  "AssociateApplicationToEntitlement",
  "AssociateFleet",
  "BatchAssociateUserStack",
  "BatchDisassociateUserStack",
  "CopyImage",
  "CreateAppBlock",
  "CreateAppBlockBuilder",
  "CreateAppBlockBuilderStreamingURL",
  "CreateApplication",
  "CreateDirectoryConfig",
  "CreateEntitlement",
  "CreateFleet",
  "CreateImageBuilder",
  "CreateImageBuilderStreamingURL",
  "CreateStack",
  "CreateStreamingURL",
  "CreateUpdatedImage",
  "CreateUsageReportSubscription",
  "CreateUser",
  "DeleteAppBlock",
  "DeleteAppBlockBuilder",
  "DeleteApplication",
  "DeleteDirectoryConfig",
  "DeleteEntitlement",
  "DeleteFleet",
  "DeleteImage",
  "DeleteImageBuilder",
  "DeleteImagePermissions",
  "DeleteStack",
  "DeleteUsageReportSubscription",
  "DeleteUser",
  "DescribeAppBlockBuilderAppBlockAssociations",
  "DescribeAppBlockBuilders",
  "DescribeAppBlocks",
  "DescribeApplicationFleetAssociations",
  "DescribeApplications",
  "DescribeDirectoryConfigs",
  "DescribeEntitlements",
  "DescribeFleets",
  "DescribeImageBuilders",
  "DescribeImagePermissions",
  "DescribeImages",
  "DescribeSessions",
  "DescribeStacks",
  "DescribeUsageReportSubscriptions",
  "DescribeUserStackAssociations",
  "DescribeUsers",
  "DisableUser",
  "DisassociateAppBlockBuilderAppBlock",
  "DisassociateApplicationFleet",
  "DisassociateApplicationFromEntitlement",
  "DisassociateFleet",
  "EnableUser",
  "ExpireSession",
  "ListAssociatedFleets",
  "ListAssociatedStacks",
  "ListEntitledApplications",
  "ListTagsForResource",
  "StartAppBlockBuilder",
  "StartFleet",
  "StartImageBuilder",
  "StopAppBlockBuilder",
  "StopFleet",
  "StopImageBuilder",
  "TagResource",
  "UntagResource",
  "UpdateAppBlockBuilder",
  "UpdateApplication",
  "UpdateDirectoryConfig",
  "UpdateEntitlement",
  "UpdateFleet",
  "UpdateImagePermissions",
  "UpdateStack",
] as const;

/** Identifier of a single AppStream 2.0 operation. */
export type OperationId = (typeof OPERATION_IDS)[number];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/** Invokes one operation with an optional JSON body. */
export type OperationCall = (
  body?: JsonObject,
  options?: RequestOptions
) => Promise<JsonObject>;

/** Named, typed method for every operation in {@link OPERATION_IDS}. */
export type Operations = { readonly [K in OperationId]: OperationCall };

/**
 * Builds the named operation methods for `client`. Each method is a typed thin
 * wrapper over {@link AppStreamClient.call}.
 */
export function createOperations(client: AppStreamClient): Operations {
  const operations: Partial<Record<OperationId, OperationCall>> = {};
  for (const operationId of OPERATION_IDS) {
    operations[operationId] = (body: JsonObject = {}, options?: RequestOptions) =>
      client.call(operationId, body, options);
  }
  return operations as Operations;
}
