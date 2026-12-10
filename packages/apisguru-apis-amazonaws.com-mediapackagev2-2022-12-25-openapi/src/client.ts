/**
 * Zero-dependency TypeScript SDK for the AWS Elemental MediaPackage v2 API
 * (2022-12-25).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * optional JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-mediapackagev2-2022-12-25-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, splitTemplate, type QueryParams } from "./url";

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

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link MediaPackageClient}. */
export interface MediaPackageClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class MediaPackageApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "MediaPackageApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://mediapackagev2.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Resource name matching `[a-zA-Z0-9_-]+`. */
export type ResourceName = string;
/** Amazon resource name of an arbitrary resource. */
export type ResourceArn = string;
/** Opaque pagination token. */
export type Token = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Container file format of an origin endpoint. */
export type ContainerType = "TS" | "CMAF";
/** Map of tag key to tag value. */
export type TagMap = Record<string, string>;

/** Pagination parameters shared by list operations. */
export interface Pagination {
  maxResults?: number;
  nextToken?: Token;
}

/** Ingest endpoint handed to an encoder. */
export interface IngestEndpoint {
  Id?: string;
  Url?: string;
}

/** Summary of one channel group. */
export interface ChannelGroupListConfiguration {
  ChannelGroupName: ResourceName;
  Arn: string;
  CreatedAt: Timestamp;
  ModifiedAt: Timestamp;
  Description?: string;
}

/** Summary of one channel. */
export interface ChannelListConfiguration {
  Arn: string;
  ChannelName: ResourceName;
  ChannelGroupName: ResourceName;
  CreatedAt: Timestamp;
  ModifiedAt: Timestamp;
  Description?: string;
}

/** HLS manifest configuration returned by the service. */
export interface HlsManifestConfiguration {
  ManifestName: ResourceName;
  Url: string;
  ChildManifestName?: ResourceName;
  ManifestWindowSeconds?: number;
  ProgramDateTimeIntervalSeconds?: number;
}

/** Summary of one origin endpoint. */
export interface OriginEndpointListConfiguration {
  Arn: string;
  ChannelGroupName: ResourceName;
  ChannelName: ResourceName;
  OriginEndpointName: ResourceName;
  ContainerType: ContainerType;
  Description?: string;
  CreatedAt?: Timestamp;
  ModifiedAt?: Timestamp;
}

/** Channel group resource. */
export interface ChannelGroup {
  ChannelGroupName: ResourceName;
  Arn: string;
  EgressDomain: string;
  CreatedAt: Timestamp;
  ModifiedAt: Timestamp;
  Description?: string;
  Tags?: TagMap;
}

/** Channel resource. */
export interface Channel {
  Arn: string;
  ChannelName: ResourceName;
  ChannelGroupName: ResourceName;
  CreatedAt: Timestamp;
  ModifiedAt: Timestamp;
  Description?: string;
  IngestEndpoints?: IngestEndpoint[];
  Tags?: TagMap;
}

/** Origin endpoint resource. */
export interface OriginEndpoint {
  Arn: string;
  ChannelGroupName: ResourceName;
  ChannelName: ResourceName;
  OriginEndpointName: ResourceName;
  ContainerType: ContainerType;
  CreatedAt: Timestamp;
  ModifiedAt: Timestamp;
  Description?: string;
  Segment?: JsonObject;
  StartoverWindowSeconds?: number;
  HlsManifests?: HlsManifestConfiguration[];
  LowLatencyHlsManifests?: HlsManifestConfiguration[];
  Tags?: TagMap;
}

/** Page of channel groups. */
export interface ListChannelGroupsResponse {
  Items?: ChannelGroupListConfiguration[];
  NextToken?: Token;
}

/** Page of channels. */
export interface ListChannelsResponse {
  Items?: ChannelListConfiguration[];
  NextToken?: Token;
}

