/**
 * Generic Azure Batch style client transport.
 *
 * The generated package declares its operation table and extends
 * {@link BatchClient}; every transport concern (origin locking, OData query
 * building, conditional headers, single-flight credential rotation, timeouts,
 * abort forwarding and retry with `Retry-After` aware backoff) lives here.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import {
  ApiError,
  DEFAULT_MAX_RETRY_AFTER_MS,
  assertQueryValue,
  batchHeadersFrom,
  batchQueryFrom,
  buildBatchPath,
  conditionalHeaders,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  safeJsonStringify,
  safeParseBody,
  type BatchOptions,
  type BatchResponse,
  type CallSpec,
  type ClientOptions,
  type CredentialRefresh,
  type FetchLike,
  type QueryValue,
  type RequestOptions,
} from "./batch-kit";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Default API root of the service. */
export const DEFAULT_BATCH_BASE_URL = "https://azure.local";

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for an Azure Batch style service.
 *
 * @example
 * const client = new BatchClient({ baseUrl: "https://account.region.batch.azure.com" });
 * const jobs = await client.jobList({ filter: "state eq 'active'" });
 */
export class BatchClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxRetryAfterMs: number;
  private readonly fetchFn: FetchLike;
  private readonly refreshCredential: ((current: string | undefined) => Promise<CredentialRefresh> | CredentialRefresh) | undefined;
  private readonly credentialTtlMs: number;
  private activeCredential: string | undefined;
  private credentialExpiresAt = 0;
  private refreshPromise: Promise<string | undefined> | null = null;

  constructor(options: ClientOptions = {}, defaultApiVersion = "") {
    this.baseUrl = options.baseUrl ?? DEFAULT_BATCH_BASE_URL;
    this.apiVersion = options.apiVersion ?? defaultApiVersion;
    this.activeCredential = options.credential;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxRetryAfterMs = options.maxRetryAfterMs ?? DEFAULT_MAX_RETRY_AFTER_MS;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.refreshCredential = options.refreshCredential;
    this.credentialTtlMs = options.credentialTtlMs ?? 60_000;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const baseUrl = new URL(base);
    if (baseUrl.protocol !== "https:" && baseUrl.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${baseUrl.protocol}`);
    }
    if (baseUrl.username !== "" || baseUrl.password !== "") {
      throw new Error("Credentials in the base URL are not allowed");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("Credentials in the request URL are not allowed");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        assertQueryValue(key, value);
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /**
   * Return a live credential, refreshing it at most once concurrently.
   * Every caller that arrives during a refresh shares the same promise, so a
   * token can never be rotated twice or leak between racing requests.
   */
  async credentialValue(force = false): Promise<string | undefined> {
    if (this.refreshCredential === undefined) {
      return this.activeCredential;
    }
    const expired = Date.now() >= this.credentialExpiresAt;
    if (!force && !expired && this.activeCredential !== undefined) {
      return this.activeCredential;
    }
    if (this.refreshPromise === null) {
      const refresh = this.refreshCredential;
      const pending = (async (): Promise<string | undefined> => {
        const next = await refresh(this.activeCredential);
        this.activeCredential = next.credential;
        this.credentialExpiresAt = next.expiresAt ?? Date.now() + this.credentialTtlMs;
        return this.activeCredential;
      })();
      this.refreshPromise = pending;
      try {
        return await pending;
      } finally {
        this.refreshPromise = null;
      }
    }
    return this.refreshPromise;
  }

  /** Execute an operation described by a {@link CallSpec}. */
  async call<T = unknown>(spec: CallSpec, request: RequestOptions = {}): Promise<BatchResponse<T>> {
    const path = spec.pathParams ? buildBatchPath(spec.path, spec.pathParams) : spec.path;
    const query: Record<string, QueryValue> = {
      "api-version": spec.options.apiVersion ?? this.apiVersion,
      timeout: spec.options.timeout,
      ...(spec.query ?? {}),
    };
    const url = this.buildUrl(path, query);
    const bodyText = spec.body === undefined ? undefined : safeJsonStringify(spec.body);
    let lastError: unknown = null;
    let credentialRefreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      request.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        const setHeader = (name: string, value: string): void => {
          headers.set(sanitizeHeaderName(name), sanitizeHeaderValue(value));
        };
        for (const [key, value] of Object.entries(this.headers)) {
          setHeader(key, value);
        }
        for (const [key, value] of Object.entries(conditionalHeaders(spec.options))) {
          setHeader(key, value);
        }
        for (const [key, value] of Object.entries(spec.headers ?? {})) {
          setHeader(key, value);
        }
        for (const [key, value] of Object.entries(request.headers ?? {})) {
          setHeader(key, value);
        }
        if (!headers.has("Authorization")) {
          const credential = await this.credentialValue();
          if (credential !== undefined) {
            setHeader("Authorization", credential);
          }
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method: spec.method, headers, signal: controller.signal, redirect: "error" };
        if (bodyText !== undefined) {
          setHeader("Content-Type", spec.contentType ?? "application/json; odata=minimalmetadata");
          init.body = bodyText;
        }

        const response = await this.fetchFn(url, init);
        if (response.status >= 300 && response.status < 400) {
          throw new Error("Redirect responses are not followed (SSRF blocked)");
        }
        const text = await response.text();
        const parsed = safeParseBody(text, response.headers.get("Content-Type") ?? "");

        if (response.ok) {
          return { status: response.status, data: parsed as T, headers: response.headers };
        }
        if (response.status === 401 && !credentialRefreshed && this.refreshCredential !== undefined) {
          credentialRefreshed = true;
          await this.credentialValue(true);
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${spec.method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        request.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${spec.method} ${spec.path}`);
  }

  /** Delay before the next attempt, honouring a bounded `Retry-After`. */
  retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, this.maxRetryAfterMs);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** Invoke one table row with flat options. */
  invoke(
    method: string,
    path: string,
    pathParams: Record<string, string | number>,
    options: BatchOptions,
    request: RequestOptions,
    hasBody: boolean,
    body: unknown
  ): Promise<BatchResponse<unknown>> {
    const spec: CallSpec = {
      method,
      path,
      options,
      query: batchQueryFrom(options),
      headers: batchHeadersFrom(options),
      body: hasBody ? body : undefined,
    };
    if (Object.keys(pathParams).length > 0) {
      spec.pathParams = pathParams;
    }
    return this.call(spec, request);
  }
}
