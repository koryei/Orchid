/**
 * Zero-dependency TypeScript SDK for the Twilio Autopilot API
 * (`apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every route is declared exactly once in {@link ROUTES},
 * which drives both the endpoint manifest and the typed method bindings.
 */

/** HTTP verbs supported by the Autopilot API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

const A = "/v1/Assistants";
const A1 = `${A}/{AssistantSid}`;
const A2 = `${A}/{Sid}`;
const D = `${A1}/Defaults`;
const FT = `${A1}/FieldTypes`;
const FT1 = `${FT}/{FieldTypeSid}/FieldValues`;
const FT2 = `${FT1}/{Sid}`;
const FT3 = `${FT}/{Sid}`;
const MB = `${A1}/ModelBuilds`;
const MB1 = `${MB}/{Sid}`;
const Q = `${A1}/Queries`;
const Q1 = `${Q}/{Sid}`;
const SS = `${A1}/StyleSheet`;
const T = `${A1}/Tasks`;
const T1 = `${T}/{Sid}`;
const TA = `${T}/{TaskSid}/Actions`;
const TF = `${T}/{TaskSid}/Fields`;
const TF1 = `${TF}/{Sid}`;
const SM = `${T}/{TaskSid}/Samples`;
const SM1 = `${SM}/{Sid}`;
const ST = `${T}/{TaskSid}/Statistics`;
const W = `${A1}/Webhooks`;
const W1 = `${W}/{Sid}`;

/** How a bound method maps its arguments: 0 = ids + options, 1 = ids + query, 2 = ids + form. */
type Kind = 0 | 1 | 2;

/** `[method, path, methodName, kind]` for 100% of the OpenAPI operations. */
const ROUTES: readonly (readonly [HttpMethod, string, string, Kind])[] = [
  ["GET", A, "listAssistant", 1],
  ["POST", A, "createAssistant", 2],
  ["POST", `${A}/Restore`, "updateRestoreAssistant", 2],
  ["GET", D, "fetchDefaults", 0],
  ["POST", D, "updateDefaults", 2],
  ["GET", `${A1}/Dialogues/{Sid}`, "fetchDialogue", 0],
  ["GET", FT, "listFieldType", 1],
  ["POST", FT, "createFieldType", 2],
  ["GET", FT1, "listFieldValue", 1],
  ["POST", FT1, "createFieldValue", 2],
  ["DELETE", FT2, "deleteFieldValue", 0],
  ["GET", FT2, "fetchFieldValue", 0],
  ["DELETE", FT3, "deleteFieldType", 0],
  ["GET", FT3, "fetchFieldType", 0],
  ["POST", FT3, "updateFieldType", 2],
  ["GET", MB, "listModelBuild", 1],
  ["POST", MB, "createModelBuild", 2],
  ["DELETE", MB1, "deleteModelBuild", 0],
  ["GET", MB1, "fetchModelBuild", 0],
  ["POST", MB1, "updateModelBuild", 2],
  ["GET", Q, "listQuery", 1],
  ["POST", Q, "createQuery", 2],
  ["DELETE", Q1, "deleteQuery", 0],
  ["GET", Q1, "fetchQuery", 0],
  ["POST", Q1, "updateQuery", 2],
  ["GET", SS, "fetchStyleSheet", 0],
  ["POST", SS, "updateStyleSheet", 2],
  ["GET", T, "listTask", 1],
  ["POST", T, "createTask", 2],
  ["DELETE", T1, "deleteTask", 0],
  ["GET", T1, "fetchTask", 0],
  ["POST", T1, "updateTask", 2],
  ["GET", TA, "fetchTaskActions", 0],
  ["POST", TA, "updateTaskActions", 2],
  ["GET", TF, "listField", 1],
  ["POST", TF, "createField", 2],
  ["DELETE", TF1, "deleteField", 0],
  ["GET", TF1, "fetchField", 0],
  ["GET", SM, "listSample", 1],
  ["POST", SM, "createSample", 2],
  ["DELETE", SM1, "deleteSample", 0],
  ["GET", SM1, "fetchSample", 0],
  ["POST", SM1, "updateSample", 2],
  ["GET", ST, "fetchTaskStatistics", 0],
  ["GET", W, "listWebhook", 1],
  ["POST", W, "createWebhook", 2],
  ["DELETE", W1, "deleteWebhook", 0],
  ["GET", W1, "fetchWebhook", 0],
  ["POST", W1, "updateWebhook", 2],
  ["DELETE", A2, "deleteAssistant", 0],
  ["GET", A2, "fetchAssistant", 0],
  ["POST", A2, "updateAssistant", 2],
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, name]) => ({
  method,
  path,
  operationId: name.charAt(0).toUpperCase() + name.slice(1),
}));

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Query-string bag accepted by list and fetch operations. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Form body bag accepted by create and update operations. */
export type FormParams = Readonly<Record<string, QueryValue>>;

