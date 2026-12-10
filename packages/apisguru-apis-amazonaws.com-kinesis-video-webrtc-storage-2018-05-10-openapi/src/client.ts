/**
 * Zero-dependency TypeScript SDK for the Amazon Kinesis Video WebRTC Storage
 * API (2018-05-10).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-kinesis-video-webrtc-storage-2018-05-10-openapi.json`.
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

/** SigV4 signing inputs forwarded as `X-Amz-*` headers when supplied. */
export interface AwsSigningHeaders {
  authorization?: string;
  contentSha256?: string;
  date?: string;
  algorithm?: string;
  credential?: string;
  securityToken?: string;
  signature?: string;
  signedHeaders?: string;
}

/** Configuration for {@link KinesisVideoWebRtcStorageClient}. */
export interface KinesisVideoWebRtcStorageClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  signing?: AwsSigningHeaders;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class KinesisVideoWebRtcStorageApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "KinesisVideoWebRtcStorageApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const SERVICE_NAME = "kinesisvideo";
/** Amazon Resource Name of a signaling channel. */
export const CHANNEL_ARN_PATTERN =
  "^arn:(aws[a-zA-Z-]*):kinesisvideo:[a-z0-9-]+:[0-9]+:[a-z]+/[a-zA-Z0-9_.-]+/[0-9]+$";

/** Default endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://${SERVICE_NAME}.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of the signaling channel to join. */
export type ChannelArn = string;

/** Request payload for {@link KinesisVideoWebRtcStorageClient.joinStorageSession}. */
export interface JoinStorageSessionRequest {
  channelArn: ChannelArn;
}

/** Empty success payload returned by `JoinStorageSession`. */
export interface JoinStorageSessionResponse extends JsonObject {}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/joinStorageSession",
    operationId: "JoinStorageSession",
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

/** Resolves `path` against `baseUrl`, refusing paths that escape the origin. */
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

/** Converts {@link AwsSigningHeaders} into canonical `X-Amz-*` header names. */
export function signingHeadersToRecord(signing: AwsSigningHeaders): Record<string, string> {
  const out: Record<string, string> = {};
  const entries: Array<[keyof AwsSigningHeaders, string]> = [
    ["authorization", "Authorization"],
    ["contentSha256", "X-Amz-Content-Sha256"],
    ["date", "X-Amz-Date"],
    ["algorithm", "X-Amz-Algorithm"],
    ["credential", "X-Amz-Credential"],
    ["securityToken", "X-Amz-Security-Token"],
    ["signature", "X-Amz-Signature"],
    ["signedHeaders", "X-Amz-SignedHeaders"],
  ];
  for (const [key, header] of entries) {
    const value = signing[key];
    if (value !== undefined && value !== "") {
      out[header] = value;
    }
  }
  return out;
}

/**
 * Client for the Amazon Kinesis Video WebRTC Storage API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class KinesisVideoWebRtcStorageClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: KinesisVideoWebRtcStorageClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = {
      Accept: "application/json",
      ...signingHeadersToRecord(config.signing ?? {}),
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
        throw new KinesisVideoWebRtcStorageApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof KinesisVideoWebRtcStorageApiError) {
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
   * Joins the ongoing one way-video and/or multi-way audio WebRTC session as a
   * video producing device for an input channel.
   */
  joinStorageSession(
    input: JoinStorageSessionRequest,
    options?: RequestOptions
  ): Promise<JoinStorageSessionResponse> {
    return this.request<JoinStorageSessionResponse>(
      "JoinStorageSession",
      "POST",
      "/joinStorageSession",
      { channelArn: input.channelArn },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: KinesisVideoWebRtcStorageClientConfig = {}
): KinesisVideoWebRtcStorageClient {
  return new KinesisVideoWebRtcStorageClient(config);
}
