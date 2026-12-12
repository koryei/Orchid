/**
 * Request engine of the CDN SDK: origin-pinned URL building, path expansion,
 * bearer-token coalescing, bounded retries with `Retry-After` backoff, and
 * per-attempt timeouts with abort forwarding.
 */
import type {
  ApiMethod,
  ApiMethods,
  ApiParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  QueryValue,
  RequestOptions,
} from "./api-params";
import { BODY_METHODS, SDK_ENDPOINTS } from "./endpoints";
import {
  encodeSegment,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizeQueryKey,
  sanitizeQueryValue,
} from "./guards";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-10-12";
const PATH_PARAM_PATTERN = /\{(\w+)\}/g;
/** Maximum accepted response body size in characters. */
const MAX_BODY_LENGTH = 8 * 1024 * 1024;
/** Statuses worth retrying: throttling plus transient gateway failures. */
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Delay before the next attempt, honouring a bounded `Retry-After` header. */
function retryDelay(retryAfter: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = Number(retryAfter ?? "0");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2_000);
  }
  return baseDelayMs * (attempt + 1);
}

/** `Profiles_ListByResourceGroup` -> `profilesListByResourceGroup`. */
function camelCase(operationId: string): string {
  const pascal = operationId.replace(/_(\w)/g, (_match: string, next: string) => next.toUpperCase());
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

/** Interpolate and encode every `{param}` placeholder of a route path. */
function fillPath(path: string, params: ApiParams | undefined): string {
  return path.replace(PATH_PARAM_PATTERN, (_match: string, name: string) =>
    encodeSegment(params?.[name as keyof ApiParams] ?? "", name)
  );
}

/** Build a same-origin URL, validating every query key and value. */
export function buildClientUrl(baseUrl: string, path: string, query?: Record<string, QueryValue>): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const url = new URL(`${base}${path.startsWith("/") ? path : `/${path}`}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(sanitizeQueryKey(key), sanitizeQueryValue(String(value)));
    }
  }
  return url;
}

/** Decode a response body, bounding its size and rejecting deep nesting. */
function parseClientBody(text: string, ok: boolean, redact: (value: string) => string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  const status = ok ? 200 : 0;
  if (text.length > MAX_BODY_LENGTH) {
    throw new ApiError("Response body exceeds the maximum accepted length", status, undefined);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, redact(text));
    }
    return redact(text);
  }
  try {
    return sanitizeJson(parsed);
  } catch {
    throw new ApiError("Malformed JSON response: nesting too deep", status, undefined);
  }
}

/**
 * Typed client for the Azure CDN Management API. Every OpenAPI operation is
 * bound as a method named after its camel-cased operation id.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const profiles = await client.profilesList({ subscriptionId: "sub" });
 */
class ClientBase {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private cachedToken: string | undefined;
  private refreshInFlight: Promise<string> | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const methods = this as unknown as Record<string, ApiMethod>;
    for (const endpoint of SDK_ENDPOINTS) {
      const withBody = BODY_METHODS.has(endpoint.method);
      methods[camelCase(endpoint.operationId)] = (...args: unknown[]): Promise<unknown> => {
        const params = args[0] as ApiParams | undefined;
        return withBody
          ? this.send(endpoint, params, args[2] as RequestOptions | undefined, args[1])
          : this.send(endpoint, params, args[1] as RequestOptions | undefined);
      };
    }
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildClientUrl(this.baseUrl, path, query);
  }

  /** The bearer token in effect right now, if any. */
  currentToken(): string | undefined {
    return this.cachedToken ?? this.accessToken;
  }

  /**
   * Resolve the bearer token, coalescing concurrent refreshes so a burst of
   * parallel requests triggers exactly one provider invocation.
   */
  async resolveToken(): Promise<string | undefined> {
    if (!this.tokenProvider) {
      return this.accessToken;
    }
    if (this.cachedToken !== undefined) {
      return this.cachedToken;
    }
    if (this.refreshInFlight === undefined) {
      this.refreshInFlight = this.tokenProvider()
        .then((token) => {
          this.cachedToken = token;
          return token;
        })
        .finally(() => {
          this.refreshInFlight = undefined;
        });
    }
    return this.refreshInFlight;
  }

  private redactError(error: unknown, token: string | undefined): Error {
    if (error instanceof Error) {
      const safe = redactSecrets(error.message, token);
      if (error instanceof ApiError) {
        return new ApiError(safe, error.status, sanitizeJson(error.body));
      }
      return new Error(safe);
    }
    return new Error("Unknown error");
  }

  /**
   * Interpolate the ARM scope, attach the default `api-version`, execute the
   * call and retry the transient statuses. Path validation happens inside
   * this async frame, so hostile path parameters surface as a rejection.
   */
  private async send<T>(
    endpoint: EndpointSpec,
    params: ApiParams | undefined,
    options?: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const method = endpoint.method;
    const path = fillPath(endpoint.path, params);
    const url = this.buildUrl(path, { "api-version": params?.apiVersion ?? this.apiVersion });
    const token = await this.resolveToken();
    const redact = (value: string): string => redactSecrets(value, token);
    const payload = body === undefined ? undefined : sanitizeJson(body);
    const signal = options?.signal;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers: Record<string, string> = {};
        for (const [key, value] of Object.entries(this.headers)) {
          headers[sanitizeHeaderName(key)] = sanitizeHeaderValue(value);
        }
        headers.Accept = "application/json";
        if (token !== undefined) {
          headers.Authorization = `Bearer ${sanitizeHeaderValue(token)}`;
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers["Content-Type"] = "application/json";
          init.body = JSON.stringify(payload);
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseClientBody(await response.text(), response.ok, redact);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs));
          continue;
        }
        throw new ApiError(redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw this.redactError(error, token);
        }
        if (attempt === this.maxRetries) {
          throw this.redactError(error, token);
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw new Error(redact(`Request failed: ${method} ${path}`));
  }
}

/** Typed client: the runtime base plus one method per OpenAPI operation. */
export type OrchidClient = ClientBase & ApiMethods;

/** Constructor of the typed client. */
export const OrchidClient: new (options?: ClientOptions) => OrchidClient =
  ClientBase as unknown as new (options?: ClientOptions) => OrchidClient;

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
