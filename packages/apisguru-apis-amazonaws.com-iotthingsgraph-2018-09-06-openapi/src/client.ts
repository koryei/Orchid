/**
 * Zero-dependency TypeScript SDK for AWS IoT Things Graph (2018-09-06).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a POST to the service root carrying an
 * `X-Amz-Target` selector and a JSON body, so the 35 operations share one
 * generic request function and one compact operation table.
 *
 * Public types live in `./types` and are erased at build time; this file holds
 * only the runtime, which keeps the shipped bundle small.
 */
import {
  assertHeaderSafe,
  assertSafeQueryValue,
  assertSafeRelativePath,
  normalizeBaseUrl,
  redactedError,
  sanitizeHeaders,
  sanitizeJsonValue,
} from "./hardening";
import type {
  EndpointSpec,
  JsonObject,
  OperationId,
  RequestOptions,
  ThingsGraphClientConfig,
  ThingsGraphOperations,
} from "./types";

export type * from "./types";

/** Error thrown for every non-2xx response. */
export class ThingsGraphApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "ThingsGraphApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iotthingsgraph.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_TARGET_PREFIX = "IotThingsGraphFrontEndService";

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const MAX_DELAY = 2000;
const TARGET = "X-Amz-Target";
const FOREIGN = "foreign origin";

/**
 * Every operation, one compact row per endpoint: `operationId[:paging]`.
 *
 * `paging` marks operations that carry `maxResults` / `nextToken` as query
 * parameters. The table is the single source of truth for
 * {@link OPERATION_IDS}, {@link SDK_ENDPOINTS}, the client methods and the MCP
 * tools, so an operation is added exactly once.
 */
const ROWS: ReadonlyArray<readonly string[]> = [
  "AssociateEntityToThing",
  "CreateFlowTemplate",
  "CreateSystemInstance",
  "CreateSystemTemplate",
  "DeleteFlowTemplate",
  "DeleteNamespace",
  "DeleteSystemInstance",
  "DeleteSystemTemplate",
  "DeploySystemInstance",
  "DeprecateFlowTemplate",
  "DeprecateSystemTemplate",
  "DescribeNamespace",
  "DissociateEntityFromThing",
  "GetEntities",
  "GetFlowTemplate",
  "GetFlowTemplateRevisions:p",
  "GetNamespaceDeletionStatus",
  "GetSystemInstance",
  "GetSystemTemplate",
  "GetSystemTemplateRevisions:p",
  "GetUploadStatus",
  "ListFlowExecutionMessages:p",
  "ListTagsForResource:p",
  "SearchEntities:p",
  "SearchFlowExecutions:p",
  "SearchFlowTemplates:p",
  "SearchSystemInstances:p",
  "SearchSystemTemplates:p",
  "SearchThings:p",
  "TagResource",
  "UndeploySystemInstance",
  "UntagResource",
  "UpdateFlowTemplate",
  "UpdateSystemTemplate",
  "UploadEntityDefinitions",
].map((row) => row.split(":"));

/** Every operation of the OpenAPI document, in specification order. */
export const OPERATION_IDS: readonly OperationId[] = ROWS.map(([id = ""]) => id);

