/**
 * Zero-dependency TypeScript SDK for the Amazon Interactive Video Service API
 * (ivs, 2020-07-14).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation declared in
 * `specs/valid/apisguru-apis-amazonaws.com-ivs-2020-07-14-openapi.json` is
 * exposed as a typed method and listed in `SDK_ENDPOINTS`.
 */
import { isAborted } from "./abort";
import { appendQuery, resolveSameOrigin } from "./url";
import type { GeneratedMethods } from "./methods";
import type * as T from "./types";

export * from "./types";

export type { GeneratedMethods };

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://ivs.${DEFAULT_REGION}.amazonaws.com`;

/** Error thrown for every non-2xx response and every malformed JSON body. */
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

/**
 * Bearer-token source for signed deployments.
 *
 * `refresh` may be invoked by many concurrent requests at once; the client
 * collapses those calls into a single in-flight refresh (single-flight) so a
 * burst of requests never stamps the token endpoint with a mutex race.
 */
export interface TokenProvider {
  /** Token usable right now, or undefined when it must be refreshed first. */
  current(): string | undefined;
  /** Fetches a fresh token. */
  refresh(): Promise<string>;
  /** Drops the current token after the service answered 401. */
  invalidate?(): void;
}

/** Client configuration extended with an optional bearer-token provider. */
export interface IvsClientOptions extends T.IvsClientConfig {
  auth?: TokenProvider;
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const MAX_BACKOFF_MS = 2_000;
const BASE_DELAY_MS = 50;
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

/** Best-effort body decoding: JSON when possible, raw text otherwise. */
export function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Waits `ms`, settling early when `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0 || isAborted(signal)) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new Error("The retry delay was aborted"));
    }
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/** Milliseconds requested by a `Retry-After` header (delta-seconds or HTTP-date). */
export function parseRetryAfter(value: string | null): number | null {
  if (value === null) {
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1_000;
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return null;
  }
  return Math.max(0, at - Date.now());
}

/** Delay before the next attempt: honoured `Retry-After`, else exponential. */
export function backoffMs(attempt: number, retryAfter: string | null): number {
  const declared = parseRetryAfter(retryAfter);
  if (declared !== null) {
    return Math.min(declared, MAX_BACKOFF_MS);
  }
  return Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_BACKOFF_MS);
}

/** Client for the Amazon Interactive Video Service API. */
export class IvsClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly auth: TokenProvider | undefined;
  private pendingRefresh: Promise<string> | null = null;
  private staleToken = false;

  constructor(config: IvsClientOptions = {}) {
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
    this.auth = config.auth;
  }

  /** The configured service origin, without a trailing slash. */
  get origin(): string {
    return this.baseUrl;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Starts (or joins) the single in-flight token refresh. */
  private refreshToken(): Promise<string> {
    const provider = this.auth;
    if (provider === undefined) {
      return Promise.resolve("");
    }
    if (this.pendingRefresh === null) {
      this.pendingRefresh = provider.refresh().finally(() => {
        this.pendingRefresh = null;
      });
    }
    return this.pendingRefresh;
  }

  /** Token for the next attempt: cached when fresh, refreshed once when not. */
  private async bearerToken(): Promise<string | undefined> {
    const provider = this.auth;
    if (provider === undefined) {
      return undefined;
    }
    if (this.staleToken) {
      this.staleToken = false;
      return this.refreshToken();
    }
    const cached = provider.current();
    if (cached !== undefined && cached.length > 0) {
      return cached;
    }
    return this.refreshToken();
  }

  /** Decodes a body, rejecting truncated or malformed JSON. */
  private decode(operationId: string, response: Response, text: string): unknown {
    if (text.length === 0) {
      return undefined;
    }
    try {
      return JSON.parse(text) as unknown;
    } catch (error) {
      const contentType = (response.headers.get("Content-Type") ?? "").toLowerCase();
      const looksJson = contentType.includes("json") || /^[[{]/.test(text.trim());
      if (looksJson) {
        throw new IvsApiError(
          `Malformed JSON response for ${operationId}: ${(error as Error).message}`,
          response.status,
          text
        );
      }
      return text;
    }
  }

  /** Sends one operation, with timeout, abort, retry-with-backoff and token refresh. */
  private async request<R>(
    operationId: string,
    method: string,
    path: string,
    body: T.JsonObject | undefined,
    options?: T.RequestOptions
  ): Promise<R> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request aborted before sending ${operationId}`);
      }
      const token = await this.bearerToken();
      const controller = new AbortController();
      let timedOut = false;
      const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (token !== undefined) {
          headers.set("Authorization", `Bearer ${token}`);
        }
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        if (response.status === 401 && this.auth !== undefined && attempt < this.maxRetries) {
          this.auth.invalidate?.();
          this.staleToken = true;
          continue;
        }
        const decoded = this.decode(operationId, response, text);
        if (response.ok) {
          return decoded as R;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")), external);
          continue;
        }
        throw new IvsApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          decoded
        );
      } catch (error) {
        if (error instanceof IvsApiError) {
          throw error;
        }
        if (isAborted(external)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null), external);
          continue;
        }
        if (timedOut) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms for ${operationId}`);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(`Exhausted ${this.maxRetries + 1} attempts for ${operationId}`);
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
export function createClient(config: IvsClientOptions = {}): IvsClient {
  return new IvsClient(config);
}
