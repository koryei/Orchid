/**
 * Transport core of the Google My Business SDK: the typed client, its retry
 * and single-flight OAuth refresh loop, and the Web-Standards-only request
 * pipeline.
 */
import {
  DEFAULT_MAX_JSON_DEPTH,
  FORBIDDEN_KEYS,
  assertSafeBaseUrl,
  assertSafePath,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathSegment,
} from "./guards";

/** Decoded response body. */
export type DecodedBody =
  | { readonly ok: true; readonly value: unknown }
  | { readonly ok: false; readonly text: string };

/**
 * Decode a response body into a JSON value.
 *
 * An empty body (for example `204 No Content`) decodes to `null` so every
 * successful result stays valid JSON when it is forwarded through an MCP tool
 * result. Unparseable text is returned to the caller, which decides whether it
 * is a hard error (2xx) or just an opaque error body (non-2xx).
 */
export function decodeBody(text: string): DecodedBody {
  if (text.length === 0) {
    return { ok: true, value: null };
  }
  try {
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false, text };
  }
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A free-form JSON request or response payload. */
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

/** Path parameters substituted into an operation template. */
export interface PathParams {
  /** Resource name, substituted for `{name}`. */
  name?: string;
  /** Parent resource name, substituted for `{parent}`. */
  parent?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth 2.0 access token sent as a `Bearer` header. */
  accessToken?: string;
  /**
   * Optional OAuth 2.0 refresh callback. Concurrent 401s are de-duplicated so
   * only one refresh is ever in flight (refresh-mutex race protection).
   */
  refreshToken?: () => Promise<string> | string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Maximum accepted response body size in bytes (default 8388608). */
  maxResponseBytes?: number;
  /** Maximum accepted request body size in bytes (default 1048576). */
  maxRequestBytes?: number;
  /** Maximum accepted JSON nesting depth for request bodies (default 64). */
  maxJsonDepth?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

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

/** Default API origin of the Google My Business API v4. */
export const DEFAULT_BASE_URL = "https://mybusiness.googleapis.com";

const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const DEFAULT_MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const DEFAULT_MAX_REQUEST_BYTES = 1024 * 1024;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Decode a response body, rejecting an unparseable 2xx payload.
 *
 * Empty bodies (e.g. `204 No Content`) decode to `null` so a successful result
 * is always valid JSON when it is forwarded through an MCP tool result.
 */
function parseBody(text: string, ok: boolean): unknown {
  const decoded = decodeBody(text);
  if (decoded.ok) {
    return decoded.value;
  }
  if (ok) {
    throw new ApiError("Malformed JSON response", 200, redactSecrets(decoded.text.slice(0, 512)));
  }
  return redactSecrets(decoded.text.slice(0, 512));
}

/** The error a rejected fetch produces once its signal was aborted. */
function abortReason(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) {
    return reason;
  }
  const error = new Error("The operation was aborted");
  error.name = "AbortError";
  return error;
}

