/**
 * Zero-dependency TypeScript SDK for the Ably Platform REST API.
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type ResponseFormat = "json" | "jsonp" | "msgpack" | "html";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export interface ChannelStatus {
  readonly isActive: boolean;
  readonly occupancy?: Occupancy;
}

export interface Occupancy {
  readonly presenceConnections?: number;
  readonly presenceMembers?: number;
  readonly presenceSubscribers?: number;
  readonly publishers?: number;
  readonly subscribers?: number;
}

export interface ChannelDetails {
  readonly channelId: string;
  readonly isGlobalMaster?: boolean;
  readonly region?: string;
  readonly status?: ChannelStatus;
}

export interface Notification {
  readonly body?: string;
  readonly collapseKey?: string;
  readonly icon?: string;
  readonly sound?: string;
  readonly title?: string;
}

export interface Push {
  readonly apns?: { readonly notification?: Notification };
  readonly data?: string;
  readonly fcm?: { readonly notification?: Notification };
  readonly notification?: Notification;
  readonly web?: { readonly notification?: Notification };
}

export interface Extras {
  readonly push?: Push;
}

export interface Message {
  readonly clientId?: string;
  readonly connectionId?: string;
  readonly data?: string;
  readonly encoding?: string;
  readonly extras?: Extras;
  readonly id?: string;
  readonly name?: string;
  readonly timestamp?: number;
}

export type PresenceAction = "ABSENT" | "PRESENT" | "ENTER" | "LEAVE" | "UPDATE";

export interface PresenceMessage {
  readonly action?: PresenceAction;
  readonly clientId?: string;
  readonly connectionId?: string;
  readonly data?: string;
  readonly encoding?: string;
  readonly extras?: Extras;
  readonly id?: string;
  readonly timestamp?: number;
}

export interface Recipient {
  readonly clientId?: string;
  readonly deviceId?: string;
  readonly deviceToken?: string;
  readonly registrationToken?: string;
  readonly transportType?: "apns" | "fcm" | "gcm";
}

export interface DeviceDetails {
  readonly clientId?: string;
  readonly deviceSecret?: string;
  readonly formFactor?: "phone" | "tablet" | "desktop" | "tv" | "watch" | "car" | "embedded";
  readonly id?: string;
  readonly metadata?: { readonly [key: string]: Json };
  readonly platform?: "ios" | "android";
  readonly "push.recipient"?: Recipient;
  readonly "push.state"?: "Active" | "Failing" | "Failed";
}

export interface TokenRequest {
  readonly capability: Json;
  readonly clientId?: string;
  readonly keyName: string;
  readonly nonce: string;
  readonly timestamp: number;
}

export interface SignedTokenRequest extends TokenRequest {
  readonly mac: string;
}

export interface TokenDetails {
  readonly capability?: string;
  readonly expires?: number;
  readonly issued?: number;
  readonly keyName?: string;
  readonly token?: string;
}

export interface ErrorResponse {
  readonly code?: number;
  readonly href?: string;
  readonly message?: string;
  readonly serverId?: string;
  readonly statusCode?: number;
}

export interface MessagePublishResponse {
  readonly channel?: string;
  readonly messageId?: string;
}

export interface PushPublishRequest {
  readonly recipient: Recipient;
  readonly push?: Push;
}

export interface ChannelSubscriptionRequest {
  readonly channel: string;
  readonly deviceId?: string;
  readonly clientId?: string;
}

export type StatsResponse = { readonly [key: string]: Json };

export type QueryValue = string | number | boolean | undefined | null;
export type QueryParams = { readonly [key: string]: QueryValue };

export interface ChannelListQuery {
  readonly limit?: number;
  readonly prefix?: string;
  readonly by?: "value" | "id";
}

export interface HistoryQuery {
  readonly start?: string;
  readonly limit?: number;
  readonly end?: string;
  readonly direction?: "forwards" | "backwards";
}

export interface StatsQuery extends HistoryQuery {
  readonly unit?: "minute" | "hour" | "day" | "month";
}

export interface PresenceQuery {
  readonly clientId?: string;
  readonly connectionId?: string;
  readonly limit?: number;
}

export interface PushSubscriptionQuery {
  readonly channel?: string;
  readonly deviceId?: string;
  readonly clientId?: string;
  readonly limit?: number;
}

export interface DeviceQuery {
  readonly deviceId?: string;
  readonly clientId?: string;
  readonly limit?: number;
}

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly token?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly version?: string;
  readonly format?: ResponseFormat;
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://rest.ably.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.length === 0 || value.includes("..") || value.includes("/") || value.includes("\\") || UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/channels", operationId: "getMetadataOfAllChannels" },
  { method: "GET", path: "/channels/{channel_id}", operationId: "getMetadataOfChannel" },
  { method: "GET", path: "/channels/{channel_id}/messages", operationId: "getMessagesByChannel" },
  { method: "POST", path: "/channels/{channel_id}/messages", operationId: "publishMessagesToChannel" },
  { method: "GET", path: "/channels/{channel_id}/presence", operationId: "getPresenceOfChannel" },
  { method: "GET", path: "/channels/{channel_id}/presence/history", operationId: "getPresenceHistoryOfChannel" },
  { method: "POST", path: "/keys/{keyName}/requestToken", operationId: "requestAccessToken" },
  { method: "DELETE", path: "/push/channelSubscriptions", operationId: "deletePushDeviceDetails" },
  { method: "GET", path: "/push/channelSubscriptions", operationId: "getPushSubscriptionsOnChannels" },
  { method: "POST", path: "/push/channelSubscriptions", operationId: "subscribePushDeviceToChannel" },
  { method: "GET", path: "/push/channels", operationId: "getChannelsWithPushSubscribers" },
  { method: "DELETE", path: "/push/deviceRegistrations", operationId: "unregisterAllPushDevices" },
  { method: "GET", path: "/push/deviceRegistrations", operationId: "getRegisteredPushDevices" },
  { method: "POST", path: "/push/deviceRegistrations", operationId: "registerPushDevice" },
  { method: "DELETE", path: "/push/deviceRegistrations/{device_id}", operationId: "unregisterPushDevice" },
  { method: "GET", path: "/push/deviceRegistrations/{device_id}", operationId: "getPushDeviceDetails" },
  { method: "PATCH", path: "/push/deviceRegistrations/{device_id}", operationId: "patchPushDeviceDetails" },
  { method: "PUT", path: "/push/deviceRegistrations/{device_id}", operationId: "putPushDeviceDetails" },
  { method: "GET", path: "/push/deviceRegistrations/{device_id}/resetUpdateToken", operationId: "updatePushDeviceDetails" },
  { method: "POST", path: "/push/publish", operationId: "publishPushNotificationToDevices" },
  { method: "GET", path: "/stats", operationId: "getStats" },
  { method: "GET", path: "/time", operationId: "getTime" },
];

export class AblyPlatformClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly format: ResponseFormat | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.format = config.format;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.version) headers["X-Ably-Version"] = assertSafeHeader("X-Ably-Version", config.version);
    if (config.apiKey) headers.Authorization = `Basic ${encodeBase64(config.apiKey)}`;
    else if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const query: QueryParams | undefined = this.format
      ? { ...options?.query, format: this.format }
      : options?.query;
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`Ably request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  getMetadataOfAllChannels(params?: ChannelListQuery): Promise<ChannelDetails[] | string[]> {
    return this.request<ChannelDetails[] | string[]>("GET", "/channels", undefined, {
      query: { limit: params?.limit, prefix: params?.prefix, by: params?.by },
    });
  }

  getMetadataOfChannel(channelId: string): Promise<ChannelDetails> {
    return this.request<ChannelDetails>("GET", "/channels/{channel_id}", { channel_id: channelId });
  }

  getMessagesByChannel(channelId: string, params?: HistoryQuery): Promise<Message[]> {
    return this.request<Message[]>("GET", "/channels/{channel_id}/messages", { channel_id: channelId }, {
      query: { start: params?.start, limit: params?.limit, end: params?.end, direction: params?.direction },
    });
  }

  publishMessagesToChannel(channelId: string, message: Message): Promise<MessagePublishResponse> {
    return this.request<MessagePublishResponse>("POST", "/channels/{channel_id}/messages", { channel_id: channelId }, {
      body: message,
    });
  }

  getPresenceOfChannel(channelId: string, params?: PresenceQuery): Promise<PresenceMessage[]> {
    return this.request<PresenceMessage[]>("GET", "/channels/{channel_id}/presence", { channel_id: channelId }, {
      query: { clientId: params?.clientId, connectionId: params?.connectionId, limit: params?.limit },
    });
  }

  getPresenceHistoryOfChannel(channelId: string, params?: HistoryQuery): Promise<PresenceMessage[]> {
    return this.request<PresenceMessage[]>(
      "GET",
      "/channels/{channel_id}/presence/history",
      { channel_id: channelId },
      { query: { start: params?.start, limit: params?.limit, end: params?.end, direction: params?.direction } }
    );
  }

  requestAccessToken(keyName: string, tokenRequest: TokenRequest | SignedTokenRequest): Promise<TokenDetails> {
    return this.request<TokenDetails>("POST", "/keys/{keyName}/requestToken", { keyName }, {
      body: tokenRequest,
    });
  }

  deletePushDeviceDetails(params?: Omit<PushSubscriptionQuery, "limit">): Promise<void> {
    return this.request<void>("DELETE", "/push/channelSubscriptions", undefined, {
      query: { channel: params?.channel, deviceId: params?.deviceId, clientId: params?.clientId },
    });
  }

  getPushSubscriptionsOnChannels(params?: PushSubscriptionQuery): Promise<DeviceDetails> {
    return this.request<DeviceDetails>("GET", "/push/channelSubscriptions", undefined, {
      query: { channel: params?.channel, deviceId: params?.deviceId, clientId: params?.clientId, limit: params?.limit },
    });
  }

  subscribePushDeviceToChannel(subscription: ChannelSubscriptionRequest): Promise<void> {
    return this.request<void>("POST", "/push/channelSubscriptions", undefined, { body: subscription });
  }

  getChannelsWithPushSubscribers(): Promise<string[]> {
    return this.request<string[]>("GET", "/push/channels");
  }

  unregisterAllPushDevices(params?: Omit<DeviceQuery, "limit">): Promise<void> {
    return this.request<void>("DELETE", "/push/deviceRegistrations", undefined, {
      query: { deviceId: params?.deviceId, clientId: params?.clientId },
    });
  }

  getRegisteredPushDevices(params?: DeviceQuery): Promise<DeviceDetails> {
    return this.request<DeviceDetails>("GET", "/push/deviceRegistrations", undefined, {
      query: { deviceId: params?.deviceId, clientId: params?.clientId, limit: params?.limit },
    });
  }

  registerPushDevice(device: DeviceDetails): Promise<DeviceDetails> {
    return this.request<DeviceDetails>("POST", "/push/deviceRegistrations", undefined, { body: device });
  }

  unregisterPushDevice(deviceId: string): Promise<void> {
    return this.request<void>("DELETE", "/push/deviceRegistrations/{device_id}", { device_id: deviceId });
  }

  getPushDeviceDetails(deviceId: string): Promise<DeviceDetails> {
    return this.request<DeviceDetails>("GET", "/push/deviceRegistrations/{device_id}", { device_id: deviceId });
  }

  patchPushDeviceDetails(deviceId: string, device: DeviceDetails): Promise<DeviceDetails> {
    return this.request<DeviceDetails>("PATCH", "/push/deviceRegistrations/{device_id}", { device_id: deviceId }, {
      body: device,
    });
  }

  putPushDeviceDetails(deviceId: string, device: DeviceDetails): Promise<DeviceDetails> {
    return this.request<DeviceDetails>("PUT", "/push/deviceRegistrations/{device_id}", { device_id: deviceId }, {
      body: device,
    });
  }

  updatePushDeviceDetails(deviceId: string): Promise<DeviceDetails> {
    return this.request<DeviceDetails>(
      "GET",
      "/push/deviceRegistrations/{device_id}/resetUpdateToken",
      { device_id: deviceId }
    );
  }

  publishPushNotificationToDevices(payload: PushPublishRequest): Promise<void> {
    return this.request<void>("POST", "/push/publish", undefined, { body: payload });
  }

  getStats(params?: StatsQuery): Promise<StatsResponse> {
    return this.request<StatsResponse>("GET", "/stats", undefined, {
      query: { start: params?.start, limit: params?.limit, end: params?.end, direction: params?.direction, unit: params?.unit },
    });
  }

  getTime(): Promise<number[]> {
    return this.request<number[]>("GET", "/time");
  }
}

export function createClient(config: ClientConfig = {}): AblyPlatformClient {
  return new AblyPlatformClient(config);
}
