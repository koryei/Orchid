/**
 * Zero-dependency TypeScript SDK for the Contribly API
 * (`apisguru-apis-contribly.com-1.0.0-openapi`).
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
  { method: "GET", path: "/artifact-formats", operationId: "artifactFormats" },
  { method: "GET", path: "/assignments", operationId: "listAssignments" },
  { method: "POST", path: "/assignments", operationId: "createAssignment" },
  { method: "DELETE", path: "/assignments/{id}", operationId: "deleteAssignment" },
  { method: "GET", path: "/assignments/{id}", operationId: "getAssignment" },
  { method: "GET", path: "/change-log", operationId: "changeLog" },
  { method: "GET", path: "/contribution-refinement-types", operationId: "contributionRefinementTypes" },
  { method: "GET", path: "/contribution-refinements", operationId: "contributionRefinements" },
  { method: "GET", path: "/contributions", operationId: "listContributions" },
  { method: "POST", path: "/contributions", operationId: "createContribution" },
  { method: "DELETE", path: "/contributions/{id}", operationId: "deleteContribution" },
  { method: "GET", path: "/contributions/{id}", operationId: "getContribution" },
  { method: "POST", path: "/contributions/{id}/flag", operationId: "flagContribution" },
  { method: "POST", path: "/contributions/{id}/like", operationId: "likeContribution" },
  { method: "GET", path: "/contributions/{id}/likes", operationId: "listContributionLikes" },
  { method: "POST", path: "/contributions/{id}/moderate", operationId: "moderateContribution" },
  { method: "GET", path: "/credentials", operationId: "listCredentials" },
  { method: "GET", path: "/event-types", operationId: "eventTypes" },
  { method: "POST", path: "/export", operationId: "exportContributions" },
  { method: "POST", path: "/export-summary", operationId: "exportSummary" },
  { method: "GET", path: "/exports/{id}", operationId: "getExport" },
  { method: "GET", path: "/form-responses", operationId: "listFormResponses" },
  { method: "POST", path: "/form-responses", operationId: "submitFormResponse" },
  { method: "GET", path: "/form-responses/{id}", operationId: "getFormResponse" },
  { method: "GET", path: "/forms", operationId: "listForms" },
  { method: "POST", path: "/forms", operationId: "createForm" },
  { method: "DELETE", path: "/forms/{id}", operationId: "deleteForm" },
  { method: "GET", path: "/forms/{id}", operationId: "getForm" },
  { method: "POST", path: "/media", operationId: "submitMedia" },
  { method: "GET", path: "/notifications/contributions/{id}/preview", operationId: "previewNotification" },
  { method: "GET", path: "/scopes", operationId: "listScopes" },
  { method: "GET", path: "/subscription-types", operationId: "subscriptionTypes" },
  { method: "GET", path: "/subscriptions", operationId: "listSubscriptions" },
  { method: "DELETE", path: "/subscriptions/{id}", operationId: "deleteSubscription" },
  { method: "GET", path: "/tags", operationId: "listTags" },
  { method: "POST", path: "/tags", operationId: "createTag" },
  { method: "GET", path: "/tags/{id}", operationId: "getTag" },
  { method: "GET", path: "/tagsets", operationId: "listTagSets" },
  { method: "POST", path: "/tagsets", operationId: "createTagSet" },
  { method: "GET", path: "/tagsets/{id}", operationId: "getTagSet" },
  { method: "GET", path: "/users", operationId: "listUsers" },
  { method: "GET", path: "/users/{id}", operationId: "getUser" },
  { method: "GET", path: "/users/{id}/linked/{type}", operationId: "getUserLinkedProfile" },
  { method: "POST", path: "/verify", operationId: "verify" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON object exchanged with the API. */
export type JsonObject = Record<string, unknown>;

/** Pagination parameters shared by the list operations. */
export interface PageParams {
  /** Pagination page. */
  page?: number;
  /** Pagination page size. */
  pageSize?: number;
}

/** Parameters accepted by {@link ContriblyClient.listAssignments}. */
export interface ListAssignmentsParams extends PageParams {
  ownedBy?: string;
  q?: string;
  urlWords?: string;
  open?: boolean;
  alwaysOpen?: boolean;
  tag?: string;
  name?: string;
}

/** Parameters accepted by {@link ContriblyClient.listContributions}. */
export interface ListContributionsParams {
  assignment?: string;
  country?: string;
  createdBefore?: string;
  createdAfter?: string;
  createdDay?: string;
  createdMonth?: string;
  geohash?: string;
  hasLocation?: boolean;
  latLong?: string;
  radius?: number;
  mediaType?: string;
  ownedBy?: string;
  q?: string;
  urlWords?: string;
  user?: string;
  ids?: string;
  format?: string;
}