/** Path parameter bag, keyed by the OpenAPI template placeholder name. */
export type PathParams = Readonly<Record<string, string>>;

/** Any JSON value returned by the API. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

/** Constructor options for {@link AutopilotClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://autopilot.twilio.com`. */
  baseUrl?: string;
  /** Account SID used for HTTP basic auth (paired with `authToken`). */
  accountSid?: string;
  /** Auth token used for HTTP basic auth (paired with `accountSid`). */
  authToken?: string;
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
  readonly signal?: AbortSignal;
}

/** Per-request shape accepted by {@link AutopilotClient.request}. */
export interface CallOptions extends RequestOptions {
  readonly pathParams?: PathParams;
  readonly query?: QueryParams;
  readonly form?: FormParams;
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

const DEFAULT_BASE_URL = "https://autopilot.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const ALLOWED_PROTOCOLS = new Set<string>(["https:", "http:"]);
const UNSAFE_SEGMENTS = new Set<string>([".", ".."]);
const PLACEHOLDER = /\{([^{}]+)\}/g;
const FORBIDDEN_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Reject header values that could break out of the header line (CRLF) or
 * smuggle a NUL byte into the request.
 */
export function assertSafeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/** Reject header names that are not RFC 7230 tokens. */
export function assertSafeHeaderName(name: string): string {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Invalid header name: ${name.slice(0, 32)}`);
  }
  return name;
}

/** Throw when a query/form key tries to pollute an object prototype. */
export function assertSafeKey(key: string): string {
  if (FORBIDDEN_KEYS.has(key)) {
    throw new Error(`Unsafe parameter name: ${key}`);
  }
  return key;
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

/** Detect `..`/`.` segments, encoded dots and encoded separators. */
function hasTraversal(value: string): boolean {
  let decoded = value;
  for (let pass = 0; pass < 3; pass += 1) {
    try {
      const next = decodeURIComponent(decoded);
      if (next === decoded) {
        break;
      }
      decoded = next;
    } catch {
      break;
    }
  }
  if (decoded.includes("/") || decoded.includes("\\")) {
    return true;
  }
  for (const segment of decoded.split(/[\\/]/)) {
    if (UNSAFE_SEGMENTS.has(segment)) {
      return true;
    }
  }
  return /(?:^|[\\/])\.\.?(?:$|[\\/])/.test(decoded);
}

/**
 * Substitute `{Placeholder}` tokens with URL-encoded path parameter values.
 * Rejects traversal segments, encoded dot segments and embedded slashes so a
 * caller cannot escape the API root.
 */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(PLACEHOLDER, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (hasTraversal(value) || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    return encodeURIComponent(value);
  });
}

/** Map positional ids onto the placeholder names of a route template. */
function pathParams(template: string, ids: readonly string[]): PathParams {
  const out: Record<string, string> = {};
  let index = 0;
  for (const match of template.matchAll(PLACEHOLDER)) {
    out[match[1] ?? ""] = ids[index] ?? "";
    index += 1;
  }
  return out;
}

function encodeForm(form: FormParams | undefined): URLSearchParams | undefined {
  if (form === undefined) {
    return undefined;
  }
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    assertSafeKey(key);
    if (value !== undefined && value !== null) {
      body.set(key, typeof value === "string" ? value : String(value));
    }
  }
  return body;
}

function basicAuthHeader(accountSid: string | undefined, authToken: string | undefined): string | undefined {
  if (accountSid === undefined || authToken === undefined) {
    return undefined;
  }
  assertSafeHeaderValue(accountSid);
  assertSafeHeaderValue(authToken);
  return `Basic ${btoa(`${accountSid}:${authToken}`)}`;
}

/** Normalise the API root; credentials embedded in the URL are refused. */
function normalizeBaseUrl(baseUrl: string): { base: string; origin: string } {
  const parsed = new URL(baseUrl);
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not embed credentials");
  }
  return { base: baseUrl.replace(/\/$/, ""), origin: parsed.origin };
}

/**
 * Typed client for the Twilio Autopilot API.
 *
 * @example
 * const client = new AutopilotClient({ accountSid, authToken });
 * const assistants = await client.listAssistant();
 */
export class AutopilotClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    const normalized = normalizeBaseUrl(options.baseUrl ?? DEFAULT_BASE_URL);
    this.baseUrl = normalized.base;
    this.origin = normalized.origin;
    this.authorization = basicAuthHeader(options.accountSid, options.authToken);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams, params?: PathParams): URL {
    const filled = fillPath(path, params);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${this.baseUrl}${relative}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Execute any operation described by {@link SDK_ENDPOINTS}. */
  async request<T = JsonValue>(
    method: HttpMethod,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, options.query, options.pathParams);
    const payload = encodeForm(options.form)?.toString();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(value));
        }
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);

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

/** Typed method surface bound from {@link ROUTES}. */
export interface AutopilotClient {
  /** `GET /v1/Assistants` (ListAssistant). */
  listAssistant(query?: QueryParams, options?: RequestOptions): Promise<AssistantPage>;
  /** `POST /v1/Assistants` (CreateAssistant). */
  createAssistant(form?: FormParams, options?: RequestOptions): Promise<Assistant>;
  /** `POST /v1/Assistants/Restore` (UpdateRestoreAssistant). */
  updateRestoreAssistant(form: FormParams, options?: RequestOptions): Promise<RestoreAssistant>;
  /** `GET /v1/Assistants/{AssistantSid}/Defaults` (FetchDefaults). */
  fetchDefaults(assistantSid: string, options?: RequestOptions): Promise<AssistantDefaults>;
  /** `POST /v1/Assistants/{AssistantSid}/Defaults` (UpdateDefaults). */
  updateDefaults(
    assistantSid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<AssistantDefaults>;
  /** `GET /v1/Assistants/{AssistantSid}/Dialogues/{Sid}` (FetchDialogue). */
  fetchDialogue(assistantSid: string, sid: string, options?: RequestOptions): Promise<Dialogue>;
  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes` (ListFieldType). */
  listFieldType(
    assistantSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<FieldTypePage>;
  /** `POST /v1/Assistants/{AssistantSid}/FieldTypes` (CreateFieldType). */
  createFieldType(
    assistantSid: string,
    form: FormParams,
    options?: RequestOptions
  ): Promise<FieldType>;
  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues` (ListFieldValue). */
  listFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<FieldValuePage>;
  /** `POST /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues` (CreateFieldValue). */
  createFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    form: FormParams,
    options?: RequestOptions
  ): Promise<FieldValue>;
  /** `DELETE /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}` (DeleteFieldValue). */
  deleteFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}` (FetchFieldValue). */
  fetchFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<FieldValue>;
  /** `DELETE /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}` (DeleteFieldType). */
  deleteFieldType(assistantSid: string, sid: string, options?: RequestOptions): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}` (FetchFieldType). */
  fetchFieldType(assistantSid: string, sid: string, options?: RequestOptions): Promise<FieldType>;
  /** `POST /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}` (UpdateFieldType). */
  updateFieldType(
    assistantSid: string,
    sid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<FieldType>;
  /** `GET /v1/Assistants/{AssistantSid}/ModelBuilds` (ListModelBuild). */
  listModelBuild(
    assistantSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<ModelBuildPage>;
  /** `POST /v1/Assistants/{AssistantSid}/ModelBuilds` (CreateModelBuild). */
  createModelBuild(
    assistantSid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<ModelBuild>;
  /** `DELETE /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}` (DeleteModelBuild). */
  deleteModelBuild(assistantSid: string, sid: string, options?: RequestOptions): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}` (FetchModelBuild). */
  fetchModelBuild(assistantSid: string, sid: string, options?: RequestOptions): Promise<ModelBuild>;
  /** `POST /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}` (UpdateModelBuild). */
  updateModelBuild(
    assistantSid: string,
    sid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<ModelBuild>;
  /** `GET /v1/Assistants/{AssistantSid}/Queries` (ListQuery). */
  listQuery(
    assistantSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<QueryPage>;
  /** `POST /v1/Assistants/{AssistantSid}/Queries` (CreateQuery). */
  createQuery(assistantSid: string, form: FormParams, options?: RequestOptions): Promise<Query>;
  /** `DELETE /v1/Assistants/{AssistantSid}/Queries/{Sid}` (DeleteQuery). */
  deleteQuery(assistantSid: string, sid: string, options?: RequestOptions): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/Queries/{Sid}` (FetchQuery). */
  fetchQuery(assistantSid: string, sid: string, options?: RequestOptions): Promise<Query>;
  /** `POST /v1/Assistants/{AssistantSid}/Queries/{Sid}` (UpdateQuery). */
  updateQuery(
    assistantSid: string,
    sid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<Query>;
  /** `GET /v1/Assistants/{AssistantSid}/StyleSheet` (FetchStyleSheet). */
  fetchStyleSheet(assistantSid: string, options?: RequestOptions): Promise<StyleSheet>;
  /** `POST /v1/Assistants/{AssistantSid}/StyleSheet` (UpdateStyleSheet). */
  updateStyleSheet(
    assistantSid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<StyleSheet>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks` (ListTask). */
  listTask(
    assistantSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<TaskPage>;
  /** `POST /v1/Assistants/{AssistantSid}/Tasks` (CreateTask). */
  createTask(assistantSid: string, form: FormParams, options?: RequestOptions): Promise<Task>;
  /** `DELETE /v1/Assistants/{AssistantSid}/Tasks/{Sid}` (DeleteTask). */
  deleteTask(assistantSid: string, sid: string, options?: RequestOptions): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{Sid}` (FetchTask). */
  fetchTask(assistantSid: string, sid: string, options?: RequestOptions): Promise<Task>;
  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{Sid}` (UpdateTask). */
  updateTask(
    assistantSid: string,
    sid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<Task>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions` (FetchTaskActions). */
  fetchTaskActions(
    assistantSid: string,
    taskSid: string,
    options?: RequestOptions
  ): Promise<TaskActions>;
  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions` (UpdateTaskActions). */
  updateTaskActions(
    assistantSid: string,
    taskSid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<TaskActions>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields` (ListField). */
  listField(
    assistantSid: string,
    taskSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<FieldPage>;
  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields` (CreateField). */
  createField(
    assistantSid: string,
    taskSid: string,
    form: FormParams,
    options?: RequestOptions
  ): Promise<Field>;
  /** `DELETE /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}` (DeleteField). */
  deleteField(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}` (FetchField). */
  fetchField(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<Field>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples` (ListSample). */
  listSample(
    assistantSid: string,
    taskSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<SamplePage>;
  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples` (CreateSample). */
  createSample(
    assistantSid: string,
    taskSid: string,
    form: FormParams,
    options?: RequestOptions
  ): Promise<Sample>;
  /** `DELETE /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}` (DeleteSample). */
  deleteSample(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}` (FetchSample). */
  fetchSample(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options?: RequestOptions
  ): Promise<Sample>;
  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}` (UpdateSample). */
  updateSample(
    assistantSid: string,
    taskSid: string,
    sid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<Sample>;
  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Statistics` (FetchTaskStatistics). */
  fetchTaskStatistics(
    assistantSid: string,
    taskSid: string,
    options?: RequestOptions
  ): Promise<TaskStatistics>;
  /** `GET /v1/Assistants/{AssistantSid}/Webhooks` (ListWebhook). */
  listWebhook(
    assistantSid: string,
    query?: QueryParams,
    options?: RequestOptions
  ): Promise<WebhookPage>;
  /** `POST /v1/Assistants/{AssistantSid}/Webhooks` (CreateWebhook). */
  createWebhook(
    assistantSid: string,
    form: FormParams,
    options?: RequestOptions
  ): Promise<Webhook>;
  /** `DELETE /v1/Assistants/{AssistantSid}/Webhooks/{Sid}` (DeleteWebhook). */
  deleteWebhook(assistantSid: string, sid: string, options?: RequestOptions): Promise<void>;
  /** `GET /v1/Assistants/{AssistantSid}/Webhooks/{Sid}` (FetchWebhook). */
  fetchWebhook(assistantSid: string, sid: string, options?: RequestOptions): Promise<Webhook>;
  /** `POST /v1/Assistants/{AssistantSid}/Webhooks/{Sid}` (UpdateWebhook). */
  updateWebhook(
    assistantSid: string,
    sid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<Webhook>;
  /** `DELETE /v1/Assistants/{Sid}` (DeleteAssistant). */
  deleteAssistant(sid: string, options?: RequestOptions): Promise<void>;
  /** `GET /v1/Assistants/{Sid}` (FetchAssistant). */
  fetchAssistant(sid: string, options?: RequestOptions): Promise<Assistant>;
  /** `POST /v1/Assistants/{Sid}` (UpdateAssistant). */
  updateAssistant(
    sid: string,
    form?: FormParams,
    options?: RequestOptions
  ): Promise<Assistant>;
}

const prototype = AutopilotClient.prototype as unknown as Record<
  string,
  (this: AutopilotClient, ...args: unknown[]) => Promise<unknown>
>;

for (const [method, path, name, kind] of ROUTES) {
  const arity = path.split("{").length - 1;
  prototype[name] = function (this: AutopilotClient, ...args: unknown[]): Promise<unknown> {
    const ids = args.slice(0, arity) as string[];
    const value = args[arity];
    const options = (kind === 0 ? value : args[arity + 1]) as RequestOptions | undefined;
    const payload: CallOptions =
      kind === 1 ? { query: value as QueryParams } : kind === 2 ? { form: value as FormParams } : {};
    return this.request(method, path, {
      ...payload,
      ...options,
      pathParams: pathParams(path, ids),
    });
  };
}

/** Base shape shared by every Twilio Autopilot resource. */
export interface TwilioResource {
  readonly account_sid?: string | null;
  readonly url?: string | null;
}

/** `autopilot.v1.assistant` */
export interface Assistant extends TwilioResource {
  readonly callback_events?: string | null;
  readonly callback_url?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly development_stage?: string | null;
  readonly friendly_name?: string | null;
  readonly latest_model_build_sid?: string | null;
  readonly links?: Record<string, string> | null;
  readonly log_queries?: boolean | null;
  readonly needs_model_build?: boolean | null;
  readonly sid?: string | null;
  readonly unique_name?: string | null;
}

/** `autopilot.v1.restore_assistant` */
export interface RestoreAssistant extends Assistant {}

/** `autopilot.v1.assistant.defaults` */
export interface AssistantDefaults extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly data?: unknown;
}

/** `autopilot.v1.assistant.dialogue` */
export interface Dialogue extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly data?: unknown;
  readonly sid?: string | null;
}

/** `autopilot.v1.assistant.field_type` */
export interface FieldType extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly links?: Record<string, string> | null;
  readonly sid?: string | null;
  readonly unique_name?: string | null;
}

/** `autopilot.v1.assistant.field_type.field_value` */
export interface FieldValue extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly field_type_sid?: string | null;
  readonly language?: string | null;
  readonly sid?: string | null;
  readonly synonym_of?: string | null;
  readonly value?: string | null;
}

