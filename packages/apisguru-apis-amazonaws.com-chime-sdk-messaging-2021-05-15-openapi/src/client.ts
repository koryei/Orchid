/**
 * Zero-dependency TypeScript SDK for the Amazon Chime SDK Messaging API
 * (2021-05-15).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON request whose method and path
 * match the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-chime-sdk-messaging-2021-05-15-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Loose JSON object shape used for free-form payloads and responses. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Query string values accepted by every SDK method. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
  query?: QueryParams;
  /** Value for the required `x-amz-chime-bearer` header, when applicable. */
  chimeBearer?: string;
}

/** Configuration for {@link ChimeMessagingClient}. */
export interface ChimeMessagingClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ChimeMessagingApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ChimeMessagingApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://messaging-chime.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Amazon Chime SDK identifier (ARN, UUID or opaque ID). */
export type ChimeArn = string;
/** Identifier of a channel message. */
export type MessageId = string;
/** Identifier of a sub-channel in an elastic channel. */
export type SubChannelId = string;
/** Membership type of a user in a channel. */
export type ChannelMembershipType = "DEFAULT" | "HIDDEN";
/** Channel mode. */
export type ChannelMode = "UNRESTRICTED" | "RESTRICTED";
/** Channel privacy. */
export type ChannelPrivacy = "PUBLIC" | "PRIVATE";
/** Message type. */
export type ChannelMessageType = "STANDARD" | "CONTROL";
/** Message persistence. */
export type ChannelMessagePersistenceType = "PERSISTENT" | "NON_PERSISTENT";
/** Status of a channel message. */
export type ChannelMessageStatus = "SENT" | "PENDING" | "FAILED" | "DENIED";
/** Push notification type. */
export type PushNotificationType = "DEFAULT" | "VOIP";
/** Allow-notification preference. */
export type AllowNotifications = "ALL" | "NONE" | "FILTERED";
/** Streaming data type. */
export type MessagingDataType = "Channel" | "ChannelMessage";
/** Fallback action for a processor. */
export type FallbackAction = "CONTINUE" | "ABORT";
/** Invocation type of a Lambda processor. */
export type InvocationType = "ASYNC";
/** Sort order for message listings. */
export type SortOrder = "ASCENDING" | "DESCENDING";
/** Expiration criterion for a channel. */
export type ExpirationCriterion = "CREATED_TIMESTAMP" | "LAST_MESSAGE_TIMESTAMP";

/** A key-value tag. */
export interface Tag {
  Key: string;
  Value: string;
}

/** Details of a user or bot. */
export interface Identity {
  Arn?: ChimeArn;
  Name?: string;
}

/** Push notification configuration of a message. */
export interface PushNotificationConfiguration {
  Title?: string;
  Body?: string;
  Type?: PushNotificationType;
}

/** A target of a message: a sender, user or bot. */
export interface Target {
  MemberArn?: ChimeArn;
}

/** A message attribute value. */
export interface MessageAttributeValue {
  StringValues?: string[];
}

/** Attributes of a message, used for filtering. */
export type MessageAttributeMap = Record<string, MessageAttributeValue>;

/** Metadata about a Lambda processor. */
export interface LambdaConfiguration {
  ResourceArn: string;
  InvocationType: InvocationType;
}

/** Configuration of a channel-flow processor. */
export interface ProcessorConfiguration {
  Lambda: LambdaConfiguration;
}

/** A processor lambda function in a channel flow. */
export interface Processor {
  Name: string;
  Configuration: ProcessorConfiguration;
  ExecutionOrder: number;
  FallbackAction: FallbackAction;
}

/** Settings that control when a channel is deleted. */
export interface ExpirationSettings {
  ExpirationDays: number;
  ExpirationCriterion: ExpirationCriterion;
}

/** Configuration of an elastic channel. */
export interface ElasticChannelConfiguration {
  MaximumSubChannels: number;
  TargetMembershipsPerSubChannel: number;
  MinimumMembershipPercentage: number;
}

/** Push notification preferences of a member. */
export interface PushNotificationPreferences {
  AllowNotifications: AllowNotifications;
  FilterRule?: string;
}

/** Membership preferences of a member. */
export interface ChannelMembershipPreferences {
  PushNotifications?: PushNotificationPreferences;
}