/** Path of one operation, including its `X-Amz-Target` selector. */
export function operationPath(operationId: OperationId): string {
  if (!/^[A-Za-z]\w*$/.test(operationId)) {
    throw new Error("malformed operation id");
  }
  return `/#${TARGET}=${SERVICE_TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: operationPath(operationId),
  operationId,
}));

/**
 * Inserts query parameters before the `#fragment` of `path` so pagination
 * parameters stay on the wire without disturbing the operation selector.
 * Values are validated first: CRLF, backslashes, encoded separators and `..`
 * segments are refused (query-injection guard).
 */
export function appendQuery(
  path: string,
  params: Record<string, string | number | undefined>
): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      const text = String(value);
      assertSafeQueryValue(key, text);
      entries.push([key, text]);
    }
  }
  if (entries.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${new URLSearchParams(entries).toString()}${tail}`;
}

/**
 * Resolves `path` against `baseUrl`, refusing anything that could escape the
 * base origin: absolute URLs, protocol-relative paths, backslash-smuggled or
 * percent-encoded ones (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(normalizeBaseUrl(baseUrl));
  assertSafeRelativePath(path);
  const url = new URL(path.startsWith("/") ? path : `/${path}`, base.origin);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN);
  }
  return url.toString();
}

/**
 * Parses a body defensively: an empty body (204, or a bare 200) becomes `{}`,
 * valid JSON is decoded, and anything else is returned as the raw text so the
 * caller can still surface the server's message.
 */
export function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Extracts the AWS error code (`__type`) from a parsed error body. */
export function errorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as JsonObject)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

/** Waits `ms`, rejecting as soon as `signal` aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    function stop(): void {
      clearTimeout(timer);
      reject(new Error("The operation was aborted"));
    }
    if (signal?.aborted === true) {
      stop();
    } else {
      signal?.addEventListener("abort", stop, { once: true });
    }
  });
}

/**
 * Computes the delay before the next attempt.
 *
 * `Retry-After` may be a number of seconds or an HTTP date; both forms are
 * honoured, negative or unparseable values fall back to linear backoff, and
 * every delay is capped so a hostile header cannot stall the client.
 */
export function backoffMs(
  attempt: number,
  baseDelayMs: number,
  retryAfter: string | null,
  maxDelayMs: number = MAX_DELAY,
  now: number = Date.now()
): number {
  let delay: number | null = null;
  if (retryAfter !== null) {
    const trimmed = retryAfter.trim();
    if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
      delay = Number(trimmed) * 1000;
    } else if (trimmed.length <= 64) {
      const at = Date.parse(trimmed);
      if (Number.isFinite(at)) {
        delay = at - now;
      }
    }
  }
  if (delay === null || !Number.isFinite(delay) || delay < 0) {
    return baseDelayMs * (attempt + 1);
  }
  return Math.min(delay, maxDelayMs);
}

/** Lower-camel-case form of an operation identifier. */
export function methodName(operationId: OperationId): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/**
 * Client for AWS IoT Things Graph.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, one-shot
 * credential refresh) live in {@link ThingsGraphClient.request}; every method
 * is generated from the operation table so no endpoint is hand-written.
 */
export class ThingsGraphClient {
  private readonly u: string;
  private readonly h: Record<string, string>;
  private readonly f: typeof globalThis.fetch;
  private readonly t: number;
  private readonly r: number;
  private readonly d: number;
  private readonly a: (() => Promise<string | undefined>) | undefined;
  private readonly s: AbortSignal | undefined;
  private i: Promise<string | undefined> | null = null;
  private readonly k: string[] = [];

  constructor(config: ThingsGraphClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.u = normalizeBaseUrl(config.baseUrl ?? `https://iotthingsgraph.${region}.amazonaws.com`);
    this.h = {
      "Content-Type": "application/x-amz-json-1.1",
      Accept: "application/json",
      ...sanitizeHeaders(config.headers ?? {}),
    };
    this.f = config.fetch ?? globalThis.fetch;
    this.t = config.timeoutMs ?? 15_000;
    this.r = config.maxRetries ?? 2;
    this.d = config.maxRetryDelayMs ?? MAX_DELAY;
    this.a = config.refreshAuthorization;
    this.s = config.signal;
    this.remember(this.h);
  }

  /** Records credential material so it can be scrubbed from error messages. */
  private remember(headers: Record<string, string>): void {
    for (const [name, value] of Object.entries(headers)) {
      if (/authorization|token|key|secret/i.test(name)) {
        for (const part of value.split(/\s+/)) {
          if (part.length >= 8 && !this.k.includes(part)) {
            this.k.push(part);
          }
        }
      }
    }
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.u, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: OperationId): string {
    return operationPath(operationId);
  }

  /**
   * Runs at most one credential refresh at a time: concurrent 401s share the
   * same promise, so a burst of failures cannot start a refresh storm.
   */
  private async refreshOnce(): Promise<string | undefined> {
    if (this.a === undefined) {
      return undefined;
    }
    if (this.i === null) {
      this.i = this.a()
        .then((credential) => {
          if (credential !== undefined) {
            assertHeaderSafe("Authorization", credential);
            this.h["Authorization"] = credential;
            this.remember({ Authorization: credential });
          }
          return credential;
        })
        .finally(() => {
          this.i = null;
        });
    }
    return this.i;
  }

  /** Header record for one attempt, validating caller supplied overrides. */
  private attemptHeaders(operationId: OperationId, extra: Record<string, string>): Headers {
    const headers = new Headers(this.h);
    headers.set(TARGET, `${SERVICE_TARGET_PREFIX}.${operationId}`);
    for (const [key, value] of Object.entries(sanitizeHeaders(extra))) {
      if (key.toLowerCase() === "x-amz-target") {
        throw new Error("refusing to override the X-Amz-Target header");
      }
      headers.set(key, value);
    }
    return headers;
  }

  /**
   * Performs one operation: builds the target path, applies the query
   * parameters, then runs the retry/timeout/refresh loop around a single
   * fetch call.
   */
  async request<T>(
    operationId: OperationId,
    body?: JsonObject,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(this.operationPath(operationId), query ?? {}));
    const payload = body === undefined ? undefined : JSON.stringify(sanitizeJsonValue(body));
    const external = options?.signal ?? this.s;
    let lastError: unknown;
    let authRetried = false;

    for (let attempt = 0; attempt <= this.r; attempt += 1) {
      const signal =
        external === undefined
          ? AbortSignal.timeout(this.t)
          : AbortSignal.any([AbortSignal.timeout(this.t), external]);
      try {
        const headers = this.attemptHeaders(operationId, options?.headers ?? {});
        const response = await this.f(url, {
          method: "POST",
          headers,
          body: payload,
          signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !authRetried && external?.aborted !== true) {
          authRetried = true;
          if ((await this.refreshOnce()) !== undefined) {
            attempt -= 1;
            continue;
          }
        }
        if (external?.aborted !== true && RETRYABLE.has(response.status) && attempt < this.r) {
          await sleep(
            backoffMs(attempt, 50, response.headers.get("Retry-After"), this.d),
            external
          );
          continue;
        }
        throw new ThingsGraphApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = redactedError(error, this.k);
        if (error instanceof ThingsGraphApiError || external?.aborted === true) {
          throw lastError;
        }
        if (attempt >= this.r) {
          throw lastError;
        }
        await sleep(backoffMs(attempt, 50, null, this.d), external);
      }
    }
    throw lastError;
  }
}

export interface ThingsGraphClient extends ThingsGraphOperations {}

for (const [operationId = "", flags = ""] of ROWS) {
  const paging = flags.includes("p");
  (ThingsGraphClient.prototype as unknown as Record<string, unknown>)[methodName(operationId)] =
    function dispatch(
      this: ThingsGraphClient,
      body: JsonObject = {},
      options?: RequestOptions
    ): Promise<unknown> {
      if (!paging) {
        return this.request(operationId, body, options);
      }
      const maxResults = body["maxResults"];
      const nextToken = body["nextToken"];
      return this.request(operationId, body, options, {
        maxResults: typeof maxResults === "number" ? maxResults : undefined,
        nextToken: typeof nextToken === "string" ? nextToken : undefined,
      });
    };
}

/** Creates a client with the given configuration. */
export function createClient(config: ThingsGraphClientConfig = {}): ThingsGraphClient {
  return new ThingsGraphClient(config);
}
