/**
 * Generic AWS JSON-RPC transport shared by generated SDK packages.
 *
 * Every operation of an AWS JSON service is a POST to the service root whose
 * selector travels in the `X-Amz-Target` header, so this client carries one
 * request loop (timeouts, abort signals, retry with backoff, origin locking,
 * header validation and payload hardening) and a package only installs thin
 * per-operation methods on top of it.
 */
import { appendQuery } from "./query";
import { UnsafeInputError, assertSafeHeader, hardenPayload, redactSecrets } from "./security";
import { resolveSameOrigin } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of a package endpoint manifest. */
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

/** Configuration shared by every generated client. */
export interface AwsJsonClientConfig {
  /** Service root the client is locked to. */
  baseUrl: string;
  /** `X-Amz-Target` prefix, e.g. `DirectoryService_20150416`. */
  serviceTargetPrefix: string;
  /** JSON content type of the service, e.g. `application/x-amz-json-1.1`. */
  contentType?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class AwsJsonApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(redactSecrets(message));
    this.name = "AwsJsonApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Body keys that OpenAPI also accepts as query parameters. */
const QUERY_KEYS = ["Limit", "NextToken"] as const;

function parseBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function errorCode(body: unknown): string | undefined {
  if (body === null || typeof body !== "object") {
    return undefined;
  }
  const record = body as Record<string, unknown>;
  for (const key of ["__type", "code", "Code"]) {
    const raw = record[key];
    if (typeof raw !== "string" || raw.length === 0) {
      continue;
    }
    const hash = raw.indexOf("#");
    const scoped = hash < 0 ? raw : raw.slice(hash + 1);
    const colon = scoped.lastIndexOf(":");
    return colon < 0 ? scoped : scoped.slice(colon + 1);
  }
  return undefined;
}

function isAborted(signal: AbortSignal | undefined): boolean {
  return signal !== undefined && signal.aborted;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Transport for one AWS JSON service.
 *
 * Every request is origin-locked, every header is validated against CRLF
 * injection, and every payload is hardened against prototype pollution.
 */
export class AwsJsonTargetClient {
  private readonly baseUrl: string;
  private readonly serviceTargetPrefix: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AwsJsonClientConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.serviceTargetPrefix = config.serviceTargetPrefix;
    const headers: Record<string, string> = {
      "Content-Type": config.contentType ?? "application/x-amz-json-1.1",
      Accept: "application/json",
    };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(key, value);
      headers[key] = value;
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: string): string {
    return `/#X-Amz-Target=${this.serviceTargetPrefix}.${operationId}`;
  }

  /** Creates the error raised for a non-2xx response; packages may refine it. */
  protected makeError(message: string, status: number, body: unknown, code?: string): Error {
    return new AwsJsonApiError(message, status, body, code);
  }

  private async invoke<T>(
    operationId: string,
    body: JsonObject | undefined,
    options?: RequestOptions,
    query?: Record<string, string | number | undefined>
  ): Promise<T> {
    const path = appendQuery(this.operationPath(operationId), query ?? {});
    const url = this.buildUrl(path);
    const safeBody = body === undefined ? undefined : hardenPayload(body);
    const payload = safeBody === undefined ? undefined : JSON.stringify(safeBody);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(external)) {
        throw new Error(`Request for ${operationId} aborted before it was sent`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${this.serviceTargetPrefix}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          assertSafeHeader(key, value);
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        const retryable = [429, 500, 502, 503, 504].includes(response.status) && attempt < this.maxRetries;
        if (retryable && !isAborted(external)) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw this.makeError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          errorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AwsJsonApiError || error instanceof UnsafeInputError || isAborted(external)) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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
   * Sends one operation and resolves with its parsed JSON response.
   * `body` is optional: operations without parameters may be called with only
   * request options. Pagination keys are mirrored into the query string.
   */
  call<T = JsonObject>(
    operationId: string,
    body?: JsonObject | RequestOptions,
    options?: RequestOptions
  ): Promise<T> {
    const isOptions =
      options === undefined &&
      body !== undefined &&
      !("DirectoryId" in body) &&
      ("signal" in body || "headers" in body);
    const payload = isOptions ? undefined : (body as JsonObject | undefined);
    const requestOptions = isOptions ? (body as RequestOptions) : options;
    const query: Record<string, string | number | undefined> = {};
    for (const key of QUERY_KEYS) {
      const value = payload?.[key];
      if (typeof value === "string" || typeof value === "number") {
        query[key] = value;
      }
    }
    return this.invoke<T>(operationId, payload, requestOptions, query);
  }
}

/** Signature of one generated SDK method. */
export type EndpointMethod = (
  body?: JsonObject | RequestOptions,
  options?: RequestOptions
) => Promise<JsonObject>;

/** Runtime method installed for one operation. */
export type Callable = (body?: JsonObject | RequestOptions, options?: RequestOptions) => Promise<JsonObject>;

/** Installs one operation method on a client prototype. */
export function installEndpointMethod(
  target: Record<string, unknown>,
  operationId: string,
  bare = false
): void {
  const method = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  target[method] = function endpoint(
    this: AwsJsonTargetClient,
    body?: JsonObject | RequestOptions,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.call(operationId, bare ? undefined : body, options);
  };
}

/** Installs one method per operation id; `bare` operations take no body. */
export function installEndpointMethods(
  target: Record<string, unknown>,
  operationIds: readonly string[],
  bare: ReadonlySet<string> = new Set()
): void {
  for (const operationId of operationIds) {
    installEndpointMethod(target, operationId, bare.has(operationId));
  }
}