/** A streaming configuration for Kinesis export. */
export interface StreamingConfiguration {
  DataType: MessagingDataType;
  ResourceArn: ChimeArn;
}

/** A field used to search channels. */
export interface SearchField {
  Key: "MEMBERS";
  Values: string[];
  Operator: "EQUALS" | "INCLUDES";
}

/** Message structure sent in a channel-flow callback. */
export interface ChannelMessageCallback {
  MessageId: MessageId;
  Content?: string;
  Metadata?: string;
  PushNotification?: PushNotificationConfiguration;
  MessageAttributes?: MessageAttributeMap;
  SubChannelId?: SubChannelId;
  ContentType?: string;
}

/** Body of `CreateChannel`. */
export interface CreateChannelRequest extends JsonObject {
  AppInstanceArn: ChimeArn;
  Name: string;
  ClientRequestToken: string;
  Mode?: ChannelMode;
  Privacy?: ChannelPrivacy;
  Metadata?: string;
  Tags?: Tag[];
  ChannelId?: string;
  MemberArns?: ChimeArn[];
  ModeratorArns?: ChimeArn[];
  ElasticChannelConfiguration?: ElasticChannelConfiguration;
  ExpirationSettings?: ExpirationSettings;
}

/** Body of `CreateChannelFlow`. */
export interface CreateChannelFlowRequest extends JsonObject {
  AppInstanceArn: ChimeArn;
  Processors: Processor[];
  Name: string;
  ClientRequestToken: string;
  Tags?: Tag[];
}

/** Body of `UpdateChannelFlow`. */
export interface UpdateChannelFlowRequest extends JsonObject {
  Processors: Processor[];
  Name: string;
}

/** Body of `UpdateChannel`. */
export interface UpdateChannelRequest extends JsonObject {
  Name?: string;
  Mode?: ChannelMode;
  Metadata?: string;
}

/** Body of `UpdateChannelMessage`. */
export interface UpdateChannelMessageRequest extends JsonObject {
  Content: string;
  Metadata?: string;
  SubChannelId?: SubChannelId;
  ContentType?: string;
}

/** Body of `ChannelFlowCallback`. */
export interface ChannelFlowCallbackRequest extends JsonObject {
  CallbackId: string;
  DeleteResource?: boolean;
  ChannelMessage: ChannelMessageCallback;
}

/** Body of `SendChannelMessage`. */
export interface SendChannelMessageRequest extends JsonObject {
  Content: string;
  Type: ChannelMessageType;
  Persistence: ChannelMessagePersistenceType;
  ClientRequestToken: string;
  Metadata?: string;
  PushNotification?: PushNotificationConfiguration;
  MessageAttributes?: MessageAttributeMap;
  SubChannelId?: SubChannelId;
  ContentType?: string;
  Target?: Target[];
}

/** Body of `BatchCreateChannelMembership`. */
export interface BatchCreateChannelMembershipRequest extends JsonObject {
  MemberArns: ChimeArn[];
  Type?: ChannelMembershipType;
  SubChannelId?: SubChannelId;
}

/** Body of `CreateChannelMembership`. */
export interface CreateChannelMembershipRequest extends JsonObject {
  MemberArn: ChimeArn;
  Type: ChannelMembershipType;
  SubChannelId?: SubChannelId;
}

/** Body of `TagResource`. */
export interface TagResourceRequest extends JsonObject {
  ResourceARN: ChimeArn;
  Tags: Tag[];
}

/** Body of `UntagResource`. */
export interface UntagResourceRequest extends JsonObject {
  ResourceARN: ChimeArn;
  TagKeys: string[];
}

/** Body of `PutMessagingStreamingConfigurations`. */
export interface PutMessagingStreamingConfigurationsRequest extends JsonObject {
  StreamingConfigurations: StreamingConfiguration[];
}

/** Body of `PutChannelMembershipPreferences`. */
export interface PutChannelMembershipPreferencesRequest extends JsonObject {
  Preferences: ChannelMembershipPreferences;
}

/** Body of `PutChannelExpirationSettings`. */
export interface PutChannelExpirationSettingsRequest extends JsonObject {
  ExpirationSettings?: ExpirationSettings;
}

/** Body of `SearchChannels`. */
export interface SearchChannelsRequest extends JsonObject {
  Fields: SearchField[];
}

