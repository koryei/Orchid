/**
 * Zero-dependency TypeScript SDK for the Amazon WorkMail Message Flow API
 * (2019-05-01).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is described by {@link SDK_ENDPOINTS} and matches the OpenAPI
 * document at
 * `specs/valid/apisguru-apis-amazonaws.com-workmailmessageflow-2019-05-01-openapi.json`.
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

/** Configuration for {@link WorkMailMessageFlowClient}. */
export interface WorkMailMessageFlowClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class WorkMailMessageFlowApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "WorkMailMessageFlowApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "workmailmessageflow";
export const DEFAULT_BASE_URL = `https://${SERVICE_NAME}.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const MESSAGE_ID_PATTERN = /^[a-z0-9-]{1,120}$/;

/** Identifier of an in-transit email message: 1-120 chars of `[a-z0-9-]`. */
export type MessageId = string;
/** Name of the S3 bucket holding the updated MIME content. */
export type S3BucketIdType = string;
/** Key of the S3 object holding the updated MIME content. */
export type S3KeyIdType = string;
/** Optional S3 object version. */
export type S3VersionType = string;
/** Raw MIME content of a message. */
export type MessageContentBlob = string;

/** Amazon S3 object representing updated message content, in MIME format. */
export interface S3Reference {
  bucket: S3BucketIdType;
  key: S3KeyIdType;
  objectVersion?: S3VersionType;
}

/** Provides the MIME content of the updated email message as an S3 object. */
export interface RawMessageContent {
  s3Reference: S3Reference;
}

/** Result of {@link WorkMailMessageFlowClient.getRawMessageContent}. */
export interface GetRawMessageContentResponse {
  messageContent: MessageContentBlob;
}

/** Body of {@link WorkMailMessageFlowClient.putRawMessageContent}. */
export interface PutRawMessageContentRequest {
  content: RawMessageContent;
}

/** Empty success payload for `PutRawMessageContent`. */
export interface PutRawMessageContentResponse extends JsonObject {}

/** Raised when the message identifier does not exist. */
export interface ResourceNotFoundException extends JsonObject {
  message?: string;
}

/** Raised when the S3 content location cannot be read. */
export interface InvalidContentLocation extends JsonObject {
  message?: string;
}

/** Raised when the message content is rejected. */
export interface MessageRejected extends JsonObject {
  message?: string;
}

/** Raised when the message is frozen and cannot be updated. */
export interface MessageFrozen extends JsonObject {
  message?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "GET",
    path: "/messages/{messageId}",
    operationId: "GetRawMessageContent",
  },
  {
    method: "POST",
    path: "/messages/{messageId}",
    operationId: "PutRawMessageContent",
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
 * Validates and encodes a message identifier for use in a URL path segment.
 *
 * @throws Error when the identifier violates the documented pattern.
 */
export function encodeMessageId(messageId: MessageId): string {
  if (typeof messageId !== "string" || !MESSAGE_ID_PATTERN.test(messageId)) {
    throw new Error(`Invalid messageId: expected 1-120 characters of [a-z0-9-]`);
  }
  return encodeURIComponent(messageId);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin.
 *
 * @throws Error when the resolved URL is not on the base origin.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/**
 * Client for the Amazon WorkMail Message Flow API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class WorkMailMessageFlowClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: WorkMailMessageFlowClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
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
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new WorkMailMessageFlowApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof WorkMailMessageFlowApiError) {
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
   * Retrieves the raw content of an in-transit email message, in MIME format.
   *
   * Non-JSON responses (a bare MIME payload) are wrapped as
   * `{ messageContent }` so the return shape stays stable.
   */
  async getRawMessageContent(
    messageId: MessageId,
    options?: RequestOptions
  ): Promise<GetRawMessageContentResponse> {
    const result = await this.request<unknown>(
      "GetRawMessageContent",
      "GET",
      `/messages/${encodeMessageId(messageId)}`,
      undefined,
      options
    );
    if (typeof result === "string") {
      return { messageContent: result };
    }
    if (result !== null && typeof result === "object" && "messageContent" in result) {
      return result as GetRawMessageContentResponse;
    }
    return { messageContent: "" };
  }

  /** Updates the raw content of an in-transit email message, in MIME format. */
  putRawMessageContent(
    messageId: MessageId,
    body: PutRawMessageContentRequest,
    options?: RequestOptions
  ): Promise<PutRawMessageContentResponse> {
    return this.request<PutRawMessageContentResponse>(
      "PutRawMessageContent",
      "POST",
      `/messages/${encodeMessageId(messageId)}`,
      body as unknown as JsonObject,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: WorkMailMessageFlowClientConfig = {}
): WorkMailMessageFlowClient {
  return new WorkMailMessageFlowClient(config);
}