function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Google My Business API v4.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const accounts = await client.mybusinessAccountsList();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private accessToken: string | undefined;
  private readonly refreshToken: (() => Promise<string> | string) | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxResponseBytes: number;
  private readonly maxRequestBytes: number;
  private readonly maxJsonDepth: number;
  private readonly fetchFn: FetchLike;
  private refreshInFlight: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = assertSafeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = base.toString().endsWith("/") ? base.toString().slice(0, -1) : base.toString();
    this.accessToken = options.accessToken;
    this.refreshToken = options.refreshToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.maxResponseBytes = options.maxResponseBytes ?? DEFAULT_MAX_RESPONSE_BYTES;
    this.maxRequestBytes = options.maxRequestBytes ?? DEFAULT_MAX_REQUEST_BYTES;
    this.maxJsonDepth = options.maxJsonDepth ?? DEFAULT_MAX_JSON_DEPTH;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand a templated operation path with `{name}` / `{parent}` parameters. */
  expandPath(template: string, params: PathParams = {}): string {
    if (!template.startsWith("/")) {
      throw new Error("Operation template must be root-relative");
    }
    const values: Record<string, string | undefined> = { name: params.name, parent: params.parent };
    const expanded = template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = values[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return sanitizePathSegment(value);
    });
    return assertSafePath(expanded);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const relative = assertSafePath(path);
    let url: URL;
    try {
      url = new URL(`${this.baseUrl}${relative}`);
    } catch {
      throw new Error("Malformed request URL");
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(this.baseUrl).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (FORBIDDEN_KEYS.has(key)) {
        throw new Error(`Forbidden query parameter: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        const rendered = String(value);
        sanitizeHeaderValue(rendered, `query parameter ${key}`);
        url.searchParams.set(key, rendered);
      }
    }
    return url;
  }

  /**
   * Coalesce concurrent refreshes: every caller awaiting a refresh shares the
   * single in-flight promise, and the promise is cleared in `finally` so a
   * failed refresh cannot wedge the client.
   */
  private async refreshAccessToken(): Promise<string> {
    const refresh = this.refreshToken;
    if (refresh === undefined) {
      throw new Error("Unauthorized: no refresh callback configured");
    }
    if (this.refreshInFlight !== null) {
      return this.refreshInFlight;
    }
    const pending = (async (): Promise<string> => {
      let next: string;
      try {
        next = await refresh();
      } catch (error) {
        const reason = error instanceof Error ? error.message : "unknown error";
        throw new Error(redactSecrets(`Unauthorized: token refresh failed (${reason})`));
      }
      if (typeof next !== "string" || next.length === 0) {
        throw new Error("Unauthorized: refresh callback returned no token");
      }
      this.accessToken = next;
      return next;
    })();
    this.refreshInFlight = pending;
    try {
      return await pending;
    } finally {
      this.refreshInFlight = null;
    }
  }

  private buildHeaders(): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value, `header ${key}`));
    }
    if (this.accessToken !== undefined) {
      headers.set("Authorization", sanitizeHeaderValue(`Bearer ${this.accessToken}`, "Authorization"));
    }
    headers.set("Accept", "application/json");
    return headers;
  }

  private serializeBody(body: unknown): string {
    assertSafePayload(body, this.maxJsonDepth);
    let payload: string;
    try {
      payload = JSON.stringify(body) ?? "";
    } catch {
      throw new Error("Request body is not JSON-serializable");
    }
    if (Buffer.byteLength(payload, "utf8") > this.maxRequestBytes) {
      throw new Error(`Request body exceeds maximum size of ${this.maxRequestBytes} bytes`);
    }
    return payload;
  }

  private async readResponseText(response: Response): Promise<string> {
    const declared = Number(response.headers.get("Content-Length") ?? "0");
    if (Number.isFinite(declared) && declared > this.maxResponseBytes) {
      throw new ApiError(
        `Response exceeds maximum size of ${this.maxResponseBytes} bytes`,
        response.status,
        undefined
      );
    }
    const text = await response.text();
    if (Buffer.byteLength(text, "utf8") > this.maxResponseBytes) {
      throw new ApiError(
        `Response exceeds maximum size of ${this.maxResponseBytes} bytes`,
        response.status,
        undefined
      );
    }
    return text;
  }

  /** Perform one raw request against the API and return decoded JSON. */
  async request<T = JsonValue>(
    method: string,
    template: string,
    options: {
      path?: PathParams;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const path = this.expandPath(template, options.path);
    const query = compact({ key: this.apiKey, ...(options.query ?? {}) });
    const url = this.buildUrl(path, query);
    const payload = options.body === undefined ? undefined : this.serializeBody(options.body);
    const callerSignal = options.signal;
    let lastError: unknown = null;
    let refreshed = false;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      // A caller abort is terminal: never start another attempt.
      if (callerSignal !== undefined && callerSignal.aborted) {
        throw abortReason(callerSignal);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders();
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchFn(url, init);
        const text = await this.readResponseText(response);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (response.status === 401 && !refreshed && this.refreshToken !== undefined) {
          refreshed = true;
          await this.refreshAccessToken();
          continue;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${path}`),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (callerSignal !== undefined && callerSignal.aborted) {
          throw abortReason(callerSignal);
        }
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(redactSecrets(`Request failed: ${method} ${path}`));
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  /** `GET /v4/accounts` — lists all accounts for the authenticated user. */
  mybusinessAccountsList(
    params: { filter?: string; name?: string; pageSize?: number; pageToken?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/accounts", { query: { ...params }, signal: options.signal });
  }

  /** `POST /v4/accounts` — creates an account under the given parent. */
  mybusinessAccountsCreate(
    params: { primaryOwner?: string } = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/accounts", { query: { ...params }, body, signal: options.signal });
  }

  /** `GET /v4/attributes` — lists attributes available for a category/country. */
  mybusinessAttributesList(
    params: {
      categoryId?: string;
      country?: string;
      languageCode?: string;
      name?: string;
      pageSize?: number;
      pageToken?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/attributes", { query: { ...params }, signal: options.signal });
  }

  /** `GET /v4/categories` — lists business categories. */
  mybusinessCategoriesList(
    params: {
      languageCode?: string;
      pageSize?: number;
      pageToken?: string;
      regionCode?: string;
      searchTerm?: string;
      view?: string;
    } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/categories", { query: { ...params }, signal: options.signal });
  }

  /** `GET /v4/categories:batchGet` — resolves categories for GConcept ids. */
  mybusinessCategoriesBatchGet(
    params: { categoryIds?: readonly string[]; languageCode?: string; regionCode?: string; view?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/categories:batchGet", {
      query: {
        categoryIds: params.categoryIds?.join(","),
        languageCode: params.languageCode,
        regionCode: params.regionCode,
        view: params.view,
      },
      signal: options.signal,
    });
  }

  /** `GET /v4/chains:search` — searches chains by display name. */
  mybusinessChainsSearch(
    params: { chainDisplayName?: string; resultCount?: number } = {},
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/chains:search", { query: { ...params }, signal: options.signal });
  }

  /** `POST /v4/googleLocations:search` — searches Google locations matching a request. */
  mybusinessGoogleLocationsSearch(body?: unknown, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("POST", "/v4/googleLocations:search", { body, signal: options.signal });
  }

  /** `DELETE /v4/{name}` — deletes a question written by the current user. */
  mybusinessAccountsLocationsQuestionsDelete(
    params: { name: string; updateMask?: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("DELETE", "/v4/{name}", {
      path: { name: params.name },
      query: { updateMask: params.updateMask },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{name}` — gets the specified chain. */
  mybusinessChainsGet(params: { name: string }, options: RequestOptions = {}): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}", { path: { name: params.name }, signal: options.signal });
  }

  /** `PATCH /v4/{name}` — updates a question written by the current user. */
  mybusinessAccountsLocationsQuestionsPatch(
    params: { name: string; updateMask?: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("PATCH", "/v4/{name}", {
      path: { name: params.name },
      query: { updateMask: params.updateMask },
      body,
      signal: options.signal,
    });
  }

  /** `PUT /v4/{name}` — sets the pubsub notification settings for an account. */
  mybusinessAccountsUpdateNotifications(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("PUT", "/v4/{name}", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}/localPosts:reportInsights` — insights for a set of local posts. */
  mybusinessAccountsLocationsLocalPostsReportInsights(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/localPosts:reportInsights", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}/locations:batchGet` — gets all specified locations. */
  mybusinessAccountsLocationsBatchGet(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/locations:batchGet", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}/locations:batchGetReviews` — reviews for all specified locations. */
  mybusinessAccountsLocationsBatchGetReviews(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/locations:batchGetReviews", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}/locations:reportInsights` — insights on metrics by location. */
  mybusinessAccountsLocationsReportInsights(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}/locations:reportInsights", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `DELETE /v4/{name}/reply` — deletes the reply to a review. */
  mybusinessAccountsLocationsReviewsDeleteReply(
    params: { name: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("DELETE", "/v4/{name}/reply", { path: { name: params.name }, signal: options.signal });
  }

  /** `PUT /v4/{name}/reply` — updates (or creates) the reply to a review. */
  mybusinessAccountsLocationsReviewsUpdateReply(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("PUT", "/v4/{name}/reply", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:accept` — accepts the specified invitation. */
  mybusinessAccountsInvitationsAccept(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:accept", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:associate` — associates a location to a place ID. */
  mybusinessAccountsLocationsAssociate(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:associate", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:clearAssociation` — clears a location/place association. */
  mybusinessAccountsLocationsClearAssociation(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:clearAssociation", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:complete` — completes a pending verification. */
  mybusinessAccountsLocationsVerificationsComplete(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:complete", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:decline` — declines the specified invitation. */
  mybusinessAccountsInvitationsDecline(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:decline", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:fetchVerificationOptions` — eligible verification options. */
  mybusinessAccountsLocationsFetchVerificationOptions(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:fetchVerificationOptions", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:findMatches` — possible matches for a location. */
  mybusinessAccountsLocationsFindMatches(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:findMatches", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:generateAccountNumber` — provisions an account number. */
  mybusinessAccountsGenerateAccountNumber(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:generateAccountNumber", {
      path: { name: params.name },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{name}:getGoogleUpdated` — Google updated Lodging of a location. */
  mybusinessAccountsLocationsLodgingGetGoogleUpdated(
    params: { name: string; readMask?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}:getGoogleUpdated", {
      path: { name: params.name },
      query: { readMask: params.readMask },
      signal: options.signal,
    });
  }

  /** `GET /v4/{name}:googleUpdated` — Google updated version of a location. */
  mybusinessAccountsLocationsGetGoogleUpdated(
    params: { name: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}:googleUpdated", { path: { name: params.name }, signal: options.signal });
  }

  /** `GET /v4/{name}:recommendGoogleLocations` — recommended Google locations. */
  mybusinessAccountsListRecommendGoogleLocations(
    params: { name: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{name}:recommendGoogleLocations", {
      path: { name: params.name },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{name}:report` — reports a Google location. */
  mybusinessGoogleLocationsReport(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:report", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:transfer` — moves a location between accounts. */
  mybusinessAccountsLocationsTransfer(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:transfer", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `POST /v4/{name}:verify` — starts the verification process for a location. */
  mybusinessAccountsLocationsVerify(
    params: { name: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{name}:verify", { path: { name: params.name }, body, signal: options.signal });
  }

  /** `GET /v4/{parent}/admins` — lists admins of a location. */
  mybusinessAccountsLocationsAdminsList(
    params: { parent: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/admins", { path: { parent: params.parent }, signal: options.signal });
  }

  /** `POST /v4/{parent}/admins` — invites an admin for a location. */
  mybusinessAccountsLocationsAdminsCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/admins", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/answers` — answers for a question. */
  mybusinessAccountsLocationsQuestionsAnswersList(
    params: { parent: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/answers", {
      path: { parent: params.parent },
      query: { orderBy: params.orderBy, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `DELETE /v4/{parent}/answers:delete` — deletes the user's answer. */
  mybusinessAccountsLocationsQuestionsAnswersDelete(
    params: { parent: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("DELETE", "/v4/{parent}/answers:delete", {
      path: { parent: params.parent },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/answers:upsert` — creates or updates the user's answer. */
  mybusinessAccountsLocationsQuestionsAnswersUpsert(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/answers:upsert", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/insuranceNetworks` — supported insurance networks. */
  mybusinessAccountsLocationsInsuranceNetworksList(
    params: { parent: string; languageCode?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/insuranceNetworks", {
      path: { parent: params.parent },
      query: { languageCode: params.languageCode, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/invitations` — pending invitations for an account. */
  mybusinessAccountsInvitationsList(
    params: { parent: string; targetType?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/invitations", {
      path: { parent: params.parent },
      query: { targetType: params.targetType },
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/localPosts` — local posts for a location. */
  mybusinessAccountsLocationsLocalPostsList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/localPosts", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/localPosts` — creates a local post. */
  mybusinessAccountsLocationsLocalPostsCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/localPosts", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/locations` — lists locations of an account. */
  mybusinessAccountsLocationsList(
    params: {
      parent: string;
      filter?: string;
      languageCode?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/locations", {
      path: { parent: params.parent },
      query: {
        filter: params.filter,
        languageCode: params.languageCode,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/locations` — creates a location in an account. */
  mybusinessAccountsLocationsCreate(
    params: { parent: string; requestId?: string; validateOnly?: boolean },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/locations", {
      path: { parent: params.parent },
      query: { requestId: params.requestId, validateOnly: params.validateOnly },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/media` — media items of a location. */
  mybusinessAccountsLocationsMediaList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/media", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/media` — creates a media item. */
  mybusinessAccountsLocationsMediaCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/media", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/media/customers` — customer contributed media items. */
  mybusinessAccountsLocationsMediaCustomersList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/media/customers", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/media:startUpload` — generates a media data reference. */
  mybusinessAccountsLocationsMediaStartUpload(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/media:startUpload", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/questions` — questions for a location. */
  mybusinessAccountsLocationsQuestionsList(
    params: {
      parent: string;
      answersPerQuestion?: number;
      filter?: string;
      orderBy?: string;
      pageSize?: number;
      pageToken?: string;
    },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/questions", {
      path: { parent: params.parent },
      query: {
        answersPerQuestion: params.answersPerQuestion,
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      signal: options.signal,
    });
  }

  /** `POST /v4/{parent}/questions` — adds a question to a location. */
  mybusinessAccountsLocationsQuestionsCreate(
    params: { parent: string },
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("POST", "/v4/{parent}/questions", {
      path: { parent: params.parent },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/reviews` — reviews for a location. */
  mybusinessAccountsLocationsReviewsList(
    params: { parent: string; orderBy?: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/reviews", {
      path: { parent: params.parent },
      query: { orderBy: params.orderBy, pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v4/{parent}/verifications` — verifications of a location. */
  mybusinessAccountsLocationsVerificationsList(
    params: { parent: string; pageSize?: number; pageToken?: string },
    options: RequestOptions = {}
  ): Promise<JsonValue> {
    return this.request("GET", "/v4/{parent}/verifications", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
