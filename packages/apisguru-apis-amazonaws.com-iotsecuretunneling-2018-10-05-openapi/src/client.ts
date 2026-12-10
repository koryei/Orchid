/**
 * Zero-dependency TypeScript SDK for AWS IoT Secure Tunneling (2018-10-05).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose `X-Amz-Target` header
 * selects the operation, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-iotsecuretunneling-2018-10-05-openapi.json`.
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

/** Configuration for {@link IotSecureTunnelingClient}. */
export interface IotSecureTunnelingClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class IotSecureTunnelingApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IotSecureTunnelingApiError";
    this.status = status;
    this.body = body;
  }
}

export const SERVICE_TARGET = "IoTSecuredTunneling";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://api.tunneling.iot.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Unique tunnel identifier. */
export type TunnelId = string;
/** Amazon Resource Name of a tunnel or tagged resource. */
export type TunnelArn = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Maximum number of results returned by a list call. */
export type MaxResults = number;
/** Human readable tunnel description. */
export type Description = string;
/** IoT thing name of the destination device. */
export type ThingName = string;
/** Service name understood by the destination local proxy. */
export type Service = string;
/** ISO-8601 timestamp. */
export type DateType = string;

/** Which client side the rotated token is for. */
export type ClientMode = "SOURCE" | "DESTINATION" | "ALL";

/** Connection status of one tunnel side. */
export type ConnectionStatus = "CONNECTED" | "DISCONNECTED";

/** Status of a tunnel. */
export type TunnelStatus = "OPEN" | "CLOSED";

/** A key/value pair attached to a tunnel resource. */
export interface Tag {
  key: string;
  value: string;
}

/** The destination configuration of a tunnel. */
export interface DestinationConfig {
  thingName?: ThingName;
  services: Service[];
}

/** Timeout configuration of a tunnel. */
export interface TimeoutConfig {
  maxLifetimeTimeoutMinutes?: number;
}

/** The state of a connection. */
export interface ConnectionState {
  status?: ConnectionStatus;
  lastUpdatedAt?: DateType;
}

/** A connection between a source computer and a destination device. */
export interface Tunnel {
  tunnelId?: TunnelId;
  tunnelArn?: TunnelArn;
  status?: TunnelStatus;
  sourceConnectionState?: ConnectionState;
  destinationConnectionState?: ConnectionState;
  description?: Description;
  destinationConfig?: DestinationConfig;
  timeoutConfig?: TimeoutConfig;
  tags?: Tag[];
  createdAt?: DateType;
  lastUpdatedAt?: DateType;
}

/** Information about a tunnel. */
export interface TunnelSummary {
  tunnelId?: TunnelId;
  tunnelArn?: TunnelArn;
  status?: TunnelStatus;
  description?: Description;
  createdAt?: DateType;
  lastUpdatedAt?: DateType;
}

export interface CloseTunnelRequest extends JsonObject {
  tunnelId: TunnelId;
  delete?: boolean;
}

export type CloseTunnelResponse = JsonObject;

export interface DescribeTunnelRequest extends JsonObject {
  tunnelId: TunnelId;
}

export interface DescribeTunnelResponse extends JsonObject {
  tunnel?: Tunnel;
}

export interface ListTagsForResourceRequest extends JsonObject {
  resourceArn: TunnelArn;
}

export interface ListTagsForResourceResponse extends JsonObject {
  tags?: Tag[];
}

