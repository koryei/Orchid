/**
 * Zero-dependency TypeScript SDK for the My Business Q&A API
 * (`apisguru-apis-googleapis.com-mybusinessqanda-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "mybusinessqanda.locations.questions.delete" },
  { method: "PATCH", path: "/v1/{name}", operationId: "mybusinessqanda.locations.questions.patch" },
  {
    method: "DELETE",
    path: "/v1/{name}/answers:delete",
    operationId: "mybusinessqanda.locations.questions.answers.delete",
  },
  { method: "GET", path: "/v1/{parent}", operationId: "mybusinessqanda.locations.questions.list" },
  { method: "POST", path: "/v1/{parent}", operationId: "mybusinessqanda.locations.questions.create" },
  { method: "GET", path: "/v1/{parent}/answers", operationId: "mybusinessqanda.locations.questions.answers.list" },
  {
    method: "POST",
    path: "/v1/{parent}/answers:upsert",
    operationId: "mybusinessqanda.locations.questions.answers.upsert",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Author of a question or an answer. */
export interface Author {
  readonly displayName?: string;
  readonly profilePhotoUri?: string;
  readonly type?: "AUTHOR_TYPE_UNSPECIFIED" | "REGULAR_USER" | "LOCAL_GUIDE" | "MERCHANT";
}

/** A single answer to a question. */
export interface Answer {
  readonly author?: Author;
  readonly createTime?: string;
  readonly name?: string;
  readonly text?: string;
  readonly updateTime?: string;
  readonly upvoteCount?: number;
}

/** A single question with some of its answers. */
export interface Question {
  readonly author?: Author;
  readonly createTime?: string;
  readonly name?: string;
  readonly text?: string;
  readonly topAnswers?: readonly Answer[];
  readonly totalAnswerCount?: number;
  readonly updateTime?: string;
  readonly upvoteCount?: number;
}

/** Generic empty response message. */
export interface Empty {
  readonly [field: string]: never;
}

/** Paginated questions response. */
export interface ListQuestionsResponse {
  readonly nextPageToken?: string;
  readonly questions?: readonly Question[];
  readonly totalSize?: number;
}

/** Paginated answers response. */
export interface ListAnswersResponse {
  readonly answers?: readonly Answer[];
  readonly nextPageToken?: string;
  readonly totalSize?: number;
}

/** Request message for `answers.upsert`. */
export interface UpsertAnswerRequest {
  readonly answer?: Answer;
}

/** Optional Google API system parameters accepted by every operation. */
export interface StandardParams {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for the request. */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
}

/** Query parameters for `questions.list`. */
export interface ListQuestionsParams extends StandardParams {
  /** How many answers to fetch per question (default and maximum 10). */
  answersPerQuestion?: number;
  /** Only `ignore_answered=true` is currently supported. */
  filter?: string;
  /** `update_time desc` or `upvote_count desc` (default `update_time desc`). */
  orderBy?: string;
  /** How many questions to fetch per page (default and maximum 10). */
  pageSize?: number;
  /** Token for the next page of questions. */
  pageToken?: string;
}

/** Query parameters for `answers.list`. */
export interface ListAnswersParams extends StandardParams {
  /** `update_time desc` or `upvote_count desc` (default `update_time desc`). */
  orderBy?: string;
  /** How many answers to fetch per page (default and maximum 10). */
  pageSize?: number;
  /** Token for the next page of answers. */
  pageToken?: string;
}

/** Query parameters for `questions.patch`. */
export interface UpdateQuestionParams extends StandardParams {
  /** The fields to update. Only question text can be updated. */
  updateMask?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth access token sent as a bearer header. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://mybusinessqanda.googleapis.com";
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

function standardQuery(params: StandardParams): Record<string, QueryValue> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
}

function mergeQuery(
  params: StandardParams,
  extra: Record<string, QueryValue>
): Record<string, QueryValue> {
  return { ...standardQuery(params), ...extra };
}

/**
 * Typed client for the My Business Q&A API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listQuestions("locations/123");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.accessToken = options.accessToken;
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

  /** `DELETE /v1/{name}` — deletes a question written by the current user. */
  async deleteQuestion(name: string, params: StandardParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", `/v1/${encodeURIComponent(name)}`, mergeQuery(params, {}), undefined, options);
  }

  /** `PATCH /v1/{name}` — updates a question written by the current user. */
  async updateQuestion(
    name: string,
    body: Question,
    params: UpdateQuestionParams = {},
    options: RequestOptions = {}
  ): Promise<Question> {
    return this.request<Question>(
      "PATCH",
      `/v1/${encodeURIComponent(name)}`,
      mergeQuery(params, { updateMask: params.updateMask }),
      body,
      options
    );
  }

  /** `DELETE /v1/{name}/answers:delete` — deletes the current user's answer. */
  async deleteAnswer(name: string, params: StandardParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      `/v1/${encodeURIComponent(name)}/answers:delete`,
      mergeQuery(params, {}),
      undefined,
      options
    );
  }

  /** `GET /v1/{parent}` — paginated questions (and some answers) for a location. */
  async listQuestions(
    parent: string,
    params: ListQuestionsParams = {},
    options: RequestOptions = {}
  ): Promise<ListQuestionsResponse> {
    return this.request<ListQuestionsResponse>(
      "GET",
      `/v1/${encodeURIComponent(parent)}`,
      mergeQuery(params, {
        answersPerQuestion: params.answersPerQuestion,
        filter: params.filter,
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}` — adds a question for a location. */
  async createQuestion(
    parent: string,
    body: Question,
    params: StandardParams = {},
    options: RequestOptions = {}
  ): Promise<Question> {
    return this.request<Question>(
      "POST",
      `/v1/${encodeURIComponent(parent)}`,
      mergeQuery(params, {}),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/answers` — paginated answers for a question. */
  async listAnswers(
    parent: string,
    params: ListAnswersParams = {},
    options: RequestOptions = {}
  ): Promise<ListAnswersResponse> {
    return this.request<ListAnswersResponse>(
      "GET",
      `/v1/${encodeURIComponent(parent)}/answers`,
      mergeQuery(params, {
        orderBy: params.orderBy,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/answers:upsert` — creates or updates the user's answer. */
  async upsertAnswer(
    parent: string,
    body: UpsertAnswerRequest,
    params: StandardParams = {},
    options: RequestOptions = {}
  ): Promise<Answer> {
    return this.request<Answer>(
      "POST",
      `/v1/${encodeURIComponent(parent)}/answers:upsert`,
      mergeQuery(params, {}),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, { ...query, key: query.key ?? this.apiKey });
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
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