/** `autopilot.v1.assistant.model_build` */
export interface ModelBuild extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly build_duration?: number | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly error_code?: number | null;
  readonly sid?: string | null;
  readonly status?: string | null;
  readonly unique_name?: string | null;
}

/** `autopilot.v1.assistant.query` */
export interface Query extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly dialogue_sid?: string | null;
  readonly language?: string | null;
  readonly model_build_sid?: string | null;
  readonly query?: string | null;
  readonly results?: unknown;
  readonly sample_sid?: string | null;
  readonly sid?: string | null;
  readonly source_channel?: string | null;
  readonly status?: string | null;
}

/** `autopilot.v1.assistant.style_sheet` */
export interface StyleSheet extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly data?: unknown;
}

/** `autopilot.v1.assistant.task` */
export interface Task extends TwilioResource {
  readonly actions_url?: string | null;
  readonly assistant_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly links?: Record<string, string> | null;
  readonly sid?: string | null;
  readonly unique_name?: string | null;
}

/** `autopilot.v1.assistant.task.field` */
export interface Field extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly field_type?: string | null;
  readonly sid?: string | null;
  readonly task_sid?: string | null;
  readonly unique_name?: string | null;
}

/** `autopilot.v1.assistant.task.sample` */
export interface Sample extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly language?: string | null;
  readonly sid?: string | null;
  readonly source_channel?: string | null;
  readonly tagged_text?: string | null;
  readonly task_sid?: string | null;
}

