/**
 * Zero-dependency TypeScript SDK for the Amazon Interactive Video Service API
 * (ivs, 2020-07-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-ivs-2020-07-14-openapi.json` is
 * exposed as a typed method and listed in `SDK_ENDPOINTS`.
 */
import { appendQuery, resolveSameOrigin } from "./url";
import type { GeneratedMethods } from "./methods";
import type * as T from "./types";

export * from "./types";

export type { GeneratedMethods };

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ivs.${DEFAULT_REGION}.amazonaws.com`;

/** Error thrown for every non-2xx response. */
export class IvsApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IvsApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const TAGS = "/tags/{resourceArn}";

/** One OpenAPI operation: HTTP method, path template and operation id. */
type Row = readonly [method: string, path: string, operationId: string];

/**
 * The whole API surface in one table. `SDK_ENDPOINTS`, the SDK methods and the
 * MCP tools all derive from it, so parity can never drift.
 */
const TABLE: readonly Row[] = [
  ["POST", "/BatchGetChannel", "BatchGetChannel"],
  ["POST", "/BatchGetStreamKey", "BatchGetStreamKey"],
  ["POST", "/BatchStartViewerSessionRevocation", "BatchStartViewerSessionRevocation"],
  ["POST", "/CreateChannel", "CreateChannel"],
  ["POST", "/CreateRecordingConfiguration", "CreateRecordingConfiguration"],
  ["POST", "/CreateStreamKey", "CreateStreamKey"],
  ["POST", "/DeleteChannel", "DeleteChannel"],
  ["POST", "/DeletePlaybackKeyPair", "DeletePlaybackKeyPair"],
  ["POST", "/DeleteRecordingConfiguration", "DeleteRecordingConfiguration"],
  ["POST", "/DeleteStreamKey", "DeleteStreamKey"],
  ["POST", "/GetChannel", "GetChannel"],
  ["POST", "/GetPlaybackKeyPair", "GetPlaybackKeyPair"],
  ["POST", "/GetRecordingConfiguration", "GetRecordingConfiguration"],
  ["POST", "/GetStream", "GetStream"],
  ["POST", "/GetStreamKey", "GetStreamKey"],
  ["POST", "/GetStreamSession", "GetStreamSession"],
  ["POST", "/ImportPlaybackKeyPair", "ImportPlaybackKeyPair"],
  ["POST", "/ListChannels", "ListChannels"],
  ["POST", "/ListPlaybackKeyPairs", "ListPlaybackKeyPairs"],
  ["POST", "/ListRecordingConfigurations", "ListRecordingConfigurations"],
  ["POST", "/ListStreamKeys", "ListStreamKeys"],
  ["POST", "/ListStreamSessions", "ListStreamSessions"],
  ["POST", "/ListStreams", "ListStreams"],
  ["GET", TAGS, "ListTagsForResource"],
  ["POST", TAGS, "TagResource"],
  ["POST", "/PutMetadata", "PutMetadata"],
  ["POST", "/StartViewerSessionRevocation", "StartViewerSessionRevocation"],
  ["POST", "/StopStream", "StopStream"],
  ["DELETE", `${TAGS}#tagKeys`, "UntagResource"],
  ["POST", "/UpdateChannel", "UpdateChannel"],
];

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly T.EndpointSpec[] = TABLE.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Encodes a single path segment so it can never escape its slot. */
function segment(value: string): string {
  return encodeURIComponent(value);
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

/** Client for the Amazon Interactive Video Service API. */
export class IvsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: T.IvsClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://ivs.${region}.amazonaws.com`).replace(/\/+$/, "");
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

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Sends one operation, with timeout, abort and retry-with-backoff. */
  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    body: T.JsonObject | undefined,
    options?: T.RequestOptions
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
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new IvsApiError(`HTTP ${response.status} for ${operationId}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof IvsApiError) {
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

  /** Gets information about Amazon Web Services tags for the specified ARN. */
  listTagsForResource(r: string, o?: T.RequestOptions): Promise<T.ListTagsForResourceResponse> {
    const p = TAGS.replace("{resourceArn}", segment(r));
    return this.request("ListTagsForResource", "GET", p, undefined, o);
  }

  /** Adds or updates tags for the Amazon Web Services resource with the specified ARN. */
  tagResource(
    r: string,
    b: T.TagResourceRequest,
    o?: T.RequestOptions
  ): Promise<T.TagResourceResponse> {
    return this.request("TagResource", "POST", TAGS.replace("{resourceArn}", segment(r)), b, o);
  }

  /** Removes tags from the resource with the specified ARN. */
  untagResource(
    r: string,
    q: T.UntagResourceQuery,
    o?: T.RequestOptions
  ): Promise<T.UntagResourceResponse> {
    const p = appendQuery(`${TAGS}#tagKeys`.replace("{resourceArn}", segment(r)), {
      tagKeys: q.tagKeys,
    });
    return this.request("UntagResource", "DELETE", p, undefined, o);
  }
}

/** The typed SDK surface: hand-written helpers plus the generated operations. */
export interface IvsClient extends GeneratedMethods {}

/** Operations whose JSON body is optional. */
const OPTIONAL_BODY = new Set([
  "CreateChannel",
  "ListChannels",
  "ListPlaybackKeyPairs",
  "ListRecordingConfigurations",
  "ListStreams",
]);

type Send = (
  operationId: string,
  method: string,
  path: string,
  body: T.JsonObject | undefined,
  options?: T.RequestOptions
) => Promise<unknown>;

for (const [method, path, operationId] of TABLE) {
  if (method !== "POST" || path.includes("{")) {
    continue;
  }
  const generated = function (
    this: IvsClient,
    body?: T.JsonObject,
    options?: T.RequestOptions
  ): Promise<unknown> {
    const send = (this as unknown as { request: Send }).request;
    const payload = body ?? (OPTIONAL_BODY.has(operationId) ? {} : undefined);
    return send.call(this, operationId, method, path, payload, options);
  };
  const key = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  (IvsClient.prototype as unknown as Record<string, unknown>)[key] = generated;
}

/** Creates a client with the given configuration. */
export function createClient(config: T.IvsClientConfig = {}): IvsClient {
  return new IvsClient(config);
}
