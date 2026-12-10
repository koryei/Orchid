/**
 * Zero-dependency TypeScript SDK for the Google Idea Hub API v1alpha.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`. No
 * runtime npm dependencies. Endpoints are declared in {@link SDK_ENDPOINTS}
 * with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-ideahub-v1alpha-openapi.json`.
 */
import type {
  GlobalQueryParams,
  IdeaActivity,
  ListAvailableLocalesResponse,
  ListIdeasResponse,
  TopicState,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link IdeaHubClient}. */
export interface IdeaHubClientOptions {
  /** API root, defaults to `https://ideahub.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link IdeaHubClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Maximum retries for retryable failures, defaults to 2. */
  maxRetries?: number;
  /** Base backoff in milliseconds, defaults to 50. */
  baseDelayMs?: number;
  /** Per-attempt timeout in milliseconds, defaults to 15000. */
  timeoutMs?: number;
}

/** Scalar values accepted for query parameters. */
export type QueryValue = string | number | boolean | undefined;

/** Query bag accepted by every operation, including the shared Google parameters. */
export type QueryParams = GlobalQueryParams & Record<string, QueryValue>;

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: QueryParams;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class IdeaHubApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "IdeaHubApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://ideahub.googleapis.com";

function assertSafe(raw: string, label: string): string {
  if (raw.length === 0) {
    throw new Error(`${label} must not be empty`);
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error(`${label} must not contain CR or LF`);
  }
  if (raw.includes("\\") || raw.includes("%") || raw.includes("?")) {
    throw new Error(`Unsafe ${label}: ${raw}`);
  }
  return raw;
}

/**
 * Encodes a path parameter while preserving `/` separators, which Google
 * resource names (e.g. `publishers/p/properties/pr`) rely on.
 */
function encodePathValue(raw: string, name: string): string {
  assertSafe(raw, `path parameter "${name}"`);
  return raw
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error(`Path traversal rejected in parameter "${name}"`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting input
 * that could escape the configured origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, QueryValue>
): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams?.[name];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return encodePathValue(String(value), name);
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin || !url.pathname.startsWith(`${basePath}/`)) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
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

function isRetryable(err: unknown): boolean {
  if (err instanceof IdeaHubApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Idea Hub API v1alpha. */
export class IdeaHubClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: IdeaHubClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof IdeaHubApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      assertSafe(value, `header "${key}"`);
      headers.set(key, value);
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        assertSafe(value, `header "${key}"`);
        headers.set(key, value);
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      assertSafe(bearer, "bearer token");
      headers.set("Authorization", `Bearer ${bearer}`);
    }
    let payload: BodyInit | undefined;
    if (opts.body !== undefined) {
      if (typeof opts.body === "string" || opts.body instanceof URLSearchParams) {
        payload = opts.body;
      } else {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(opts.body);
      }
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
      const text = await response.text();
      const parsed = parseBody(text);
      if (response.ok) {
        return parsed as T;
      }
      const error = new IdeaHubApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5_000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- ideas --------------------------------------------------------------

  /** `GET /v1alpha/ideas` - Lists ideas for the authenticated creator. */
  listIdeas(
    query: QueryParams & { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string; parent?: string } = {}
  ): Promise<ListIdeasResponse> {
    return this.request<ListIdeasResponse>("GET", "/v1alpha/ideas", { query });
  }

  /** `GET /v1alpha/{parent}/ideas` - Lists ideas scoped to a creator resource. */
  listIdeasForParent(
    parent: string,
    query: QueryParams & { filter?: string; orderBy?: string; pageSize?: number; pageToken?: string } = {}
  ): Promise<ListIdeasResponse> {
    return this.request<ListIdeasResponse>("GET", "/v1alpha/{parent}/ideas", { pathParams: { parent }, query });
  }

  /** `GET /v1alpha/{parent}/locales` - Returns which locales ideas are available in. */
  listAvailableLocales(
    parent: string,
    query: QueryParams & { pageSize?: number; pageToken?: string } = {}
  ): Promise<ListAvailableLocalesResponse> {
    return this.request<ListAvailableLocalesResponse>("GET", "/v1alpha/{parent}/locales", {
      pathParams: { parent },
      query,
    });
  }

  // ---- activity -----------------------------------------------------------

  /** `POST /v1alpha/{parent}/ideaActivities` - Creates an idea activity entry. */
  createIdeaActivity(parent: string, body: IdeaActivity, query: QueryParams = {}): Promise<IdeaActivity> {
    return this.request<IdeaActivity>("POST", "/v1alpha/{parent}/ideaActivities", {
      pathParams: { parent },
      query,
      body,
    });
  }

  // ---- topic states -------------------------------------------------------

  /** `PATCH /v1alpha/{name}` - Updates a topic state resource. */
  patchTopicState(name: string, body: TopicState, updateMask?: string, query: QueryParams = {}): Promise<TopicState> {
    return this.request<TopicState>("PATCH", "/v1alpha/{name}", {
      pathParams: { name },
      query: { ...query, updateMask },
      body,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1alpha/ideas", operationId: "ideahub.ideas.list" },
  { method: "PATCH", path: "/v1alpha/{name}", operationId: "ideahub.platforms.properties.topicStates.patch" },
  {
    method: "POST",
    path: "/v1alpha/{parent}/ideaActivities",
    operationId: "ideahub.platforms.properties.ideaActivities.create",
  },
  { method: "GET", path: "/v1alpha/{parent}/ideas", operationId: "ideahub.platforms.properties.ideas.list" },
  { method: "GET", path: "/v1alpha/{parent}/locales", operationId: "ideahub.platforms.properties.locales.list" },
];