/** A successful JSON response. */
export type ChannelResponse = JsonObject;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "PUT",
    path: "/channels/{channelArn}/channel-flow#x-amz-chime-bearer",
    operationId: "AssociateChannelFlow",
  },
  {
    method: "POST",
    path: "/channels/{channelArn}/memberships#operation=batch-create&x-amz-chime-bearer",
    operationId: "BatchCreateChannelMembership",
  },
  {
    method: "POST",
    path: "/channels/{channelArn}#operation=channel-flow-callback",
    operationId: "ChannelFlowCallback",
  },
  {
    method: "POST",
    path: "/channels#x-amz-chime-bearer",
    operationId: "CreateChannel",
  },
  {
    method: "POST",
    path: "/channels/{channelArn}/bans#x-amz-chime-bearer",
    operationId: "CreateChannelBan",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/bans#x-amz-chime-bearer",
    operationId: "ListChannelBans",
  },
  { method: "POST", path: "/channel-flows", operationId: "CreateChannelFlow" },
  {
    method: "POST",
    path: "/channels/{channelArn}/memberships#x-amz-chime-bearer",
    operationId: "CreateChannelMembership",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/memberships#x-amz-chime-bearer",
    operationId: "ListChannelMemberships",
  },
  {
    method: "POST",
    path: "/channels/{channelArn}/moderators#x-amz-chime-bearer",
    operationId: "CreateChannelModerator",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/moderators#x-amz-chime-bearer",
    operationId: "ListChannelModerators",
  },
  {
    method: "DELETE",
    path: "/channels/{channelArn}#x-amz-chime-bearer",
    operationId: "DeleteChannel",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}#x-amz-chime-bearer",
    operationId: "DescribeChannel",
  },
  {
    method: "PUT",
    path: "/channels/{channelArn}#x-amz-chime-bearer",
    operationId: "UpdateChannel",
  },
  {
    method: "DELETE",
    path: "/channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer",
    operationId: "DeleteChannelBan",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer",
    operationId: "DescribeChannelBan",
  },
  {
    method: "DELETE",
    path: "/channel-flows/{channelFlowArn}",
    operationId: "DeleteChannelFlow",
  },
  {
    method: "GET",
    path: "/channel-flows/{channelFlowArn}",
    operationId: "DescribeChannelFlow",
  },
  {
    method: "PUT",
    path: "/channel-flows/{channelFlowArn}",
    operationId: "UpdateChannelFlow",
  },
  {
    method: "DELETE",
    path: "/channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer",
    operationId: "DeleteChannelMembership",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer",
    operationId: "DescribeChannelMembership",
  },
  {
    method: "DELETE",
    path: "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
    operationId: "DeleteChannelMessage",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
    operationId: "GetChannelMessage",
  },
  {
    method: "PUT",
    path: "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
    operationId: "UpdateChannelMessage",
  },
  {
    method: "DELETE",
    path: "/channels/{channelArn}/moderators/{channelModeratorArn}#x-amz-chime-bearer",
    operationId: "DeleteChannelModerator",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/moderators/{channelModeratorArn}#x-amz-chime-bearer",
    operationId: "DescribeChannelModerator",
  },
  {
    method: "DELETE",
    path: "/app-instances/{appInstanceArn}/streaming-configurations",
    operationId: "DeleteMessagingStreamingConfigurations",
  },
  {
    method: "GET",
    path: "/app-instances/{appInstanceArn}/streaming-configurations",
    operationId: "GetMessagingStreamingConfigurations",
  },
  {
    method: "PUT",
    path: "/app-instances/{appInstanceArn}/streaming-configurations",
    operationId: "PutMessagingStreamingConfigurations",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}#scope=app-instance-user-membership&app-instance-user-arn&x-amz-chime-bearer",
    operationId: "DescribeChannelMembershipForAppInstanceUser",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}#scope=app-instance-user-moderated-channel&app-instance-user-arn&x-amz-chime-bearer",
    operationId: "DescribeChannelModeratedByAppInstanceUser",
  },
  {
    method: "DELETE",
    path: "/channels/{channelArn}/channel-flow/{channelFlowArn}#x-amz-chime-bearer",
    operationId: "DisassociateChannelFlow",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/memberships/{memberArn}/preferences#x-amz-chime-bearer",
    operationId: "GetChannelMembershipPreferences",
  },
  {
    method: "PUT",
    path: "/channels/{channelArn}/memberships/{memberArn}/preferences#x-amz-chime-bearer",
    operationId: "PutChannelMembershipPreferences",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/messages/{messageId}#scope=message-status&x-amz-chime-bearer",
    operationId: "GetChannelMessageStatus",
  },
  {
    method: "GET",
    path: "/endpoints/messaging-session",
    operationId: "GetMessagingSessionEndpoint",
  },
  {
    method: "GET",
    path: "/channel-flows#app-instance-arn",
    operationId: "ListChannelFlows",
  },
  {
    method: "GET",
    path: "/channels#scope=app-instance-user-memberships&x-amz-chime-bearer",
    operationId: "ListChannelMembershipsForAppInstanceUser",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/messages#x-amz-chime-bearer",
    operationId: "ListChannelMessages",
  },
  {
    method: "POST",
    path: "/channels/{channelArn}/messages#x-amz-chime-bearer",
    operationId: "SendChannelMessage",
  },
  {
    method: "GET",
    path: "/channels#app-instance-arn&x-amz-chime-bearer",
    operationId: "ListChannels",
  },
  {
    method: "GET",
    path: "/channels#scope=channel-flow-associations&channel-flow-arn",
    operationId: "ListChannelsAssociatedWithChannelFlow",
  },
  {
    method: "GET",
    path: "/channels#scope=app-instance-user-moderated-channels&x-amz-chime-bearer",
    operationId: "ListChannelsModeratedByAppInstanceUser",
  },
  {
    method: "GET",
    path: "/channels/{channelArn}/subchannels#x-amz-chime-bearer",
    operationId: "ListSubChannels",
  },
  { method: "GET", path: "/tags#arn", operationId: "ListTagsForResource" },
  {
    method: "PUT",
    path: "/channels/{channelArn}/expiration-settings",
    operationId: "PutChannelExpirationSettings",
  },
  {
    method: "POST",
    path: "/channels/{channelArn}/messages/{messageId}#operation=redact&x-amz-chime-bearer",
    operationId: "RedactChannelMessage",
  },
  {
    method: "POST",
    path: "/channels#operation=search",
    operationId: "SearchChannels",
  },
  {
    method: "POST",
    path: "/tags#operation=tag-resource",
    operationId: "TagResource",
  },
  {
    method: "POST",
    path: "/tags#operation=untag-resource",
    operationId: "UntagResource",
  },
  {
    method: "PUT",
    path: "/channels/{channelArn}/readMarker#x-amz-chime-bearer",
    operationId: "UpdateChannelReadMarker",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface SendOptions {
  params?: Record<string, string>;
  query?: QueryParams;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  body?: unknown;
}

/**
 * Expands a manifest path into a concrete request path: `{Param}` segments are
 * percent-encoded, fragment markers of the form `#key=value` become query
 * parameters, and extra query parameters are appended.
 */
export function buildRequestPath(
  specPath: string,
  params: Record<string, string> = {},
  query: QueryParams = {}
): string {
  const hashAt = specPath.indexOf("#");
  const base = hashAt < 0 ? specPath : specPath.slice(0, hashAt);
  const fragment = hashAt < 0 ? "" : specPath.slice(hashAt + 1);
  const filled = base.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
  const merged: QueryParams = {};
  if (fragment.length > 0) {
    for (const part of fragment.split("&")) {
      const eq = part.indexOf("=");
      if (eq > 0) {
        merged[part.slice(0, eq)] = part.slice(eq + 1);
      }
    }
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }
  return appendQuery(filled, merged);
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
 * Client for the Amazon Chime SDK Messaging API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ChimeMessagingClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ChimeMessagingClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://messaging-chime.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async send<T>(method: string, specPath: string, opts: SendOptions = {}): Promise<T> {
    const path = buildRequestPath(specPath, opts.params ?? {}, opts.query ?? {});
    const url = this.buildUrl(path);
    const payload = opts.body === undefined ? undefined : JSON.stringify(opts.body);
    const external = opts.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(opts.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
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
        throw new ChimeMessagingApiError(
          `HTTP ${response.status} for ${method} ${specPath}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ChimeMessagingApiError) {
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

  private op<T>(
    method: string,
    specPath: string,
    params: Record<string, string>,
    options?: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const headers: Record<string, string> = { ...options?.headers };
    if (options?.chimeBearer !== undefined) {
      headers["x-amz-chime-bearer"] = options.chimeBearer;
    }
    return this.send<T>(method, specPath, {
      params,
      body,
      headers,
      signal: options?.signal,
      query: options?.query,
    });
  }

  /** Associates a channel flow with a channel. */
  associateChannelFlow(
    channelArn: ChimeArn,
    body: { ChannelFlowArn: ChimeArn },
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "PUT",
      "/channels/{channelArn}/channel-flow#x-amz-chime-bearer",
      { channelArn },
      options,
      body
    );
  }

  /** Adds up to 100 users or bots to a channel in one call. */
  batchCreateChannelMembership(
    channelArn: ChimeArn,
    body: BatchCreateChannelMembershipRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "POST",
      "/channels/{channelArn}/memberships#operation=batch-create&x-amz-chime-bearer",
      { channelArn },
      options,
      body
    );
  }

  /** Calls back the service with a channel-flow processing response. */
  channelFlowCallback(
    channelArn: ChimeArn,
    body: ChannelFlowCallbackRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "POST",
      "/channels/{channelArn}#operation=channel-flow-callback",
      { channelArn },
      options,
      body
    );
  }

  /** Creates a channel. */
  createChannel(body: CreateChannelRequest, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("POST", "/channels#x-amz-chime-bearer", {}, options, body);
  }

  /** Permanently bans a member from a channel. */
  createChannelBan(
    channelArn: ChimeArn,
    body: { MemberArn: ChimeArn },
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "POST",
      "/channels/{channelArn}/bans#x-amz-chime-bearer",
      { channelArn },
      options,
      body
    );
  }

  /** Lists the users and bots banned from a channel. */
  listChannelBans(channelArn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/bans#x-amz-chime-bearer",
      { channelArn },
      options
    );
  }

  /** Creates a channel flow: a container for message processors. */
  createChannelFlow(
    body: CreateChannelFlowRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op("POST", "/channel-flows", {}, options, body);
  }

  /** Adds a member to a channel. */
  createChannelMembership(
    channelArn: ChimeArn,
    body: CreateChannelMembershipRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "POST",
      "/channels/{channelArn}/memberships#x-amz-chime-bearer",
      { channelArn },
      options,
      body
    );
  }

  /** Lists the memberships of a channel. */
  listChannelMemberships(channelArn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/memberships#x-amz-chime-bearer",
      { channelArn },
      options
    );
  }

  /** Creates a channel moderator. */
  createChannelModerator(
    channelArn: ChimeArn,
    body: { ChannelModeratorArn: ChimeArn },
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "POST",
      "/channels/{channelArn}/moderators#x-amz-chime-bearer",
      { channelArn },
      options,
      body
    );
  }

  /** Lists the moderators of a channel. */
  listChannelModerators(channelArn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/moderators#x-amz-chime-bearer",
      { channelArn },
      options
    );
  }

  /** Immediately deletes a channel and its memberships. */
  deleteChannel(channelArn: ChimeArn, options?: RequestOptions): Promise<void> {
    return this.op("DELETE", "/channels/{channelArn}#x-amz-chime-bearer", { channelArn }, options);
  }

  /** Returns the full details of a channel. */
  describeChannel(channelArn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("GET", "/channels/{channelArn}#x-amz-chime-bearer", { channelArn }, options);
  }

  /** Updates a channel's name, mode or metadata. */
  updateChannel(
    channelArn: ChimeArn,
    body: UpdateChannelRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "PUT",
      "/channels/{channelArn}#x-amz-chime-bearer",
      { channelArn },
      options,
      body
    );
  }

  /** Removes a member from a channel's ban list. */
  deleteChannelBan(
    channelArn: ChimeArn,
    memberArn: ChimeArn,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "DELETE",
      "/channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer",
      { channelArn, memberArn },
      options
    );
  }

  /** Returns the details of a channel ban. */
  describeChannelBan(
    channelArn: ChimeArn,
    memberArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/bans/{memberArn}#x-amz-chime-bearer",
      { channelArn, memberArn },
      options
    );
  }

  /** Deletes a channel flow. */
  deleteChannelFlow(channelFlowArn: ChimeArn, options?: RequestOptions): Promise<void> {
    return this.op("DELETE", "/channel-flows/{channelFlowArn}", { channelFlowArn }, options);
  }

  /** Returns the details of a channel flow. */
  describeChannelFlow(channelFlowArn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("GET", "/channel-flows/{channelFlowArn}", { channelFlowArn }, options);
  }

  /** Updates a channel flow's processors and name. */
  updateChannelFlow(
    channelFlowArn: ChimeArn,
    body: UpdateChannelFlowRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "PUT",
      "/channel-flows/{channelFlowArn}",
      { channelFlowArn },
      options,
      body
    );
  }

  /** Removes a member from a channel. */
  deleteChannelMembership(
    channelArn: ChimeArn,
    memberArn: ChimeArn,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "DELETE",
      "/channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer",
      { channelArn, memberArn },
      options
    );
  }

  /** Returns the details of a member's channel membership. */
  describeChannelMembership(
    channelArn: ChimeArn,
    memberArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/memberships/{memberArn}#x-amz-chime-bearer",
      { channelArn, memberArn },
      options
    );
  }

  /** Deletes a channel message. */
  deleteChannelMessage(
    channelArn: ChimeArn,
    messageId: MessageId,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "DELETE",
      "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
      { channelArn, messageId },
      options
    );
  }

  /** Gets the full details of a channel message. */
  getChannelMessage(
    channelArn: ChimeArn,
    messageId: MessageId,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
      { channelArn, messageId },
      options
    );
  }

  /** Updates the content of a channel message. */
  updateChannelMessage(
    channelArn: ChimeArn,
    messageId: MessageId,
    body: UpdateChannelMessageRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "PUT",
      "/channels/{channelArn}/messages/{messageId}#x-amz-chime-bearer",
      { channelArn, messageId },
      options,
      body
    );
  }

  /** Deletes a channel moderator. */
  deleteChannelModerator(
    channelArn: ChimeArn,
    channelModeratorArn: ChimeArn,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "DELETE",
      "/channels/{channelArn}/moderators/{channelModeratorArn}#x-amz-chime-bearer",
      { channelArn, channelModeratorArn },
      options
    );
  }

  /** Returns the details of a single channel moderator. */
  describeChannelModerator(
    channelArn: ChimeArn,
    channelModeratorArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/moderators/{channelModeratorArn}#x-amz-chime-bearer",
      { channelArn, channelModeratorArn },
      options
    );
  }

  /** Deletes the streaming configurations of an app instance. */
  deleteMessagingStreamingConfigurations(
    appInstanceArn: ChimeArn,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "DELETE",
      "/app-instances/{appInstanceArn}/streaming-configurations",
      { appInstanceArn },
      options
    );
  }

  /** Retrieves the streaming configuration of an app instance. */
  getMessagingStreamingConfigurations(
    appInstanceArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/app-instances/{appInstanceArn}/streaming-configurations",
      { appInstanceArn },
      options
    );
  }

  /** Sets the streaming configuration of an app instance. */
  putMessagingStreamingConfigurations(
    appInstanceArn: ChimeArn,
    body: PutMessagingStreamingConfigurationsRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "PUT",
      "/app-instances/{appInstanceArn}/streaming-configurations",
      { appInstanceArn },
      options,
      body
    );
  }

  /** Describes a channel from the perspective of one user's membership. */
  describeChannelMembershipForAppInstanceUser(
    channelArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}#scope=app-instance-user-membership&app-instance-user-arn&x-amz-chime-bearer",
      { channelArn },
      options
    );
  }

  /** Describes a channel moderated by the specified user or bot. */
  describeChannelModeratedByAppInstanceUser(
    channelArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}#scope=app-instance-user-moderated-channel&app-instance-user-arn&x-amz-chime-bearer",
      { channelArn },
      options
    );
  }

  /** Disassociates a channel flow from a channel. */
  disassociateChannelFlow(
    channelArn: ChimeArn,
    channelFlowArn: ChimeArn,
    options?: RequestOptions
  ): Promise<void> {
    return this.op(
      "DELETE",
      "/channels/{channelArn}/channel-flow/{channelFlowArn}#x-amz-chime-bearer",
      { channelArn, channelFlowArn },
      options
    );
  }

  /** Gets the membership preferences of a member in a channel. */
  getChannelMembershipPreferences(
    channelArn: ChimeArn,
    memberArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/memberships/{memberArn}/preferences#x-amz-chime-bearer",
      { channelArn, memberArn },
      options
    );
  }

  /** Sets the membership preferences of a member in a channel. */
  putChannelMembershipPreferences(
    channelArn: ChimeArn,
    memberArn: ChimeArn,
    body: PutChannelMembershipPreferencesRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "PUT",
      "/channels/{channelArn}/memberships/{memberArn}/preferences#x-amz-chime-bearer",
      { channelArn, memberArn },
      options,
      body
    );
  }

  /** Gets the delivery status of a message. */
  getChannelMessageStatus(
    channelArn: ChimeArn,
    messageId: MessageId,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/messages/{messageId}#scope=message-status&x-amz-chime-bearer",
      { channelArn, messageId },
      options
    );
  }

  /** Returns the websocket endpoint for a messaging session. */
  getMessagingSessionEndpoint(options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("GET", "/endpoints/messaging-session", {}, options);
  }

  /** Lists all channel flows created under a single app instance. */
  listChannelFlows(options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("GET", "/channel-flows#app-instance-arn", {}, options);
  }

  /** Lists all channels a user or bot is a member of. */
  listChannelMembershipsForAppInstanceUser(options?: RequestOptions): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels#scope=app-instance-user-memberships&x-amz-chime-bearer",
      {},
      options
    );
  }

  /** Lists the messages in a channel. */
  listChannelMessages(channelArn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/messages#x-amz-chime-bearer",
      { channelArn },
      options
    );
  }

  /** Sends a message to a channel. */
  sendChannelMessage(
    channelArn: ChimeArn,
    body: SendChannelMessageRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "POST",
      "/channels/{channelArn}/messages#x-amz-chime-bearer",
      { channelArn },
      options,
      body
    );
  }

  /** Lists all channels created under a single app instance. */
  listChannels(options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("GET", "/channels#app-instance-arn&x-amz-chime-bearer", {}, options);
  }

  /** Lists all channels associated with a channel flow. */
  listChannelsAssociatedWithChannelFlow(options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("GET", "/channels#scope=channel-flow-associations&channel-flow-arn", {}, options);
  }

  /** Lists the channels moderated by a user or bot. */
  listChannelsModeratedByAppInstanceUser(options?: RequestOptions): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels#scope=app-instance-user-moderated-channels&x-amz-chime-bearer",
      {},
      options
    );
  }

  /** Lists the sub-channels of an elastic channel. */
  listSubChannels(channelArn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op(
      "GET",
      "/channels/{channelArn}/subchannels#x-amz-chime-bearer",
      { channelArn },
      options
    );
  }

  /** Lists the tags applied to a resource. */
  listTagsForResource(arn: ChimeArn, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("GET", "/tags#arn", {}, {
      ...options,
      query: { ...options?.query, arn },
    });
  }

  /** Sets the number of days before a channel is automatically deleted. */
  putChannelExpirationSettings(
    channelArn: ChimeArn,
    body: PutChannelExpirationSettingsRequest,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "PUT",
      "/channels/{channelArn}/expiration-settings",
      { channelArn },
      options,
      body
    );
  }

  /** Redacts the content of a message, keeping its metadata. */
  redactChannelMessage(
    channelArn: ChimeArn,
    messageId: MessageId,
    body: { SubChannelId?: SubChannelId },
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "POST",
      "/channels/{channelArn}/messages/{messageId}#operation=redact&x-amz-chime-bearer",
      { channelArn, messageId },
      options,
      body
    );
  }

  /** Searches channels by membership. */
  searchChannels(body: SearchChannelsRequest, options?: RequestOptions): Promise<ChannelResponse> {
    return this.op("POST", "/channels#operation=search", {}, options, body);
  }

  /** Applies tags to a resource. */
  tagResource(body: TagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.op("POST", "/tags#operation=tag-resource", {}, options, body);
  }

  /** Removes tags from a resource. */
  untagResource(body: UntagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.op("POST", "/tags#operation=untag-resource", {}, options, body);
  }

  /** Sets the read marker of a user in a channel. */
  updateChannelReadMarker(
    channelArn: ChimeArn,
    options?: RequestOptions
  ): Promise<ChannelResponse> {
    return this.op(
      "PUT",
      "/channels/{channelArn}/readMarker#x-amz-chime-bearer",
      { channelArn },
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ChimeMessagingClientConfig = {}): ChimeMessagingClient {
  return new ChimeMessagingClient(config);
}
