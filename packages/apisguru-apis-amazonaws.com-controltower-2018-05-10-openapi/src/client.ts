/**
 * Zero-dependency TypeScript SDK for the AWS Control Tower API (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST whose path selects the operation, matching the
 * OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-controltower-2018-05-10-openapi.json`.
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

/** Configuration for {@link ControlTowerClient}. */
export interface ControlTowerClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ControlTowerApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(message: string, status: number, body: unknown, operationId: string) {
    super(message);
    this.name = "ControlTowerApiError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

/** Default regional endpoint, matching the `us-east-1` server default. */
export const DEFAULT_BASE_URL = "https://controltower.us-east-1.amazonaws.com";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);

/** ARN of a control (guardrail), e.g. `arn:aws:controltower:us-west-2::control/NAME`. */
export type ControlIdentifier = string;
/** ARN of the target organizational unit. */
export type TargetIdentifier = string;
/** UUID identifying an asynchronous control operation. */
export type OperationIdentifier = string;
/** Generic string alias used by the API. */
export type String_ = string;
/** ISO-8601 timestamp string. */
export type SyntheticTimestamp = string;
/** Page size, an integer between 1 and 100. */
export type MaxResults = number;

export type ControlOperationType = "ENABLE_CONTROL" | "DISABLE_CONTROL";
export type ControlOperationStatus = "SUCCEEDED" | "FAILED" | "IN_PROGRESS";

/** An operation performed by the control. */
export interface ControlOperation extends JsonObject {
  endTime?: SyntheticTimestamp;
  operationType?: ControlOperationType;
  startTime?: SyntheticTimestamp;
  status?: ControlOperationStatus;
  statusMessage?: String_;
}

/** A summary of one enabled control. */
export interface EnabledControlSummary extends JsonObject {
  controlIdentifier?: ControlIdentifier;
}

/** Body of the `DisableControl` operation. */
export interface DisableControlInput extends JsonObject {
  controlIdentifier: ControlIdentifier;
  targetIdentifier: TargetIdentifier;
}

/** Result of the `DisableControl` operation. */
export interface DisableControlOutput extends JsonObject {
  operationIdentifier: OperationIdentifier;
}

/** Body of the `EnableControl` operation. */
export interface EnableControlInput extends JsonObject {
  controlIdentifier: ControlIdentifier;
  targetIdentifier: TargetIdentifier;
}

/** Result of the `EnableControl` operation. */
export interface EnableControlOutput extends JsonObject {
  operationIdentifier: OperationIdentifier;
}

/** Body of the `GetControlOperation` operation. */
export interface GetControlOperationInput extends JsonObject {
  operationIdentifier: OperationIdentifier;
}

/** Result of the `GetControlOperation` operation. */
export interface GetControlOperationOutput extends JsonObject {
  controlOperation: ControlOperation;
}

/** Body of the `ListEnabledControls` operation. */
export interface ListEnabledControlsInput extends JsonObject {
  maxResults?: MaxResults;
  nextToken?: String_;
  targetIdentifier: TargetIdentifier;
}

/** Result of the `ListEnabledControls` operation. */
export interface ListEnabledControlsOutput extends JsonObject {
  enabledControls: EnabledControlSummary[];
  nextToken?: String_;
}

/** Error payload returned with a 480 `ValidationException`. */
export interface ValidationException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 481 `ConflictException`. */
export interface ConflictException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 482 `ServiceQuotaExceededException`. */
export interface ServiceQuotaExceededException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 483 `InternalServerException`. */
export interface InternalServerException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 484 `AccessDeniedException`. */
export interface AccessDeniedException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 485 `ThrottlingException`. */
export interface ThrottlingException extends JsonObject {
  message?: string;
}

/** Error payload returned with a 486 `ResourceNotFoundException`. */
export interface ResourceNotFoundException extends JsonObject {
  message?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/disable-control", operationId: "DisableControl" },
  { method: "POST", path: "/enable-control", operationId: "EnableControl" },
  { method: "POST", path: "/get-control-operation", operationId: "GetControlOperation" },
  { method: "POST", path: "/list-enabled-controls", operationId: "ListEnabledControls" },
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
 * Client for the AWS Control Tower API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ControlTowerClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ControlTowerClientConfig = {}) {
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
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ControlTowerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          operationId
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ControlTowerApiError) {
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

  /** Turns off a control on an organizational unit and starts an async operation. */
  disableControl(
    body: DisableControlInput,
    options?: RequestOptions
  ): Promise<DisableControlOutput> {
    return this.request<DisableControlOutput>("DisableControl", "/disable-control", body, options);
  }

  /** Activates a control on an organizational unit and starts an async operation. */
  enableControl(body: EnableControlInput, options?: RequestOptions): Promise<EnableControlOutput> {
    return this.request<EnableControlOutput>("EnableControl", "/enable-control", body, options);
  }

  /** Returns the status of a particular enable or disable control operation. */
  getControlOperation(
    body: GetControlOperationInput,
    options?: RequestOptions
  ): Promise<GetControlOperationOutput> {
    return this.request<GetControlOperationOutput>(
      "GetControlOperation",
      "/get-control-operation",
      body,
      options
    );
  }

  /** Lists the controls enabled on an organizational unit and its accounts. */
  listEnabledControls(
    body: ListEnabledControlsInput,
    options?: RequestOptions
  ): Promise<ListEnabledControlsOutput> {
    const path = appendQuery("/list-enabled-controls", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListEnabledControlsOutput>(
      "ListEnabledControls",
      path,
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ControlTowerClientConfig = {}
): ControlTowerClient {
  return new ControlTowerClient(config);
}