/** Parameters accepted by {@link ContriblyClient.contributionRefinements}. */
export interface ContributionRefinementsParams {
  assignment?: string;
  country?: string;
  createdBefore?: string;
  createdAfter?: string;
  geohash?: string;
  hasLocation?: boolean;
  latLong?: string;
  radius?: number;
  mediaType?: string;
  ownedBy?: string;
  q?: string;
  urlWords?: string;
  user?: string;
  refinements?: string;
  refinementSize?: number;
}

/** Parameters accepted by the export operations. */
export interface ExportParams {
  assignment?: string;
  country?: string;
  createdBefore?: string;
  createdAfter?: string;
  geohash?: string;
  hasLocation?: boolean;
  latLong?: string;
  radius?: number;
  mediaType?: string;
  ownedBy?: string;
  q?: string;
  urlWords?: string;
  user?: string;
  tagged?: boolean;
  combined?: boolean;
  individual?: boolean;
  format?: string;
  json?: boolean;
}

/** Parameters accepted by {@link ContriblyClient.listFormResponses}. */
export interface ListFormResponsesParams {
  user?: string;
  form?: string;
  contribution?: string;
}

/** Parameters accepted by {@link ContriblyClient.listTags} and tag sets. */
export interface ListTagsParams {
  ownedBy?: string;
  tagSet?: string;
  urlWords?: string;
}

/** Parameters accepted by {@link ContriblyClient.listUsers}. */
export interface ListUsersParams {
  assignment?: string;
  country?: string;
  minimumContributions?: number;
  linkedProfile?: string;
  ownedBy?: string;
  submittedBefore?: string;
  submittedAfter?: string;
  username?: string;
}

/** Constructor options for {@link ContriblyClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization` when provided. */
  token?: string;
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

const DEFAULT_BASE_URL = "https://api.contribly.com/1";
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

