/**
 * Table-driven SDK client for the Azure Event Grid management plane.
 *
 * One generic `send` engine performs every request; each operation is a row of
 * the endpoint table. Only Web Standards are used: `fetch`, `URL`, `Headers`
 * and `AbortController`.
 */
import { RefreshingTokenSource, type TokenSource } from "./auth";
import { ENDPOINT_ROWS, type OperationName } from "./endpoints";
import {
  SecurityError,
  safeBaseUrl,
  safeHeaderName,
  safeHeaderValue,
  safeJsonParse,
  safeJsonStringify,
  safeScope,
  safeSegment,
  scrubSecrets,
} from "./security";
import type {
  ClientOptions,
  CommonParams,
  EventSubscriptionListQueryParams,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "./types";

/** Error thrown for non-2xx responses or malformed payloads. */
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

/** Error thrown when the caller aborts before or during a request. */
export class AbortError extends Error {
  constructor(message = "The request was aborted") {
    super(message);
    this.name = "AbortError";
  }
}

/**
 * Parameters accepted by a generated method: the known query parameters plus
 * any path parameter of the operation being called.
 */
export interface OperationParams extends CommonParams, EventSubscriptionListQueryParams {
  readonly [key: string]: unknown;
}

/** Signature shared by every generated SDK method. */
export type OperationMethod = (
  params?: OperationParams,
  second?: unknown,
  third?: RequestOptions
) => Promise<unknown>;

/** Generated method surface: one method per row of the endpoint table. */
export type OrchidOperations = { [K in OperationName]: OperationMethod };

function fail(message: string): never {
  throw new Error(message);
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}

/** Expand `{name}` placeholders, validating each value before encoding it. */
function buildPath(template: string, params: OperationParams): string {
  const values = params as Record<string, string | undefined>;
  return template.replace(/\{([^}]+)\}/g, (_match: string, name: string) =>
    name === "scope" ? safeScope(values[name]) : safeSegment(values[name], name)
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (!text) {
    return undefined;
  }
  if (ok) {
    return safeJsonParse(text, "response");
  }
  try {
    return safeJsonParse(text, "error response");
  } catch (error) {
    if (error instanceof SecurityError && error.message.startsWith("Prototype pollution")) {
      throw error;
    }
    return text;
  }
}

/** Parse a `Retry-After` header expressed either in seconds or as an HTTP date. */
export function parseRetryAfter(value: string | null, now = Date.now()): number | undefined {
  if (value === null) {
    return undefined;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return Math.max(0, Number(trimmed) * 1000);
  }
  const at = Date.parse(trimmed);
  if (Number.isNaN(at)) {
    return undefined;
  }
  return Math.max(0, at - now);
}

/** HTTP statuses that are retried with backoff. */
const RETRYABLE = [429, 502, 503, 504];

/** Operations that carry a request body. */
const HAS_BODY = new Set(["PUT", "POST", "PATCH"]);

/**
 * Typed client for the Azure Event Grid management plane.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const topics = await client.topicsListByResourceGroup({ subscriptionId, resourceGroupName });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenSource: TokenSource | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const base = safeBaseUrl(options.baseUrl ?? "https://management.azure.com");
    this.baseUrl = base.toString().replace(/\/$/, "");
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? "2019-02-01-preview";
    this.accessToken = options.accessToken;
    this.tokenSource = options.tokenSource;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxDelayMs = options.maxDelayMs ?? 2_000;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    if (!path.startsWith("/")) {
      fail("Endpoint path must be absolute");
    }
    if (/^\/\//.test(path) || /[\\\u0000-\u001f\u007f]/.test(path)) {
      fail("Unsafe endpoint path");
    }
    const url = new URL(`${this.baseUrl}${path}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      fail(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      fail("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Scrub this client's credentials out of any message before it escapes. */
  private redact(message: string, extra?: string): string {
    const secrets: (string | undefined)[] = [this.accessToken, extra];
    for (const value of Object.values(this.headers)) {
      secrets.push(value);
    }
    return scrubSecrets(message, secrets);
  }

  private async buildHeaders(): Promise<Headers> {
    const headers = new Headers({ Accept: "application/json" });
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(safeHeaderName(key), safeHeaderValue(key, value));
    }
    const token = this.accessToken ?? (this.tokenSource ? await this.tokenSource.getToken() : undefined);
    if (token !== undefined) {
      headers.set("Authorization", `Bearer ${safeHeaderValue("Authorization", token)}`);
    }
    return headers;
  }

  private async send<T>(
    method: string,
    template: string,
    params: OperationParams,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const signal = options.signal;
    if (signal?.aborted) {
      throw new AbortError();
    }
    const path = buildPath(template, params);
    const url = this.buildUrl(path, {
      "api-version": params.apiVersion ?? this.apiVersion,
      $filter: params.filter,
      $top: params.top,
      label: params.label,
    });
    const serialized = body === undefined ? undefined : safeJsonStringify(body);

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      let delay = Math.min(this.baseDelayMs * 2 ** attempt, this.maxDelayMs);
      try {
        const headers = await this.buildHeaders();
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serialized !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serialized;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        const retryAfter = parseRetryAfter(response.headers.get("Retry-After"));
        if (retryAfter !== undefined) {
          delay = Math.min(retryAfter, this.maxDelayMs);
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
          await sleep(delay);
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (signal?.aborted) {
          throw new AbortError(this.redact(errorText(error)));
        }
        if (attempt >= this.maxRetries) {
          throw new Error(this.redact(errorText(error)));
        }
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
      await sleep(delay);
    }
  }

  /** Invoke one operation of the table by method name. */
  call(
    name: OperationName,
    params: OperationParams = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const row = ENDPOINT_ROWS.find((entry) => entry[3] === name);
    if (row === undefined) {
      throw new Error(`Unknown operation: ${name}`);
    }
    return this.send(row[0], row[1], params, options, body);
  }
}

/** Generated typed methods, one per row of the endpoint table. */
export interface OrchidClient extends OrchidOperations {}

for (const row of ENDPOINT_ROWS) {
  const name = row[3];
  const takesBody = HAS_BODY.has(row[0]);
  Object.defineProperty(OrchidClient.prototype, name, {
    value(this: OrchidClient, params: OperationParams = {}, second?: unknown, third?: RequestOptions): Promise<unknown> {
      if (takesBody) {
        const body = second === undefined ? params.body : second;
        return this.call(name, params, body, third ?? {});
      }
      return this.call(name, params, undefined, (second as RequestOptions | undefined) ?? {});
    },
    configurable: true,
    writable: true,
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Convenience factory for a single-flight rotating token source. */
export function createTokenSource(refresh: () => Promise<string>, initialToken?: string): RefreshingTokenSource {
  return new RefreshingTokenSource({ refresh, initialToken });
}

export { RefreshingTokenSource, type TokenSource };
