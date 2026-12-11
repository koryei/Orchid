/**
 * Zero-dependency TypeScript SDK for the Amazon Interactive Video Service API
 * (ivs, 2020-07-14). Every operation is one compact table row and the SDK
 * methods, `SDK_ENDPOINTS` and the MCP tools all derive from that table.
 */
import { isAborted } from "./abort";
import {
  assertHeader,
  assertSafePathValue,
  stringifyBody,
} from "./safety";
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
 * Bearer-token source for signed deployments. `refresh` may be invoked by many
 * concurrent requests at once; the client collapses those into one in-flight
 * refresh so a burst never stamps the token endpoint with a mutex race.
 */
export interface TokenProvider {
  current(): string | undefined;
  refresh(): Promise<string>;
  invalidate?(): void;
}

export interface IvsClientOptions extends T.IvsClientConfig {
  auth?: TokenProvider;
}

const TAGS = "/tags/{resourceArn}";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);

/**
 * One operation per line. A line starting with "/" is a POST whose operation id
 * is the path without its leading slash; otherwise it is `METHOD path` or
 * `METHOD path=operationId`.
 */
const TABLE = `/BatchGetChannel
/BatchGetStreamKey
/BatchStartViewerSessionRevocation
/CreateChannel
/CreateRecordingConfiguration
/CreateStreamKey
/DeleteChannel
/DeletePlaybackKeyPair
/DeleteRecordingConfiguration
/DeleteStreamKey
/GetChannel
/GetPlaybackKeyPair
/GetRecordingConfiguration
/GetStream
/GetStreamKey
/GetStreamSession
/ImportPlaybackKeyPair
/ListChannels
/ListPlaybackKeyPairs
/ListRecordingConfigurations
/ListStreamKeys
/ListStreamSessions
/ListStreams
GET /tags/{resourceArn}=ListTagsForResource
POST /tags/{resourceArn}=TagResource
/PutMetadata
/StartViewerSessionRevocation
/StopStream
DELETE /tags/{resourceArn}#tagKeys=UntagResource
/UpdateChannel`.split("\n");

function row(line: string): readonly [string, string, string] {
  const at = line.indexOf(" ");
  const method = at < 0 ? "POST" : line.slice(0, at);
  const rest = at < 0 ? line : line.slice(at + 1);
  const eq = rest.indexOf("=");
  return eq < 0
    ? [method, rest, rest.slice(1)]
    : [method, rest.slice(0, eq), rest.slice(eq + 1)];
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly T.EndpointSpec[] = TABLE.map(row).map(
  ([method, path, operationId]) => ({ method, path, operationId })
);

/** Waits `ms` before the next attempt. */
function sleep(ms: number): Promise<void> {
  return ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));
}

/** Milliseconds requested by a `Retry-After` header (delta-seconds or HTTP-date). */
export function parseRetryAfter(value: string | null): number | null {
  const trimmed = (value ?? "").trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1_000;
  }
  const at = Date.parse(trimmed);
  return Number.isNaN(at) ? null : Math.max(0, at - Date.now());
}

/** Delay before the next attempt: honoured `Retry-After`, else exponential. */
export function backoffMs(attempt: number, retryAfter: string | null): number {
  const declared = parseRetryAfter(retryAfter);
  return Math.min(declared ?? 50 * 2 ** attempt, 2_000);
}

/** Decodes a body, rejecting truncated or malformed JSON. */
function decode(op: string, response: Response, text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    const type = (response.headers.get("Content-Type") ?? "").toLowerCase();
    if (type.includes("json") || /^[[{]/.test(text.trim())) {
      throw new IvsApiError(`Malformed JSON response for ${op}`, response.status, text);
    }
    return text;
  }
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
  private pending: Promise<string> | null = null;
  private stale = false;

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

  /**
   * Resolves a relative endpoint path against the configured base URL.
   *
   * @throws Error when the path would escape the configured origin.
   */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Starts (or joins) the single in-flight token refresh. */
  private token(provider: TokenProvider): Promise<string> {
    if (this.pending === null) {
      this.pending = provider.refresh().finally(() => {
        this.pending = null;
      });
    }
    return this.pending;
  }

  /** Token for the next attempt: cached when fresh, refreshed once when not. */
  private async bearerToken(): Promise<string | undefined> {
    const provider = this.auth;
    if (provider === undefined) {
      return undefined;
    }
    if (this.stale) {
      this.stale = false;
      return this.token(provider);
    }
    const cached = provider.current();
    if (cached !== undefined && cached.length > 0) {
      return cached;
    }
    return this.token(provider);
  }

  /** Sends one operation with timeout, abort, retry-with-backoff and token refresh. */
  async send<R>(
    op: string,
    method: string,
    path: string,
    body: T.JsonObject | undefined,
    options?: T.RequestOptions
  ): Promise<R> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : stringifyBody(body);
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request aborted before sending ${op}`);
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
          assertHeader(key, value);
          headers.set(key, value);
        }
        for (const [key, value] of headers.entries()) {
          assertHeader(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        if (response.status === 401 && this.auth !== undefined && attempt < this.maxRetries) {
          this.auth.invalidate?.();
          this.stale = true;
          continue;
        }
        const decoded = decode(op, response, text);
        if (response.ok) {
          return decoded as R;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new IvsApiError(`HTTP ${response.status} for ${op}`, response.status, decoded);
      } catch (error) {
        if (error instanceof IvsApiError || isAborted(external)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        if (timedOut) {
          throw new Error(`Request timed out after ${this.timeoutMs}ms for ${op}`);
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw new Error(`Exhausted ${this.maxRetries + 1} attempts for ${op}`);
  }

  /** Gets information about Amazon Web Services tags for the specified ARN. */
  listTagsForResource(r: string, o?: T.RequestOptions): Promise<T.ListTagsForResourceResponse> {
    assertSafePathValue(r);
    const path = TAGS.replace("{resourceArn}", encodeURIComponent(r));
    return this.send("ListTagsForResource", "GET", path, undefined, o);
  }

  /** Adds or updates tags for the Amazon Web Services resource with the specified ARN. */
  tagResource(
    r: string,
    b: T.TagResourceRequest,
    o?: T.RequestOptions
  ): Promise<T.TagResourceResponse> {
    assertSafePathValue(r);
    const path = TAGS.replace("{resourceArn}", encodeURIComponent(r));
    return this.send("TagResource", "POST", path, b, o);
  }

  /** Removes tags from the resource with the specified ARN. */
  untagResource(
    r: string,
    q: T.UntagResourceQuery,
    o?: T.RequestOptions
  ): Promise<T.UntagResourceResponse> {
    assertSafePathValue(r);
    const arn = encodeURIComponent(r);
    const path = appendQuery(`${TAGS}#tagKeys`.replace("{resourceArn}", arn), {
      tagKeys: q.tagKeys,
    });
    return this.send("UntagResource", "DELETE", path, undefined, o);
  }
}

/** The typed SDK surface: hand-written helpers plus the generated operations. */
export interface IvsClient extends GeneratedMethods {}

for (const { method, path, operationId } of SDK_ENDPOINTS) {
  if (method !== "POST" || path.includes("{")) {
    continue;
  }
  const generated = function (
    this: IvsClient,
    body?: T.JsonObject,
    options?: T.RequestOptions
  ): Promise<unknown> {
    return this.send(operationId, method, path, body ?? {}, options);
  };
  const key = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  (IvsClient.prototype as unknown as Record<string, unknown>)[key] = generated;
}

/** Creates a client with the given configuration. */
export function createClient(config: IvsClientOptions = {}): IvsClient {
  return new IvsClient(config);
}