function compact(query: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/** Fill `{name}` placeholders in an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Typed client for the Contribly API. */
export class ContriblyClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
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
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  // ---- info -------------------------------------------------------------

  /** `GET /artifact-formats` — list the available artifact formats. */
  artifactFormats(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", "/artifact-formats", {}, undefined, options);
  }

  /** `GET /change-log` — the Contribly change log. */
  changeLog(options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/change-log", {}, undefined, options);
  }

  /** `GET /event-types` — list available notification event types. */
  eventTypes(options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/event-types", {}, undefined, options);
  }

  // ---- assignment -------------------------------------------------------

  /** `GET /assignments` — list assignments. */
  listAssignments(params: ListAssignmentsParams = {}, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/assignments", compact({ ...params }), undefined, options);
  }

  /** `POST /assignments` — create a new assignment. */
  createAssignment(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/assignments", {}, body, options);
  }

  /** `GET /assignments/{id}` — get a single assignment by id. */
  getAssignment(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/assignments/{id}", { id }), {}, undefined, options);
  }

  /** `DELETE /assignments/{id}` — delete an assignment and its contributions. */
  deleteAssignment(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", fillPath("/assignments/{id}", { id }), {}, undefined, options);
  }

  // ---- contribution -----------------------------------------------------

  /** `GET /contribution-refinement-types` — valid refinement type names. */
  contributionRefinementTypes(options: RequestOptions = {}): Promise<string[]> {
    return this.request("GET", "/contribution-refinement-types", {}, undefined, options);
  }

  /** `GET /contribution-refinements` — available filter options for a query. */
  contributionRefinements(
    params: ContributionRefinementsParams = {},
    options: RequestOptions = {}
  ): Promise<Record<string, string[]>> {
    return this.request("GET", "/contribution-refinements", compact({ ...params }), undefined, options);
  }

  /** `GET /contributions` — retrieve contributions. */
  listContributions(params: ListContributionsParams = {}, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/contributions", compact({ ...params }), undefined, options);
  }

  /** `POST /contributions` — create a new contribution. */
  createContribution(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/contributions", {}, body, options);
  }

  /** `GET /contributions/{id}` — get a single contribution by id. */
  getContribution(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/contributions/{id}", { id }), {}, undefined, options);
  }

  /** `DELETE /contributions/{id}` — delete this contribution. */
  deleteContribution(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("DELETE", fillPath("/contributions/{id}", { id }), {}, undefined, options);
  }

  /** `POST /contributions/{id}/flag` — raise a flag against this contribution. */
  flagContribution(id: string, body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", fillPath("/contributions/{id}/flag", { id }), {}, body, options);
  }

  /** `POST /contributions/{id}/like` — mark a contribution as liked. */
  likeContribution(id: string, options: RequestOptions = {}): Promise<number> {
    return this.request("POST", fillPath("/contributions/{id}/like", { id }), {}, undefined, options);
  }

  /** `GET /contributions/{id}/likes` — list user ids who liked this contribution. */
  listContributionLikes(id: string, options: RequestOptions = {}): Promise<string[]> {
    return this.request("GET", fillPath("/contributions/{id}/likes", { id }), {}, undefined, options);
  }

  /** `POST /contributions/{id}/moderate` — approve or reject a contribution. */
  moderateContribution(id: string, body: JsonObject, options: RequestOptions = {}): Promise<string> {
    return this.request("POST", fillPath("/contributions/{id}/moderate", { id }), {}, body, options);
  }

  /** `POST /export` — begin an export job. */
  exportContributions(params: ExportParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/export", compact({ ...params }), undefined, options);
  }

  /** `POST /export-summary` — preflight summary of an export request. */
  exportSummary(params: ExportParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/export-summary", compact({ ...params }), undefined, options);
  }

  /** `GET /exports/{id}` — poll an export job. */
  getExport(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/exports/{id}", { id }), {}, undefined, options);
  }

  // ---- form -------------------------------------------------------------

  /** `GET /form-responses` — list form responses. */
  listFormResponses(
    params: ListFormResponsesParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request("GET", "/form-responses", compact({ ...params }), undefined, options);
  }

  /** `POST /form-responses` — submit a response to a form. */
  submitFormResponse(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/form-responses", {}, body, options);
  }

  /** `GET /form-responses/{id}` — get a single form response by id. */
  getFormResponse(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/form-responses/{id}", { id }), {}, undefined, options);
  }

  /** `GET /forms` — list forms owned by a user. */
  listForms(ownedBy: string, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/forms", { ownedBy }, undefined, options);
  }

  /** `POST /forms` — create a form. */
  createForm(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/forms", {}, body, options);
  }

  /** `GET /forms/{id}` — get a single form by id. */
  getForm(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/forms/{id}", { id }), {}, undefined, options);
  }

  /** `DELETE /forms/{id}` — delete a form and its responses. */
  deleteForm(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", fillPath("/forms/{id}", { id }), {}, undefined, options);
  }

  // ---- media & notifications -------------------------------------------

  /** `POST /media` — submit a new media file (base64 encoded body). */
  submitMedia(base64: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/media", {}, base64, options);
  }

  /** `GET /notifications/contributions/{id}/preview` — preview a notification. */
  previewNotification(id: string, message: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request(
      "GET",
      fillPath("/notifications/contributions/{id}/preview", { id }),
      { message },
      undefined,
      options
    );
  }

  // ---- auth -------------------------------------------------------------

  /** `GET /credentials` — credentials of the authenticated user. */
  listCredentials(options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/credentials", {}, undefined, options);
  }

  /** `GET /scopes` — list available token scopes. */
  listScopes(options: RequestOptions = {}): Promise<string[]> {
    return this.request("GET", "/scopes", {}, undefined, options);
  }

  /** `POST /verify` — verify the token and describe its authority. */
  verify(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/verify", {}, undefined, options);
  }

  // ---- subscriptions ----------------------------------------------------

  /** `GET /subscription-types` — list available subscription types. */
  subscriptionTypes(options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/subscription-types", {}, undefined, options);
  }

  /** `GET /subscriptions` — list subscriptions for the authorised user. */
  listSubscriptions(options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/subscriptions", {}, undefined, options);
  }

  /** `DELETE /subscriptions/{id}` — delete a subscription. */
  deleteSubscription(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", fillPath("/subscriptions/{id}", { id }), {}, undefined, options);
  }

  // ---- tag --------------------------------------------------------------

  /** `GET /tags` — retrieve tags. */
  listTags(params: ListTagsParams = {}, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/tags", compact({ ...params }), undefined, options);
  }

  /** `POST /tags` — create a new tag. */
  createTag(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/tags", {}, body, options);
  }

  /** `GET /tags/{id}` — retrieve a single tag by id. */
  getTag(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/tags/{id}", { id }), {}, undefined, options);
  }

  /** `GET /tagsets` — retrieve tag sets. */
  listTagSets(params: ListTagsParams = {}, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/tagsets", compact({ ownedBy: params.ownedBy, urlWords: params.urlWords }), undefined, options);
  }

  /** `POST /tagsets` — create a new tag set. */
  createTagSet(body: JsonObject, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("POST", "/tagsets", {}, body, options);
  }

  /** `GET /tagsets/{id}` — retrieve a single tag set by id. */
  getTagSet(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/tagsets/{id}", { id }), {}, undefined, options);
  }

  // ---- user -------------------------------------------------------------

  /** `GET /users` — list users. */
  listUsers(params: ListUsersParams = {}, options: RequestOptions = {}): Promise<JsonObject[]> {
    return this.request("GET", "/users", compact({ ...params }), undefined, options);
  }

  /** `GET /users/{id}` — retrieve a single user by id. */
  getUser(id: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/users/{id}", { id }), {}, undefined, options);
  }

  /** `GET /users/{id}/linked/{type}` — retrieve a users linked profile by type. */
  getUserLinkedProfile(id: string, type: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request("GET", fillPath("/users/{id}/linked/{type}", { id, type }), {}, undefined, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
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
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = typeof body === "string" ? body : JSON.stringify(body);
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

/** Convenience factory mirroring `new ContriblyClient(options)`. */
export function createClient(options: ClientOptions = {}): ContriblyClient {
  return new ContriblyClient(options);
}
