/**
 * Zero-dependency TypeScript SDK for Amazon Kinesis Video Signaling Channels
 * (2019-12-04).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Every
 * operation is a JSON POST to a fixed REST path, matching the OpenAPI document
 * at
 * `specs/valid/apisguru-apis-amazonaws.com-kinesis-video-signaling-2019-12-04-openapi.json`.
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

/** Configuration for {@link KinesisVideoSignalingClient}. */
export interface KinesisVideoSignalingClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class KinesisVideoSignalingApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "KinesisVideoSignalingApiError";
    this.status = status;
    this.body = body;
  }
}

export const SERVICE_NAME = "kinesisvideo";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://kinesisvideo.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Resource Name of a signaling channel. */
export type ResourceARN = string;
/** Unique identifier for a viewer, bounded to the signaling channel. */
export type ClientId = string;
/** Optional user ID associated with TURN credentials. */
export type Username = string;
/** Password for the ICE server. */
export type Password = string;
/** Base64-encoded SDP offer or answer payload. */
export type MessagePayload = string;
/** One TURN URI. */
export type Uri = string;

/** The only supported service value for ICE server configuration. */
export type IceServerService = "TURN";

/** A single ICE server entry returned by GetIceServerConfig. */
export interface IceServer {
  /** TURN URIs reachable for this connection. */
  Uris?: Uri[];
  /** Username used to log in to the ICE server. */
  Username?: Username;
  /** Password used to log in to the ICE server. */
  Password?: Password;
  /** Seconds during which the username and password stay valid. */
  Ttl?: number;
}

/** Request body for GetIceServerConfig. */
export interface GetIceServerConfigRequest extends JsonObject {
  /** ARN of the signaling channel used for the peer-to-peer connection. */
  ChannelARN: ResourceARN;
  /** Unique identifier for the viewer within the signaling channel. */
  ClientId?: ClientId;
  /** Desired service; `TURN` is currently the only valid value. */
  Service?: IceServerService;
  /** Optional user ID to associate with the credentials. */
  Username?: Username;
}

/** Response body for GetIceServerConfig. */
export interface GetIceServerConfigResponse extends JsonObject {
  /** The list of ICE server information objects. */
  IceServerList?: IceServer[];
}

/** Request body for SendAlexaOfferToMaster. */
export interface SendAlexaOfferToMasterRequest extends JsonObject {
  /** ARN of the signaling channel shared by Alexa and the master peer. */
  ChannelARN: ResourceARN;
  /** Unique identifier of the sender client. */
  SenderClientId: ClientId;
  /** Base64-encoded SDP offer content. */
  MessagePayload: MessagePayload;
}

/** Response body for SendAlexaOfferToMaster. */
export interface SendAlexaOfferToMasterResponse extends JsonObject {
  /** Base64-encoded SDP answer content. */
  Answer?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/v1/get-ice-server-config",
    operationId: "GetIceServerConfig",
  },
  {
    method: "POST",
    path: "/v1/send-alexa-offer-to-master",
    operationId: "SendAlexaOfferToMaster",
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
 * Client for Amazon Kinesis Video Signaling Channels.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class KinesisVideoSignalingClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: KinesisVideoSignalingClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `${DEFAULT_BASE_URL.replace(DEFAULT_REGION, region)}`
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
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new KinesisVideoSignalingApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof KinesisVideoSignalingApiError) {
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
   * Gets the ICE server configuration (URIs, username, password) used to set
   * up the WebRTC connection and authenticate against the TURN relay.
   */
  getIceServerConfig(
    body: GetIceServerConfigRequest,
    options?: RequestOptions
  ): Promise<GetIceServerConfigResponse> {
    return this.request<GetIceServerConfigResponse>(
      "GetIceServerConfig",
      "/v1/get-ice-server-config",
      body,
      options
    );
  }

  /**
   * Sends the Alexa SDP offer to the master peer and returns the master's SDP
   * answer, enabling WebRTC connections with Alexa display devices.
   */
  sendAlexaOfferToMaster(
    body: SendAlexaOfferToMasterRequest,
    options?: RequestOptions
  ): Promise<SendAlexaOfferToMasterResponse> {
    return this.request<SendAlexaOfferToMasterResponse>(
      "SendAlexaOfferToMaster",
      "/v1/send-alexa-offer-to-master",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: KinesisVideoSignalingClientConfig = {}
): KinesisVideoSignalingClient {
  return new KinesisVideoSignalingClient(config);
}
