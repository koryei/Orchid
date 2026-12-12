/**
 * Table-driven AWS JSON transport for the Amazon Lookout for Equipment SDK.
 *
 * Every operation is one row of the endpoint manifest; the transport, the
 * retry policy and the origin lock are generic, so a package only declares its
 * service target and its rows.
 */
import {
  SingleFlightToken,
  assertSafeBaseUrl,
  assertSafeHeader,
  assertSafePayload,
  redactSecrets,
  redactValue,
} from "./security";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form request payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Any value decoded from a JSON response body. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | JsonValue[]
  | { [key: string]: JsonValue };

/**
 * Decoded JSON response envelope of an AWS JSON operation.
 *
 * AWS JSON responses are free-form documents, so the envelope is indexable;
 * the fields named below are the ones every operation of the service shares,
 * which keeps call sites typed without one interface per endpoint.
 */
export interface ApiResponse {
  [key: string]: JsonValue;
  Status?: string;
  NextToken?: string;
  DatasetArn?: string;
  JobId?: string;
  LabelGroupName?: string;
  InferenceSchedulerArn?: string;
  ActiveModelVersion?: number;
  Tags?: Array<Record<string, JsonValue>>;
  DatasetSummaries?: Array<Record<string, JsonValue>>;
  ModelSummaries?: Array<Record<string, JsonValue>>;
  InferenceSchedulerSummaries?: Array<Record<string, JsonValue>>;
  LabelSummaries?: Array<Record<string, JsonValue>>;
  ModelVersionSummaries?: Array<Record<string, JsonValue>>;
  DataIngestionJobSummaries?: Array<Record<string, JsonValue>>;
  SensorStatisticsSummaries?: Array<Record<string, JsonValue>>;
  InferenceEventSummaries?: Array<Record<string, JsonValue>>;
  InferenceExecutionSummaries?: Array<Record<string, JsonValue>>;
  LabelGroupSummaries?: Array<Record<string, JsonValue>>;
}

/** Shape of one entry of the endpoint manifest. */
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

/** Configuration of the generated client. */
export interface LookoutEquipmentClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  /**
   * Supplies a short-lived credential (for example an STS session token).
   * Concurrent requests share a single in-flight refresh so a token can never
   * be refreshed twice in parallel.
   */
  tokenProvider?: () => string | Promise<string>;
}

/** Error thrown for every non-2xx response. */
export class LookoutEquipmentApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(redactSecrets(message));
    this.name = "LookoutEquipmentApiError";
    this.status = status;
    this.body = redactValue(body);
  }
}

/** Service settings of one AWS JSON API. */
export interface AwsJsonServiceConfig {
  readonly region: string;
  readonly endpointHost: (region: string) => string;
  readonly targetPrefix: string;
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://lookoutequipment.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "AWSLookoutEquipmentFrontendService";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** camelCase method name of an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Bounds of the retry policy of one request. */
export interface RetryPolicy {
  readonly maxRetries: number;
  readonly timeoutMs: number;
}

/** Everything one request needs besides the operation and the payload. */
export interface RawRequestContext {
  readonly baseUrl: string;
  readonly headers: ReadonlyArray<readonly [string, string]>;
  readonly fetchImpl: typeof globalThis.fetch;
  readonly policy: RetryPolicy;
  readonly signal: AbortSignal | undefined;
  readonly token: SingleFlightToken | null;
}

/** One endpoint of the manifest. */
export interface EndpointRow {
  readonly operationId: string;
  readonly path: string;
}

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
 * Sends one JSON operation to `<origin>/#X-Amz-Target=<prefix>.<operationId>`,
 * retrying throttling and transient server failures with bounded backoff.
 */
export async function sendJsonRequest(
  context: RawRequestContext,
  targetPrefix: string,
  operationId: string,
  path: string,
  body: JsonObject,
  options?: RequestOptions
): Promise<unknown> {
  assertSafePayload(body);
  const url = resolveSameOrigin(context.baseUrl, path);
  const payload = JSON.stringify(body);
  const external = options?.signal ?? context.signal;
  const extraHeaders = Object.entries(options?.headers ?? {});
  for (const [name, value] of extraHeaders) {
    assertSafeHeader(name, value);
  }

  for (let attempt = 0; attempt <= context.policy.maxRetries; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), context.policy.timeoutMs);
    const onAbort = (): void => controller.abort();
    external?.addEventListener("abort", onAbort);
    try {
      const headers = new Headers();
      for (const [name, value] of context.headers) {
        headers.set(name, value);
      }
      headers.set("X-Amz-Target", `${targetPrefix}.${operationId}`);
      if (context.token !== null) {
        headers.set("X-Amz-Security-Token", await context.token.get());
      }
      for (const [name, value] of extraHeaders) {
        headers.set(name, value);
      }
      const response = await context.fetchImpl(url, {
        method: "POST",
        headers,
        body: payload,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed;
      }
      if (RETRYABLE_STATUS.has(response.status) && attempt < context.policy.maxRetries) {
        await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
        continue;
      }
      throw new LookoutEquipmentApiError(
        `HTTP ${response.status} for ${operationId}`,
        response.status,
        parsed
      );
    } catch (error) {
      if (error instanceof LookoutEquipmentApiError) {
        throw error;
      }
      if (attempt < context.policy.maxRetries) {
        await sleep(backoffMs(attempt, 50, null));
        continue;
      }
      if (error instanceof Error) {
        throw new Error(redactSecrets(`${operationId} request failed: ${error.message}`));
      }
      throw new Error(`${operationId} request failed`);
    } finally {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    }
  }
  throw new LookoutEquipmentApiError(`Request failed for ${operationId}`, 0, undefined);
}
