/**
 * Shared transport for AWS JSON 1.1 services.
 *
 * Every operation of such a service is an HTTP POST to the service root whose
 * selector travels in the `X-Amz-Target` header and whose payload is a JSON
 * body. This module owns the request pipeline (origin locking, paging query
 * parameters, timeouts, abort signals, retry with backoff and error decoding)
 * so a generated package only declares its operation ids and its domain types.
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */
import { appendQueryParams } from "./origin-lock";

/** Loose JSON object shape used for free-form payloads. */
export interface AwsJsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of a generated SDK endpoint manifest. */
export interface AwsEndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every generated SDK method. */
export interface AwsRequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration shared by every generated AWS JSON client. */
export interface AwsClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Service-wide defaults supplied by a generated package. */
export interface AwsClientDefaults {
  /** Base URL used when the caller does not configure one. */
  baseUrl: string;
  /** Value of the `X-Amz-Target` prefix, e.g. `Route53Resolver`. */
  target: string;
  /** Headers sent with every request. */
  headers?: Record<string, string>;
}

/** Error thrown for every non-2xx response of an AWS JSON service. */
export class AwsJsonError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "AwsJsonError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

/** Extracts the service error code from an AWS JSON error body. */
export function awsErrorCode(body: unknown): string | undefined {
  if (body !== null && typeof body === "object" && "__type" in body) {
    const raw = (body as Record<string, unknown>)["__type"];
    if (typeof raw === "string") {
      const at = raw.indexOf("#");
      return at < 0 ? raw : raw.slice(at + 1);
    }
  }
  return undefined;
}

/** Parses a response body, keeping the raw text when it is not JSON. */
export function parseAwsJsonBody(text: string): unknown {
  if (text.trim().length === 0) {
    return {};
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Promise-based delay used between retry attempts. */
export function awsSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
export function awsBackoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

const RETRYABLE_STATUS: readonly number[] = [429, 500, 502, 503, 504];

/**
 * Origin-locked URL resolution: a protocol-relative, backslash-smuggled or
 * absolute path can never redirect a signed request to a foreign host.
 */
export function resolveAwsOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error("Refusing to send a request to a foreign origin");
  }
  return url.toString();
}

/** Pagination fields lifted from a request body into the query string. */
export const AWS_PAGING_KEYS: readonly string[] = ["MaxResults", "NextToken"];

/** Appends the scalar pagination fields of `body` to `path`. */
export function awsPagingQuery(
  path: string,
  body: Readonly<Record<string, unknown>>,
  keys: readonly string[] = AWS_PAGING_KEYS
): string {
  const params: Record<string, string | number | undefined> = {};
  for (const key of keys) {
    const value = body[key];
    if (typeof value === "string" || typeof value === "number") {
      params[key] = value;
    }
  }
  return appendQueryParams(path, params);
}

/**
 * Base client for an AWS JSON service.
 *
 * A package subclasses it (to supply its own error type and response shape)
 * and installs one method per operation from its operation-id table.
 */
export class AwsJsonClient<TResult = AwsJsonObject> {
  private readonly baseUrl: string;
  private readonly target: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: AwsClientConfig, defaults: AwsClientDefaults) {
    this.baseUrl = (config.baseUrl ?? defaults.baseUrl).replace(/\/+$/, "");
    this.target = defaults.target;
    this.defaultHeaders = { Accept: "application/json", ...defaults.headers, ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Creates the error thrown for a non-2xx response; packages may override. */
  protected createError(message: string, status: number, body: unknown, code?: string): AwsJsonError {
    return new AwsJsonError(message, status, body, code);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveAwsOrigin(this.baseUrl, path);
  }

  /** Path of one operation, including its `X-Amz-Target` selector. */
  operationPath(operationId: string): string {
    return `/#X-Amz-Target=${this.target}.${operationId}`;
  }

  /**
   * Sends one operation, retrying throttling and transient failures with
   * `Retry-After` aware backoff while honouring timeouts and abort signals.
   */
  async request(
    operationId: string,
    body?: AwsJsonObject,
    options?: AwsRequestOptions
  ): Promise<TResult> {
    const url = this.buildUrl(awsPagingQuery(this.operationPath(operationId), body ?? {}));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (external !== undefined) {
        if (external.aborted) {
          controller.abort();
        }
        external.addEventListener("abort", onAbort);
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", `${this.target}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseAwsJsonBody(await response.text());
        if (response.ok) {
          return parsed as TResult;
        }
        if (
          external?.aborted !== true &&
          RETRYABLE_STATUS.includes(response.status) &&
          attempt < this.maxRetries
        ) {
          await awsSleep(awsBackoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw this.createError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed,
          awsErrorCode(parsed)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof AwsJsonError || external?.aborted === true) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await awsSleep(awsBackoffMs(attempt, null));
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
}

/** Runtime shape of one table-driven SDK method. */
export type AwsInvoke<TResult> = (
  body?: AwsJsonObject,
  options?: AwsRequestOptions
) => Promise<TResult>;

/** Installs one prototype method per operation id of a table. */
export function installAwsOperations<TResult>(
  prototype: object,
  operationIds: readonly string[],
  methodNameOf: (operationId: string) => string
): void {
  const target = prototype as unknown as Record<string, AwsInvoke<TResult>>;
  for (const operationId of operationIds) {
    target[methodNameOf(operationId)] = function (
      this: AwsJsonClient<TResult>,
      body?: AwsJsonObject,
      options?: AwsRequestOptions
    ): Promise<TResult> {
      return this.request(operationId, body, options);
    };
  }
}