export interface ListTunnelsRequest extends JsonObject {
  thingName?: ThingName;
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

export interface ListTunnelsResponse extends JsonObject {
  tunnelSummaries?: TunnelSummary[];
  nextToken?: NextToken;
}

export interface OpenTunnelRequest extends JsonObject {
  description?: Description;
  tags?: Tag[];
  destinationConfig?: DestinationConfig;
  timeoutConfig?: TimeoutConfig;
}

export interface OpenTunnelResponse extends JsonObject {
  tunnelId?: TunnelId;
  tunnelArn?: TunnelArn;
  sourceAccessToken?: string;
  destinationAccessToken?: string;
}

export interface RotateTunnelAccessTokenRequest extends JsonObject {
  tunnelId: TunnelId;
  clientMode: ClientMode;
  destinationConfig?: DestinationConfig;
}

export interface RotateTunnelAccessTokenResponse extends JsonObject {
  tunnelArn?: TunnelArn;
  sourceAccessToken?: string;
  destinationAccessToken?: string;
}

export interface TagResourceRequest extends JsonObject {
  resourceArn: TunnelArn;
  tags: Tag[];
}

export type TagResourceResponse = JsonObject;

export interface UntagResourceRequest extends JsonObject {
  resourceArn: TunnelArn;
  tagKeys: string[];
}

export type UntagResourceResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.CloseTunnel",
    operationId: "CloseTunnel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.DescribeTunnel",
    operationId: "DescribeTunnel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.ListTagsForResource",
    operationId: "ListTagsForResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.ListTunnels",
    operationId: "ListTunnels",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.OpenTunnel",
    operationId: "OpenTunnel",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.RotateTunnelAccessToken",
    operationId: "RotateTunnelAccessToken",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.TagResource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/#X-Amz-Target=IoTSecuredTunneling.UntagResource",
    operationId: "UntagResource",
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
 * Client for AWS IoT Secure Tunneling.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class IotSecureTunnelingClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: IotSecureTunnelingClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://api.tunneling.iot.${region}.amazonaws.com`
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new IotSecureTunnelingApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof IotSecureTunnelingApiError) {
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

  /** Closes a tunnel identified by its unique tunnel id. */
  closeTunnel(
    body: CloseTunnelRequest,
    options?: RequestOptions
  ): Promise<CloseTunnelResponse> {
    return this.request<CloseTunnelResponse>(
      "CloseTunnel",
      "/#X-Amz-Target=IoTSecuredTunneling.CloseTunnel",
      body,
      options
    );
  }

  /** Gets information about a tunnel identified by its unique tunnel id. */
  describeTunnel(
    body: DescribeTunnelRequest,
    options?: RequestOptions
  ): Promise<DescribeTunnelResponse> {
    return this.request<DescribeTunnelResponse>(
      "DescribeTunnel",
      "/#X-Amz-Target=IoTSecuredTunneling.DescribeTunnel",
      body,
      options
    );
  }

  /** Lists the tags for the specified resource. */
  listTagsForResource(
    body: ListTagsForResourceRequest,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "/#X-Amz-Target=IoTSecuredTunneling.ListTagsForResource",
      body,
      options
    );
  }

  /** Lists all tunnels for an account, newest first. */
  listTunnels(
    body: ListTunnelsRequest = {},
    options?: RequestOptions
  ): Promise<ListTunnelsResponse> {
    const path = appendQuery("/#X-Amz-Target=IoTSecuredTunneling.ListTunnels", {
      maxResults: body.maxResults,
      nextToken: body.nextToken,
    });
    return this.request<ListTunnelsResponse>("ListTunnels", path, body, options);
  }

  /** Creates a new tunnel and returns client access tokens for both sides. */
  openTunnel(
    body: OpenTunnelRequest = {},
    options?: RequestOptions
  ): Promise<OpenTunnelResponse> {
    return this.request<OpenTunnelResponse>(
      "OpenTunnel",
      "/#X-Amz-Target=IoTSecuredTunneling.OpenTunnel",
      body,
      options
    );
  }

  /** Revokes the current client access token and returns a new one. */
  rotateTunnelAccessToken(
    body: RotateTunnelAccessTokenRequest,
    options?: RequestOptions
  ): Promise<RotateTunnelAccessTokenResponse> {
    return this.request<RotateTunnelAccessTokenResponse>(
      "RotateTunnelAccessToken",
      "/#X-Amz-Target=IoTSecuredTunneling.RotateTunnelAccessToken",
      body,
      options
    );
  }

  /** Adds tags to a resource. */
  tagResource(
    body: TagResourceRequest,
    options?: RequestOptions
  ): Promise<TagResourceResponse> {
    return this.request<TagResourceResponse>(
      "TagResource",
      "/#X-Amz-Target=IoTSecuredTunneling.TagResource",
      body,
      options
    );
  }

  /** Removes tags from a resource. */
  untagResource(
    body: UntagResourceRequest,
    options?: RequestOptions
  ): Promise<UntagResourceResponse> {
    return this.request<UntagResourceResponse>(
      "UntagResource",
      "/#X-Amz-Target=IoTSecuredTunneling.UntagResource",
      body,
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: IotSecureTunnelingClientConfig = {}
): IotSecureTunnelingClient {
  return new IotSecureTunnelingClient(config);
}
