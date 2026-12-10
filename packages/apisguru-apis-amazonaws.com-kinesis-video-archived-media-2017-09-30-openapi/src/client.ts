/**
 * Zero-dependency TypeScript SDK for the Amazon Kinesis Video Streams
 * Archived Media API (2017-09-30).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation maps 1:1 to the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-kinesis-video-archived-media-2017-09-30-openapi.json`.
 */
import { appendQuery, resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form request bodies. */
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

/** Configuration for {@link ArchivedMediaClient}. */
export interface ArchivedMediaClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ArchivedMediaApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ArchivedMediaApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_SERVICE_HOST = "kinesisvideo";

/** Builds the regional endpoint host, honouring the China partition. */
export function regionBaseUrl(region: string): string {
  const suffix = region.startsWith("cn-") ? "amazonaws.com.cn" : "amazonaws.com";
  return `https://${DEFAULT_SERVICE_HOST}.${region}.${suffix}`;
}

export const DEFAULT_BASE_URL = regionBaseUrl(DEFAULT_REGION);

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Origin of the timestamps used for a selector (server or producer clock). */
export type FragmentSelectorType = "PRODUCER_TIMESTAMP" | "SERVER_TIMESTAMP";
/** Playback mode for DASH and HLS streaming sessions. */
export type PlaybackMode = "LIVE" | "LIVE_REPLAY" | "ON_DEMAND";
/** Image encoding format. */
export type ImageFormat = "JPEG" | "PNG";
/** Origin of the timestamps used to generate images. */
export type ImageSelectorType = "PRODUCER_TIMESTAMP" | "SERVER_TIMESTAMP";
/** Packaging format for HLS media. */
export type ContainerFormat = "FRAGMENTED_MP4" | "MPEG_TS";
/** When discontinuity flags are emitted in HLS playlists. */
export type DiscontinuityMode = "ALWAYS" | "NEVER" | "ON_DISCONTINUITY";
/** When fragment numbers or timestamps are rendered in playlists/manifests. */
export type DisplayOption = "ALWAYS" | "NEVER";
/** Reason an image could not be produced. */
export type ImageError = "NO_MEDIA" | "MEDIA_ERROR";

/** Inclusive range of timestamps. */
export interface TimestampRange {
  StartTimestamp: string;
  EndTimestamp: string;
}

/** Optional range used by DASH and HLS selectors. */
export interface OptionalTimestampRange {
  StartTimestamp?: string;
  EndTimestamp?: string;
}

/** Selector for {@link ArchivedMediaClient.getClip}. */
export interface ClipFragmentSelector {
  FragmentSelectorType?: FragmentSelectorType;
  TimestampRange?: TimestampRange;
}

/** Selector for {@link ArchivedMediaClient.getDASHStreamingSessionURL}. */
export interface DASHFragmentSelector {
  FragmentSelectorType?: FragmentSelectorType;
  TimestampRange?: OptionalTimestampRange;
}

/** Selector for {@link ArchivedMediaClient.getHLSStreamingSessionURL}. */
export interface HLSFragmentSelector {
  FragmentSelectorType?: FragmentSelectorType;
  TimestampRange?: OptionalTimestampRange;
}

/** Selector for {@link ArchivedMediaClient.listFragments}. */
export interface FragmentSelector {
  FragmentSelectorType?: FragmentSelectorType;
  TimestampRange?: TimestampRange;
}

/** Common stream addressing fields (StreamName or StreamARN). */
export interface StreamAddress {
  StreamName?: string;
  StreamARN?: string;
}

export interface GetClipRequest extends StreamAddress {
  ClipFragmentSelector: ClipFragmentSelector;
}

export interface GetDASHStreamingSessionURLRequest extends StreamAddress {
  PlaybackMode?: PlaybackMode;
  DisplayFragmentTimestamp?: DisplayOption;
  DisplayFragmentNumber?: DisplayOption;
  DASHFragmentSelector?: DASHFragmentSelector;
  Expires?: number;
  MaxManifestFragmentResults?: number;
}

export interface GetHLSStreamingSessionURLRequest extends StreamAddress {
  PlaybackMode?: PlaybackMode;
  HLSFragmentSelector?: HLSFragmentSelector;
  ContainerFormat?: ContainerFormat;
  DiscontinuityMode?: DiscontinuityMode;
  DisplayFragmentTimestamp?: DisplayOption;
  Expires?: number;
  MaxMediaPlaylistFragmentResults?: number;
}

export interface GetImagesRequest extends StreamAddress {
  ImageSelectorType: ImageSelectorType;
  StartTimestamp: string;
  EndTimestamp: string;
  SamplingInterval?: number;
  Format: ImageFormat;
  FormatConfig?: Record<string, string>;
  WidthPixels?: number;
  HeightPixels?: number;
  MaxResults?: number;
  NextToken?: string;
}

export interface GetMediaForFragmentListRequest extends StreamAddress {
  Fragments: string[];
}

export interface ListFragmentsRequest extends StreamAddress {
  MaxResults?: number;
  NextToken?: string;
  FragmentSelector?: FragmentSelector;
}

/** Pagination options accepted as query parameters by two operations. */
export interface PaginationOptions {
  MaxResults?: string | number;
  NextToken?: string;
}

export interface GetClipResponse extends JsonObject {
  Payload?: string;
}

export interface GetDASHStreamingSessionURLResponse extends JsonObject {
  DASHStreamingSessionURL?: string;
}

export interface GetHLSStreamingSessionURLResponse extends JsonObject {
  HLSStreamingSessionURL?: string;
}

export interface Image {
  TimeStamp?: string;
  Error?: ImageError;
  ImageContent?: string;
}

export interface GetImagesResponse extends JsonObject {
  Images?: Image[];
  NextToken?: string;
}

export interface GetMediaForFragmentListResponse extends JsonObject {
  Payload?: string;
}

export interface Fragment {
  FragmentNumber?: string;
  FragmentSizeInBytes?: number;
  ProducerTimestamp?: string;
  ServerTimestamp?: string;
  FragmentLengthInMilliseconds?: number;
}

export interface ListFragmentsResponse extends JsonObject {
  Fragments?: Fragment[];
  NextToken?: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/getClip", operationId: "GetClip" },
  {
    method: "POST",
    path: "/getDASHStreamingSessionURL",
    operationId: "GetDASHStreamingSessionURL",
  },
  {
    method: "POST",
    path: "/getHLSStreamingSessionURL",
    operationId: "GetHLSStreamingSessionURL",
  },
  { method: "POST", path: "/getImages", operationId: "GetImages" },
  { method: "POST", path: "/getMediaForFragmentList", operationId: "GetMediaForFragmentList" },
  { method: "POST", path: "/listFragments", operationId: "ListFragments" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Drops `undefined` entries so request bodies only carry supplied fields. */
export function compact(input: JsonObject): JsonObject {
  const out: JsonObject = {};
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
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
 * Client for the Kinesis Video Streams Archived Media API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ArchivedMediaClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ArchivedMediaClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? regionBaseUrl(region)).replace(/\/+$/, "");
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
        throw new ArchivedMediaApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ArchivedMediaApiError) {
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

  /** Downloads an MP4 clip of archived media for a stream and time range. */
  getClip(input: GetClipRequest, options?: RequestOptions): Promise<GetClipResponse> {
    return this.request<GetClipResponse>(
      "GetClip",
      "POST",
      "/getClip",
      compact({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        ClipFragmentSelector: input.ClipFragmentSelector,
      }),
      options
    );
  }

  /** Retrieves an MPEG-DASH manifest URL for a streaming session. */
  getDASHStreamingSessionURL(
    input: GetDASHStreamingSessionURLRequest = {},
    options?: RequestOptions
  ): Promise<GetDASHStreamingSessionURLResponse> {
    return this.request<GetDASHStreamingSessionURLResponse>(
      "GetDASHStreamingSessionURL",
      "POST",
      "/getDASHStreamingSessionURL",
      compact({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        PlaybackMode: input.PlaybackMode,
        DisplayFragmentTimestamp: input.DisplayFragmentTimestamp,
        DisplayFragmentNumber: input.DisplayFragmentNumber,
        DASHFragmentSelector: input.DASHFragmentSelector,
        Expires: input.Expires,
        MaxManifestFragmentResults: input.MaxManifestFragmentResults,
      }),
      options
    );
  }

  /** Retrieves an HLS master playlist URL for a streaming session. */
  getHLSStreamingSessionURL(
    input: GetHLSStreamingSessionURLRequest = {},
    options?: RequestOptions
  ): Promise<GetHLSStreamingSessionURLResponse> {
    return this.request<GetHLSStreamingSessionURLResponse>(
      "GetHLSStreamingSessionURL",
      "POST",
      "/getHLSStreamingSessionURL",
      compact({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        PlaybackMode: input.PlaybackMode,
        HLSFragmentSelector: input.HLSFragmentSelector,
        ContainerFormat: input.ContainerFormat,
        DiscontinuityMode: input.DiscontinuityMode,
        DisplayFragmentTimestamp: input.DisplayFragmentTimestamp,
        Expires: input.Expires,
        MaxMediaPlaylistFragmentResults: input.MaxMediaPlaylistFragmentResults,
      }),
      options
    );
  }

  /** Lists images sampled from a stream over a time range. */
  getImages(
    input: GetImagesRequest,
    pagination: PaginationOptions = {},
    options?: RequestOptions
  ): Promise<GetImagesResponse> {
    const path = appendQuery("/getImages", {
      MaxResults: pagination.MaxResults,
      NextToken: pagination.NextToken,
    });
    return this.request<GetImagesResponse>(
      "GetImages",
      "POST",
      path,
      compact({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        ImageSelectorType: input.ImageSelectorType,
        StartTimestamp: input.StartTimestamp,
        EndTimestamp: input.EndTimestamp,
        SamplingInterval: input.SamplingInterval,
        Format: input.Format,
        FormatConfig: input.FormatConfig,
        WidthPixels: input.WidthPixels,
        HeightPixels: input.HeightPixels,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
      }),
      options
    );
  }

  /** Gets media for a list of fragments from an archived stream. */
  getMediaForFragmentList(
    input: GetMediaForFragmentListRequest,
    options?: RequestOptions
  ): Promise<GetMediaForFragmentListResponse> {
    return this.request<GetMediaForFragmentListResponse>(
      "GetMediaForFragmentList",
      "POST",
      "/getMediaForFragmentList",
      compact({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        Fragments: input.Fragments,
      }),
      options
    );
  }

  /** Returns archived fragments matching a timestamp selector. */
  listFragments(
    input: ListFragmentsRequest = {},
    pagination: PaginationOptions = {},
    options?: RequestOptions
  ): Promise<ListFragmentsResponse> {
    const path = appendQuery("/listFragments", {
      MaxResults: pagination.MaxResults,
      NextToken: pagination.NextToken,
    });
    return this.request<ListFragmentsResponse>(
      "ListFragments",
      "POST",
      path,
      compact({
        StreamName: input.StreamName,
        StreamARN: input.StreamARN,
        MaxResults: input.MaxResults,
        NextToken: input.NextToken,
        FragmentSelector: input.FragmentSelector,
      }),
      options
    );
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ArchivedMediaClientConfig = {}): ArchivedMediaClient {
  return new ArchivedMediaClient(config);
}
