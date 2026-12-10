/**
 * Zero-dependency TypeScript SDK for the Idea Hub API
 * (`apisguru-apis-googleapis.com-ideahub-v1beta-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "PATCH", path: "/v1beta/{name}", operationId: "ideahub.platforms.properties.topicStates.patch" },
  {
    method: "POST",
    path: "/v1beta/{parent}/ideaActivities",
    operationId: "ideahub.platforms.properties.ideaActivities.create",
  },
  { method: "GET", path: "/v1beta/{parent}/ideas", operationId: "ideahub.platforms.properties.ideas.list" },
  { method: "GET", path: "/v1beta/{parent}/locales", operationId: "ideahub.platforms.properties.locales.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Record<string, string>;

/** Topic umbrella matching an idea. */
export interface Topic {
  readonly displayName?: string;
  readonly mid?: string;
  readonly name?: string;
}

/** A single idea shown to the end user. */
export interface Idea {
  readonly name?: string;
  readonly text?: string;
  readonly topics?: readonly Topic[];
}

/** Idea activity entry. */
export interface IdeaActivity {
  readonly ideas?: readonly string[];
  readonly name?: string;
  readonly topics?: readonly string[];
  readonly type?: string;
  readonly uri?: string;
}

/** Available locale for a web property. */
export interface AvailableLocale {
  readonly locale?: string;
  readonly name?: string;
}

/** Topic state specific to a web property. */
export interface TopicState {
  readonly dismissed?: boolean;
  readonly name?: string;
  readonly saved?: boolean;
}

/** Response for the available locales listing. */
export interface ListAvailableLocalesResponse {
  readonly availableLocales?: readonly AvailableLocale[];
  readonly nextPageToken?: string;
}

/** Response for the ideas listing. */
export interface ListIdeasResponse {
  readonly ideas?: readonly Idea[];
  readonly nextPageToken?: string;
}

/** Google standard query parameters shared by every operation. */
export interface StandardParams {
  /** V1 error format ("1" or "2"). */
  xgafv?: string;
  /** Data format for the response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Partial-response field selector. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Indent the response. */
  prettyPrint?: boolean;
  /** Quota bucket identifier. */
  quotaUser?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
}

/** Parameters for `PATCH /v1beta/{name}`. */
export interface PatchTopicStateParams extends StandardParams {
  /** Topic state name: platforms/{platform}/properties/{property}/topicStates/{topic_state}. */
  name: string;
  /** Fields to update. */
  updateMask?: string;
  /** Topic state payload. */
  body?: TopicState;
}

/** Parameters for `POST /v1beta/{parent}/ideaActivities`. */
export interface CreateIdeaActivityParams extends StandardParams {
  /** Parent: platforms/{platform}/property/{property}. */
  parent: string;
  /** Idea activity payload. */
  body?: IdeaActivity;
}

/** Parameters for `GET /v1beta/{parent}/ideas`. */
export interface ListIdeasParams extends StandardParams {
  /** Creator filter: publishers/{publisher}/properties/{property}. */
  parent: string;
  /** Filter expression (`saved(true)`, `dismissed(true)`, ...). */
  filter?: string;
  /** Ordering semantics. */
  orderBy?: string;
  /** Maximum ideas per page (max 2000). */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Parameters for `GET /v1beta/{parent}/locales`. */
export interface ListAvailableLocalesParams extends StandardParams {
  /** Web property: platforms/{platform}/property/{property}. */
  parent: string;
  /** Maximum locales to return (max 100). */
  pageSize?: number;
  /** Page token from a previous response. */
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://ideahub.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

const PATH_PARAM = /\{([^{}]+)\}/g;

/** Substitute `{param}` placeholders, rejecting missing or unsafe values. */
export function expandPath(template: string, params: PathParams): string {
  return template.replace(PATH_PARAM, (_match, rawKey: string): string => {
    const key = rawKey;
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (value.includes("..") || /[?#\\]/.test(value)) {
      throw new Error(`Invalid path parameter: ${key}`);
    }
    return value
      .split("/")
      .map((segment) => encodeURIComponent(segment))
      .join("/");
  });
}

function standardQuery(params: StandardParams, apiKey: string | undefined): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  if (params.xgafv !== undefined) query["$.xgafv"] = params.xgafv;
  if (params.alt !== undefined) query.alt = params.alt;
  if (params.callback !== undefined) query.callback = params.callback;
  if (params.fields !== undefined) query.fields = params.fields;
  const key = params.key ?? apiKey;
  if (key !== undefined) query.key = key;
  if (params.oauthToken !== undefined) query.oauth_token = params.oauthToken;
  if (params.prettyPrint !== undefined) query.prettyPrint = params.prettyPrint;
  if (params.quotaUser !== undefined) query.quotaUser = params.quotaUser;
  if (params.uploadType !== undefined) query.uploadType = params.uploadType;
  if (params.uploadProtocol !== undefined) query.upload_protocol = params.uploadProtocol;
  return query;
}

/**
 * Typed client for the Idea Hub API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const locales = await client.listAvailableLocales({ parent: "platforms/web/property/123" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /v1beta/{parent}/locales` — locales ideas are available in for a creator. */
  async listAvailableLocales(
    params: ListAvailableLocalesParams,
    options: RequestOptions = {}
  ): Promise<ListAvailableLocalesResponse> {
    const path = expandPath("/v1beta/{parent}/locales", { parent: params.parent });
    return this.request<ListAvailableLocalesResponse>(
      "GET",
      path,
      {
        ...standardQuery(params, this.apiKey),
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      options
    );
  }

  /** `GET /v1beta/{parent}/ideas` — list ideas for a creator with filter and sort options. */
  async listIdeas(params: ListIdeasParams, options: RequestOptions = {}): Promise<ListIdeasResponse> {
    const path = expandPath("/v1beta/{parent}/ideas", { parent: params.parent });
    return this.request<ListIdeasResponse>(
      "GET",
      path,
      {
        ...standardQuery(params, this.apiKey),
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      },
      options
    );
  }

  /** `POST /v1beta/{parent}/ideaActivities` — create an idea activity entry. */
  async createIdeaActivity(
    params: CreateIdeaActivityParams,
    options: RequestOptions = {}
  ): Promise<IdeaActivity> {
    const path = expandPath("/v1beta/{parent}/ideaActivities", { parent: params.parent });
    return this.request<IdeaActivity>("POST", path, standardQuery(params, this.apiKey), options, params.body ?? {});
  }

  /** `PATCH /v1beta/{name}` — update a topic state resource. */
  async patchTopicState(params: PatchTopicStateParams, options: RequestOptions = {}): Promise<TopicState> {
    const path = expandPath("/v1beta/{name}", { name: params.name });
    return this.request<TopicState>(
      "PATCH",
      path,
      { ...standardQuery(params, this.apiKey), updateMask: params.updateMask },
      options,
      params.body ?? {}
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions,
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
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
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