/** Page of origin endpoints. */
export interface ListOriginEndpointsResponse {
  Items?: OriginEndpointListConfiguration[];
  NextToken?: Token;
}

/** Tag listing for one resource. */
export interface ListTagsForResourceResponse {
  Tags?: TagMap;
}

/** Policy attached to a channel. */
export interface GetChannelPolicyResponse {
  ChannelGroupName: ResourceName;
  ChannelName: ResourceName;
  Policy: string;
}

/** Policy attached to an origin endpoint. */
export interface GetOriginEndpointPolicyResponse {
  ChannelGroupName: ResourceName;
  ChannelName: ResourceName;
  OriginEndpointName: ResourceName;
  Policy: string;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/channelGroup/{ChannelGroupName}/channel",
    operationId: "CreateChannel",
  },
  {
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel",
    operationId: "ListChannels",
  },
  { method: "POST", path: "/channelGroup", operationId: "CreateChannelGroup" },
  { method: "GET", path: "/channelGroup", operationId: "ListChannelGroups" },
  {
    method: "POST",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint",
    operationId: "CreateOriginEndpoint",
  },
  {
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint",
    operationId: "ListOriginEndpoints",
  },
  {
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
    operationId: "DeleteChannel",
  },
  {
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
    operationId: "GetChannel",
  },
  {
    method: "PUT",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
    operationId: "UpdateChannel",
  },
  {
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}",
    operationId: "DeleteChannelGroup",
  },
  { method: "GET", path: "/channelGroup/{ChannelGroupName}", operationId: "GetChannelGroup" },
  { method: "PUT", path: "/channelGroup/{ChannelGroupName}", operationId: "UpdateChannelGroup" },
  {
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
    operationId: "DeleteChannelPolicy",
  },
  {
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
    operationId: "GetChannelPolicy",
  },
  {
    method: "PUT",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
    operationId: "PutChannelPolicy",
  },
  {
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
    operationId: "DeleteOriginEndpoint",
  },
  {
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
    operationId: "GetOriginEndpoint",
  },
  {
    method: "PUT",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
    operationId: "UpdateOriginEndpoint",
  },
  {
    method: "DELETE",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
    operationId: "DeleteOriginEndpointPolicy",
  },
  {
    method: "GET",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
    operationId: "GetOriginEndpointPolicy",
  },
  {
    method: "POST",
    path: "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
    operationId: "PutOriginEndpointPolicy",
  },
  { method: "GET", path: "/tags/{ResourceArn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{ResourceArn}", operationId: "TagResource" },
  { method: "DELETE", path: "/tags/{ResourceArn}#tagKeys", operationId: "UntagResource" },
];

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
 * Client for the AWS Elemental MediaPackage v2 API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class MediaPackageClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: MediaPackageClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://mediapackagev2.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const parts = splitTemplate(template);
    const query: QueryParams = { ...options.query };
    for (const key of parts.fragmentKeys) {
      const value = query[key];
      if (value === undefined || value === null) {
        throw new Error(`Missing required query parameter: ${key}`);
      }
    }
    const url = this.buildUrl(fillPath(parts.path, options.pathParams ?? {}), query);
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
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
        for (const [key, value] of Object.entries(options.headers ?? {})) {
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
        throw new MediaPackageApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof MediaPackageApiError) {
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

  /** Creates a channel in the given channel group. */
  createChannel(
    input: {
      channelGroupName: ResourceName;
      channelName: ResourceName;
      description?: string;
      tags?: TagMap;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<Channel> {
    const { channelGroupName, channelName, description, tags, clientToken } = input;
    return this.request<Channel>(
      "POST",
      "CreateChannel",
      "/channelGroup/{ChannelGroupName}/channel",
      {
        pathParams: { ChannelGroupName: channelGroupName },
        headers: clientToken === undefined ? undefined : { "x-amzn-client-token": clientToken },
        body: { ChannelName: channelName, Description: description, tags },
        ...options,
      }
    );
  }

  /** Lists the channels of a channel group. */
  listChannels(
    input: { channelGroupName: ResourceName } & Pagination,
    options?: RequestOptions
  ): Promise<ListChannelsResponse> {
    const { channelGroupName, maxResults, nextToken } = input;
    return this.request<ListChannelsResponse>(
      "GET",
      "ListChannels",
      "/channelGroup/{ChannelGroupName}/channel",
      {
        pathParams: { ChannelGroupName: channelGroupName },
        query: { maxResults, nextToken },
        ...options,
      }
    );
  }

  /** Creates a channel group. */
  createChannelGroup(
    input: {
      channelGroupName: ResourceName;
      description?: string;
      tags?: TagMap;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<ChannelGroup> {
    const { channelGroupName, description, tags, clientToken } = input;
    return this.request<ChannelGroup>("POST", "CreateChannelGroup", "/channelGroup", {
      headers: clientToken === undefined ? undefined : { "x-amzn-client-token": clientToken },
      body: { ChannelGroupName: channelGroupName, Description: description, tags },
      ...options,
    });
  }

  /** Lists channel groups. */
  listChannelGroups(input: Pagination = {}, options?: RequestOptions): Promise<ListChannelGroupsResponse> {
    return this.request<ListChannelGroupsResponse>("GET", "ListChannelGroups", "/channelGroup", {
      query: { maxResults: input.maxResults, nextToken: input.nextToken },
      ...options,
    });
  }

  /** Creates an origin endpoint inside a channel. */
  createOriginEndpoint(
    input: {
      channelGroupName: ResourceName;
      channelName: ResourceName;
      originEndpointName: ResourceName;
      containerType: ContainerType;
      segment?: JsonObject;
      description?: string;
      startoverWindowSeconds?: number;
      hlsManifests?: JsonObject[];
      lowLatencyHlsManifests?: JsonObject[];
      tags?: TagMap;
      clientToken?: string;
    },
    options?: RequestOptions
  ): Promise<OriginEndpoint> {
    const { channelGroupName, channelName, clientToken, ...body } = input;
    return this.request<OriginEndpoint>(
      "POST",
      "CreateOriginEndpoint",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint",
      {
        pathParams: { ChannelGroupName: channelGroupName, ChannelName: channelName },
        headers: clientToken === undefined ? undefined : { "x-amzn-client-token": clientToken },
        body: {
          OriginEndpointName: body.originEndpointName,
          ContainerType: body.containerType,
          Segment: body.segment,
          Description: body.description,
          StartoverWindowSeconds: body.startoverWindowSeconds,
          HlsManifests: body.hlsManifests,
          LowLatencyHlsManifests: body.lowLatencyHlsManifests,
          Tags: body.tags,
        },
        ...options,
      }
    );
  }

  /** Lists the origin endpoints of a channel. */
  listOriginEndpoints(
    input: { channelGroupName: ResourceName; channelName: ResourceName } & Pagination,
    options?: RequestOptions
  ): Promise<ListOriginEndpointsResponse> {
    const { channelGroupName, channelName, maxResults, nextToken } = input;
    return this.request<ListOriginEndpointsResponse>(
      "GET",
      "ListOriginEndpoints",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint",
      {
        pathParams: { ChannelGroupName: channelGroupName, ChannelName: channelName },
        query: { maxResults, nextToken },
        ...options,
      }
    );
  }

  /** Deletes a channel and everything it contains. */
  deleteChannel(
    input: { channelGroupName: ResourceName; channelName: ResourceName },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "DeleteChannel",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
      {
        pathParams: { ChannelGroupName: input.channelGroupName, ChannelName: input.channelName },
        ...options,
      }
    );
  }

  /** Retrieves one channel. */
  getChannel(
    input: { channelGroupName: ResourceName; channelName: ResourceName },
    options?: RequestOptions
  ): Promise<Channel> {
    return this.request<Channel>(
      "GET",
      "GetChannel",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
      {
        pathParams: { ChannelGroupName: input.channelGroupName, ChannelName: input.channelName },
        ...options,
      }
    );
  }

  /** Updates the description of a channel. */
  updateChannel(
    input: { channelGroupName: ResourceName; channelName: ResourceName; description?: string },
    options?: RequestOptions
  ): Promise<Channel> {
    return this.request<Channel>(
      "PUT",
      "UpdateChannel",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/",
      {
        pathParams: { ChannelGroupName: input.channelGroupName, ChannelName: input.channelName },
        body: { Description: input.description },
        ...options,
      }
    );
  }

  /** Deletes a channel group and everything it contains. */
  deleteChannelGroup(
    input: { channelGroupName: ResourceName },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "DeleteChannelGroup", "/channelGroup/{ChannelGroupName}", {
      pathParams: { ChannelGroupName: input.channelGroupName },
      ...options,
    });
  }

  /** Retrieves one channel group. */
  getChannelGroup(
    input: { channelGroupName: ResourceName },
    options?: RequestOptions
  ): Promise<ChannelGroup> {
    return this.request<ChannelGroup>("GET", "GetChannelGroup", "/channelGroup/{ChannelGroupName}", {
      pathParams: { ChannelGroupName: input.channelGroupName },
      ...options,
    });
  }

  /** Updates the description of a channel group. */
  updateChannelGroup(
    input: { channelGroupName: ResourceName; description?: string },
    options?: RequestOptions
  ): Promise<ChannelGroup> {
    return this.request<ChannelGroup>("PUT", "UpdateChannelGroup", "/channelGroup/{ChannelGroupName}", {
      pathParams: { ChannelGroupName: input.channelGroupName },
      body: { Description: input.description },
      ...options,
    });
  }

  /** Deletes the policy attached to a channel. */
  deleteChannelPolicy(
    input: { channelGroupName: ResourceName; channelName: ResourceName },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "DeleteChannelPolicy",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
      {
        pathParams: { ChannelGroupName: input.channelGroupName, ChannelName: input.channelName },
        ...options,
      }
    );
  }

  /** Retrieves the policy attached to a channel. */
  getChannelPolicy(
    input: { channelGroupName: ResourceName; channelName: ResourceName },
    options?: RequestOptions
  ): Promise<GetChannelPolicyResponse> {
    return this.request<GetChannelPolicyResponse>(
      "GET",
      "GetChannelPolicy",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
      {
        pathParams: { ChannelGroupName: input.channelGroupName, ChannelName: input.channelName },
        ...options,
      }
    );
  }

  /** Attaches an IAM policy to a channel. */
  putChannelPolicy(
    input: { channelGroupName: ResourceName; channelName: ResourceName; policy: string },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PUT",
      "PutChannelPolicy",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/policy",
      {
        pathParams: { ChannelGroupName: input.channelGroupName, ChannelName: input.channelName },
        body: { Policy: input.policy },
        ...options,
      }
    );
  }

  /** Deletes an origin endpoint. */
  deleteOriginEndpoint(
    input: { channelGroupName: ResourceName; channelName: ResourceName; originEndpointName: ResourceName },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "DeleteOriginEndpoint",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
      {
        pathParams: {
          ChannelGroupName: input.channelGroupName,
          ChannelName: input.channelName,
          OriginEndpointName: input.originEndpointName,
        },
        ...options,
      }
    );
  }

  /** Retrieves one origin endpoint. */
  getOriginEndpoint(
    input: { channelGroupName: ResourceName; channelName: ResourceName; originEndpointName: ResourceName },
    options?: RequestOptions
  ): Promise<OriginEndpoint> {
    return this.request<OriginEndpoint>(
      "GET",
      "GetOriginEndpoint",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
      {
        pathParams: {
          ChannelGroupName: input.channelGroupName,
          ChannelName: input.channelName,
          OriginEndpointName: input.originEndpointName,
        },
        ...options,
      }
    );
  }

  /** Updates the packaging preferences of an origin endpoint. */
  updateOriginEndpoint(
    input: {
      channelGroupName: ResourceName;
      channelName: ResourceName;
      originEndpointName: ResourceName;
      containerType: ContainerType;
      segment?: JsonObject;
      description?: string;
      startoverWindowSeconds?: number;
      hlsManifests?: JsonObject[];
      lowLatencyHlsManifests?: JsonObject[];
    },
    options?: RequestOptions
  ): Promise<OriginEndpoint> {
    return this.request<OriginEndpoint>(
      "PUT",
      "UpdateOriginEndpoint",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}",
      {
        pathParams: {
          ChannelGroupName: input.channelGroupName,
          ChannelName: input.channelName,
          OriginEndpointName: input.originEndpointName,
        },
        body: {
          ContainerType: input.containerType,
          Segment: input.segment,
          Description: input.description,
          StartoverWindowSeconds: input.startoverWindowSeconds,
          HlsManifests: input.hlsManifests,
          LowLatencyHlsManifests: input.lowLatencyHlsManifests,
        },
        ...options,
      }
    );
  }

  /** Deletes the policy attached to an origin endpoint. */
  deleteOriginEndpointPolicy(
    input: { channelGroupName: ResourceName; channelName: ResourceName; originEndpointName: ResourceName },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "DELETE",
      "DeleteOriginEndpointPolicy",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
      {
        pathParams: {
          ChannelGroupName: input.channelGroupName,
          ChannelName: input.channelName,
          OriginEndpointName: input.originEndpointName,
        },
        ...options,
      }
    );
  }

  /** Retrieves the policy attached to an origin endpoint. */
  getOriginEndpointPolicy(
    input: { channelGroupName: ResourceName; channelName: ResourceName; originEndpointName: ResourceName },
    options?: RequestOptions
  ): Promise<GetOriginEndpointPolicyResponse> {
    return this.request<GetOriginEndpointPolicyResponse>(
      "GET",
      "GetOriginEndpointPolicy",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
      {
        pathParams: {
          ChannelGroupName: input.channelGroupName,
          ChannelName: input.channelName,
          OriginEndpointName: input.originEndpointName,
        },
        ...options,
      }
    );
  }

  /** Attaches an IAM policy to an origin endpoint. */
  putOriginEndpointPolicy(
    input: {
      channelGroupName: ResourceName;
      channelName: ResourceName;
      originEndpointName: ResourceName;
      policy: string;
    },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "PutOriginEndpointPolicy",
      "/channelGroup/{ChannelGroupName}/channel/{ChannelName}/originEndpoint/{OriginEndpointName}/policy",
      {
        pathParams: {
          ChannelGroupName: input.channelGroupName,
          ChannelName: input.channelName,
          OriginEndpointName: input.originEndpointName,
        },
        body: { Policy: input.policy },
        ...options,
      }
    );
  }

  /** Lists the tags assigned to a resource. */
  listTagsForResource(
    input: { resourceArn: ResourceArn },
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>("GET", "ListTagsForResource", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: input.resourceArn },
      ...options,
    });
  }

  /** Assigns tags to a resource. */
  tagResource(
    input: { resourceArn: ResourceArn; tags: TagMap },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "TagResource", "/tags/{ResourceArn}", {
      pathParams: { ResourceArn: input.resourceArn },
      body: { tags: input.tags },
      ...options,
    });
  }

  /** Removes one or more tags from a resource. */
  untagResource(
    input: { resourceArn: ResourceArn; tagKeys: string[] },
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "UntagResource", "/tags/{ResourceArn}#tagKeys", {
      pathParams: { ResourceArn: input.resourceArn },
      query: { tagKeys: input.tagKeys },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: MediaPackageClientConfig = {}): MediaPackageClient {
  return new MediaPackageClient(config);
}