/** `autopilot.v1.assistant.task.task_actions` */
export interface TaskActions extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly data?: unknown;
  readonly task_sid?: string | null;
}

/** `autopilot.v1.assistant.task.task_statistics` */
export interface TaskStatistics extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly fields_count?: number | null;
  readonly samples_count?: number | null;
  readonly task_sid?: string | null;
}

/** `autopilot.v1.assistant.webhook` */
export interface Webhook extends TwilioResource {
  readonly assistant_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly events?: string | null;
  readonly sid?: string | null;
  readonly unique_name?: string | null;
  readonly webhook_method?: string | null;
  readonly webhook_url?: string | null;
}

/** Pagination metadata returned by Twilio list operations. */
export interface PageMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** `ListAssistantResponse` */
export interface AssistantPage {
  readonly assistants?: Assistant[];
  readonly meta?: PageMeta;
}

/** `ListFieldTypeResponse` */
export interface FieldTypePage {
  readonly field_types?: FieldType[];
  readonly meta?: PageMeta;
}

/** `ListFieldValueResponse` */
export interface FieldValuePage {
  readonly field_values?: FieldValue[];
  readonly meta?: PageMeta;
}

/** `ListModelBuildResponse` */
export interface ModelBuildPage {
  readonly model_builds?: ModelBuild[];
  readonly meta?: PageMeta;
}

/** `ListQueryResponse` */
export interface QueryPage {
  readonly queries?: Query[];
  readonly meta?: PageMeta;
}

/** `ListTaskResponse` */
export interface TaskPage {
  readonly tasks?: Task[];
  readonly meta?: PageMeta;
}

/** `ListFieldResponse` */
export interface FieldPage {
  readonly fields?: Field[];
  readonly meta?: PageMeta;
}

/** `ListSampleResponse` */
export interface SamplePage {
  readonly samples?: Sample[];
  readonly meta?: PageMeta;
}

/** `ListWebhookResponse` */
export interface WebhookPage {
  readonly webhooks?: Webhook[];
  readonly meta?: PageMeta;
}

/** Convenience factory mirroring `new AutopilotClient(options)`. */
export function createClient(options: ClientOptions = {}): AutopilotClient {
  return new AutopilotClient(options);
}
