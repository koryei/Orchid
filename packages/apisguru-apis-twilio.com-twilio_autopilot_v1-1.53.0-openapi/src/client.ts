/**
 * Zero-dependency TypeScript SDK for the Twilio Autopilot API
 * (`apisguru-apis-twilio.com-twilio_autopilot_v1-1.53.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`.
 */

/** HTTP verbs supported by the Autopilot API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1/Assistants", operationId: "ListAssistant" },
  { method: "POST", path: "/v1/Assistants", operationId: "CreateAssistant" },
  { method: "POST", path: "/v1/Assistants/Restore", operationId: "UpdateRestoreAssistant" },
  { method: "GET", path: "/v1/Assistants/{AssistantSid}/Defaults", operationId: "FetchDefaults" },
  { method: "POST", path: "/v1/Assistants/{AssistantSid}/Defaults", operationId: "UpdateDefaults" },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Dialogues/{Sid}",
    operationId: "FetchDialogue",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes",
    operationId: "ListFieldType",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes",
    operationId: "CreateFieldType",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues",
    operationId: "ListFieldValue",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues",
    operationId: "CreateFieldValue",
  },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}",
    operationId: "DeleteFieldValue",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}",
    operationId: "FetchFieldValue",
  },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}",
    operationId: "DeleteFieldType",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}",
    operationId: "FetchFieldType",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}",
    operationId: "UpdateFieldType",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/ModelBuilds",
    operationId: "ListModelBuild",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/ModelBuilds",
    operationId: "CreateModelBuild",
  },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}",
    operationId: "DeleteModelBuild",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}",
    operationId: "FetchModelBuild",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}",
    operationId: "UpdateModelBuild",
  },
  { method: "GET", path: "/v1/Assistants/{AssistantSid}/Queries", operationId: "ListQuery" },
  { method: "POST", path: "/v1/Assistants/{AssistantSid}/Queries", operationId: "CreateQuery" },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/Queries/{Sid}",
    operationId: "DeleteQuery",
  },
  { method: "GET", path: "/v1/Assistants/{AssistantSid}/Queries/{Sid}", operationId: "FetchQuery" },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/Queries/{Sid}",
    operationId: "UpdateQuery",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/StyleSheet",
    operationId: "FetchStyleSheet",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/StyleSheet",
    operationId: "UpdateStyleSheet",
  },
  { method: "GET", path: "/v1/Assistants/{AssistantSid}/Tasks", operationId: "ListTask" },
  { method: "POST", path: "/v1/Assistants/{AssistantSid}/Tasks", operationId: "CreateTask" },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{Sid}",
    operationId: "DeleteTask",
  },
  { method: "GET", path: "/v1/Assistants/{AssistantSid}/Tasks/{Sid}", operationId: "FetchTask" },
  { method: "POST", path: "/v1/Assistants/{AssistantSid}/Tasks/{Sid}", operationId: "UpdateTask" },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions",
    operationId: "FetchTaskActions",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions",
    operationId: "UpdateTaskActions",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields",
    operationId: "ListField",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields",
    operationId: "CreateField",
  },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}",
    operationId: "DeleteField",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}",
    operationId: "FetchField",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples",
    operationId: "ListSample",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples",
    operationId: "CreateSample",
  },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
    operationId: "DeleteSample",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
    operationId: "FetchSample",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
    operationId: "UpdateSample",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Statistics",
    operationId: "FetchTaskStatistics",
  },
  { method: "GET", path: "/v1/Assistants/{AssistantSid}/Webhooks", operationId: "ListWebhook" },
  { method: "POST", path: "/v1/Assistants/{AssistantSid}/Webhooks", operationId: "CreateWebhook" },
  {
    method: "DELETE",
    path: "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}",
    operationId: "DeleteWebhook",
  },
  {
    method: "GET",
    path: "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}",
    operationId: "FetchWebhook",
  },
  {
    method: "POST",
    path: "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}",
    operationId: "UpdateWebhook",
  },
  { method: "DELETE", path: "/v1/Assistants/{Sid}", operationId: "DeleteAssistant" },
  { method: "GET", path: "/v1/Assistants/{Sid}", operationId: "FetchAssistant" },
  { method: "POST", path: "/v1/Assistants/{Sid}", operationId: "UpdateAssistant" },
];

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
const UNSAFE_SEGMENTS = new Set<string>([".", ".."]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

/**
 * Substitute `{Placeholder}` tokens with URL-encoded path parameter values.
 * Rejects `..` traversal segments so a caller cannot escape the API root.
 */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^{}]+)\}/g, (_match: string, key: string, offset: number): string => {
    const value = params[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing path parameter: ${key}`);
    }
    if (UNSAFE_SEGMENTS.has(value) || value.includes("/") || value.includes("\\")) {
      throw new Error(`Unsafe path parameter: ${key}`);
    }
    void offset;
    return encodeURIComponent(value);
  });
}

function encodeForm(form: FormParams | undefined): URLSearchParams | undefined {
  if (form === undefined) {
    return undefined;
  }
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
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
  return `Basic ${btoa(`${accountSid}:${authToken}`)}`;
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
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization = basicAuthHeader(options.accountSid, options.authToken);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: QueryParams, pathParams?: PathParams): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const filled = fillPath(path, pathParams);
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const baseUrl = new URL(base);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== baseUrl.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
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
    const form = encodeForm(options.form);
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
        if (this.authorization !== undefined) {
          headers.set("Authorization", this.authorization);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (form !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
          init.body = form.toString();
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

  /** `GET /v1/Assistants` (ListAssistant). */
  listAssistant(query: QueryParams = {}, options: RequestOptions = {}): Promise<AssistantPage> {
    return this.request<AssistantPage>("GET", "/v1/Assistants", { query, ...options });
  }

  /** `POST /v1/Assistants` (CreateAssistant). */
  createAssistant(form: FormParams = {}, options: RequestOptions = {}): Promise<Assistant> {
    return this.request<Assistant>("POST", "/v1/Assistants", { form, ...options });
  }

  /** `POST /v1/Assistants/Restore` (UpdateRestoreAssistant). */
  updateRestoreAssistant(form: FormParams, options: RequestOptions = {}): Promise<RestoreAssistant> {
    return this.request<RestoreAssistant>("POST", "/v1/Assistants/Restore", { form, ...options });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Defaults` (FetchDefaults). */
  fetchDefaults(assistantSid: string, options: RequestOptions = {}): Promise<AssistantDefaults> {
    return this.request<AssistantDefaults>("GET", "/v1/Assistants/{AssistantSid}/Defaults", {
      pathParams: { AssistantSid: assistantSid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Defaults` (UpdateDefaults). */
  updateDefaults(
    assistantSid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<AssistantDefaults> {
    return this.request<AssistantDefaults>("POST", "/v1/Assistants/{AssistantSid}/Defaults", {
      pathParams: { AssistantSid: assistantSid },
      form,
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Dialogues/{Sid}` (FetchDialogue). */
  fetchDialogue(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<Dialogue> {
    return this.request<Dialogue>("GET", "/v1/Assistants/{AssistantSid}/Dialogues/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes` (ListFieldType). */
  listFieldType(
    assistantSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<FieldTypePage> {
    return this.request<FieldTypePage>("GET", "/v1/Assistants/{AssistantSid}/FieldTypes", {
      pathParams: { AssistantSid: assistantSid },
      query,
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/FieldTypes` (CreateFieldType). */
  createFieldType(
    assistantSid: string,
    form: FormParams,
    options: RequestOptions = {}
  ): Promise<FieldType> {
    return this.request<FieldType>("POST", "/v1/Assistants/{AssistantSid}/FieldTypes", {
      pathParams: { AssistantSid: assistantSid },
      form,
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues` (ListFieldValue). */
  listFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<FieldValuePage> {
    return this.request<FieldValuePage>(
      "GET",
      "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues",
      { pathParams: { AssistantSid: assistantSid, FieldTypeSid: fieldTypeSid }, query, ...options }
    );
  }

  /** `POST /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues` (CreateFieldValue). */
  createFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    form: FormParams,
    options: RequestOptions = {}
  ): Promise<FieldValue> {
    return this.request<FieldValue>(
      "POST",
      "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues",
      { pathParams: { AssistantSid: assistantSid, FieldTypeSid: fieldTypeSid }, form, ...options }
    );
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}` (DeleteFieldValue). */
  deleteFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}",
      { pathParams: { AssistantSid: assistantSid, FieldTypeSid: fieldTypeSid, Sid: sid }, ...options }
    );
  }

  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}` (FetchFieldValue). */
  fetchFieldValue(
    assistantSid: string,
    fieldTypeSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<FieldValue> {
    return this.request<FieldValue>(
      "GET",
      "/v1/Assistants/{AssistantSid}/FieldTypes/{FieldTypeSid}/FieldValues/{Sid}",
      { pathParams: { AssistantSid: assistantSid, FieldTypeSid: fieldTypeSid, Sid: sid }, ...options }
    );
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}` (DeleteFieldType). */
  deleteFieldType(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}` (FetchFieldType). */
  fetchFieldType(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<FieldType> {
    return this.request<FieldType>("GET", "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/FieldTypes/{Sid}` (UpdateFieldType). */
  updateFieldType(
    assistantSid: string,
    sid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<FieldType> {
    return this.request<FieldType>("POST", "/v1/Assistants/{AssistantSid}/FieldTypes/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      form,
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/ModelBuilds` (ListModelBuild). */
  listModelBuild(
    assistantSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<ModelBuildPage> {
    return this.request<ModelBuildPage>("GET", "/v1/Assistants/{AssistantSid}/ModelBuilds", {
      pathParams: { AssistantSid: assistantSid },
      query,
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/ModelBuilds` (CreateModelBuild). */
  createModelBuild(
    assistantSid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<ModelBuild> {
    return this.request<ModelBuild>("POST", "/v1/Assistants/{AssistantSid}/ModelBuilds", {
      pathParams: { AssistantSid: assistantSid },
      form,
      ...options,
    });
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}` (DeleteModelBuild). */
  deleteModelBuild(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}` (FetchModelBuild). */
  fetchModelBuild(
    assistantSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<ModelBuild> {
    return this.request<ModelBuild>("GET", "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}` (UpdateModelBuild). */
  updateModelBuild(
    assistantSid: string,
    sid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<ModelBuild> {
    return this.request<ModelBuild>("POST", "/v1/Assistants/{AssistantSid}/ModelBuilds/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      form,
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Queries` (ListQuery). */
  listQuery(
    assistantSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<QueryPage> {
    return this.request<QueryPage>("GET", "/v1/Assistants/{AssistantSid}/Queries", {
      pathParams: { AssistantSid: assistantSid },
      query,
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Queries` (CreateQuery). */
  createQuery(assistantSid: string, form: FormParams, options: RequestOptions = {}): Promise<Query> {
    return this.request<Query>("POST", "/v1/Assistants/{AssistantSid}/Queries", {
      pathParams: { AssistantSid: assistantSid },
      form,
      ...options,
    });
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/Queries/{Sid}` (DeleteQuery). */
  deleteQuery(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Assistants/{AssistantSid}/Queries/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Queries/{Sid}` (FetchQuery). */
  fetchQuery(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<Query> {
    return this.request<Query>("GET", "/v1/Assistants/{AssistantSid}/Queries/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Queries/{Sid}` (UpdateQuery). */
  updateQuery(
    assistantSid: string,
    sid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<Query> {
    return this.request<Query>("POST", "/v1/Assistants/{AssistantSid}/Queries/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      form,
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/StyleSheet` (FetchStyleSheet). */
  fetchStyleSheet(assistantSid: string, options: RequestOptions = {}): Promise<StyleSheet> {
    return this.request<StyleSheet>("GET", "/v1/Assistants/{AssistantSid}/StyleSheet", {
      pathParams: { AssistantSid: assistantSid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/StyleSheet` (UpdateStyleSheet). */
  updateStyleSheet(
    assistantSid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<StyleSheet> {
    return this.request<StyleSheet>("POST", "/v1/Assistants/{AssistantSid}/StyleSheet", {
      pathParams: { AssistantSid: assistantSid },
      form,
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks` (ListTask). */
  listTask(
    assistantSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<TaskPage> {
    return this.request<TaskPage>("GET", "/v1/Assistants/{AssistantSid}/Tasks", {
      pathParams: { AssistantSid: assistantSid },
      query,
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Tasks` (CreateTask). */
  createTask(assistantSid: string, form: FormParams, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("POST", "/v1/Assistants/{AssistantSid}/Tasks", {
      pathParams: { AssistantSid: assistantSid },
      form,
      ...options,
    });
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/Tasks/{Sid}` (DeleteTask). */
  deleteTask(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Assistants/{AssistantSid}/Tasks/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{Sid}` (FetchTask). */
  fetchTask(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<Task> {
    return this.request<Task>("GET", "/v1/Assistants/{AssistantSid}/Tasks/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{Sid}` (UpdateTask). */
  updateTask(
    assistantSid: string,
    sid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<Task> {
    return this.request<Task>("POST", "/v1/Assistants/{AssistantSid}/Tasks/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      form,
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions` (FetchTaskActions). */
  fetchTaskActions(
    assistantSid: string,
    taskSid: string,
    options: RequestOptions = {}
  ): Promise<TaskActions> {
    return this.request<TaskActions>(
      "GET",
      "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions",
      { pathParams: { AssistantSid: assistantSid, TaskSid: taskSid }, ...options }
    );
  }

  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions` (UpdateTaskActions). */
  updateTaskActions(
    assistantSid: string,
    taskSid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<TaskActions> {
    return this.request<TaskActions>(
      "POST",
      "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Actions",
      { pathParams: { AssistantSid: assistantSid, TaskSid: taskSid }, form, ...options }
    );
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields` (ListField). */
  listField(
    assistantSid: string,
    taskSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<FieldPage> {
    return this.request<FieldPage>("GET", "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields", {
      pathParams: { AssistantSid: assistantSid, TaskSid: taskSid },
      query,
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields` (CreateField). */
  createField(
    assistantSid: string,
    taskSid: string,
    form: FormParams,
    options: RequestOptions = {}
  ): Promise<Field> {
    return this.request<Field>("POST", "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields", {
      pathParams: { AssistantSid: assistantSid, TaskSid: taskSid },
      form,
      ...options,
    });
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}` (DeleteField). */
  deleteField(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>("DELETE", "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}", {
      pathParams: { AssistantSid: assistantSid, TaskSid: taskSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}` (FetchField). */
  fetchField(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<Field> {
    return this.request<Field>("GET", "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Fields/{Sid}", {
      pathParams: { AssistantSid: assistantSid, TaskSid: taskSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples` (ListSample). */
  listSample(
    assistantSid: string,
    taskSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<SamplePage> {
    return this.request<SamplePage>("GET", "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples", {
      pathParams: { AssistantSid: assistantSid, TaskSid: taskSid },
      query,
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples` (CreateSample). */
  createSample(
    assistantSid: string,
    taskSid: string,
    form: FormParams,
    options: RequestOptions = {}
  ): Promise<Sample> {
    return this.request<Sample>("POST", "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples", {
      pathParams: { AssistantSid: assistantSid, TaskSid: taskSid },
      form,
      ...options,
    });
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}` (DeleteSample). */
  deleteSample(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
      { pathParams: { AssistantSid: assistantSid, TaskSid: taskSid, Sid: sid }, ...options }
    );
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}` (FetchSample). */
  fetchSample(
    assistantSid: string,
    taskSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<Sample> {
    return this.request<Sample>("GET", "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}", {
      pathParams: { AssistantSid: assistantSid, TaskSid: taskSid, Sid: sid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}` (UpdateSample). */
  updateSample(
    assistantSid: string,
    taskSid: string,
    sid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<Sample> {
    return this.request<Sample>(
      "POST",
      "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Samples/{Sid}",
      { pathParams: { AssistantSid: assistantSid, TaskSid: taskSid, Sid: sid }, form, ...options }
    );
  }

  /** `GET /v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Statistics` (FetchTaskStatistics). */
  fetchTaskStatistics(
    assistantSid: string,
    taskSid: string,
    options: RequestOptions = {}
  ): Promise<TaskStatistics> {
    return this.request<TaskStatistics>(
      "GET",
      "/v1/Assistants/{AssistantSid}/Tasks/{TaskSid}/Statistics",
      { pathParams: { AssistantSid: assistantSid, TaskSid: taskSid }, ...options }
    );
  }

  /** `GET /v1/Assistants/{AssistantSid}/Webhooks` (ListWebhook). */
  listWebhook(
    assistantSid: string,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<WebhookPage> {
    return this.request<WebhookPage>("GET", "/v1/Assistants/{AssistantSid}/Webhooks", {
      pathParams: { AssistantSid: assistantSid },
      query,
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Webhooks` (CreateWebhook). */
  createWebhook(
    assistantSid: string,
    form: FormParams,
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.request<Webhook>("POST", "/v1/Assistants/{AssistantSid}/Webhooks", {
      pathParams: { AssistantSid: assistantSid },
      form,
      ...options,
    });
  }

  /** `DELETE /v1/Assistants/{AssistantSid}/Webhooks/{Sid}` (DeleteWebhook). */
  deleteWebhook(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{AssistantSid}/Webhooks/{Sid}` (FetchWebhook). */
  fetchWebhook(assistantSid: string, sid: string, options: RequestOptions = {}): Promise<Webhook> {
    return this.request<Webhook>("GET", "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{AssistantSid}/Webhooks/{Sid}` (UpdateWebhook). */
  updateWebhook(
    assistantSid: string,
    sid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<Webhook> {
    return this.request<Webhook>("POST", "/v1/Assistants/{AssistantSid}/Webhooks/{Sid}", {
      pathParams: { AssistantSid: assistantSid, Sid: sid },
      form,
      ...options,
    });
  }

  /** `DELETE /v1/Assistants/{Sid}` (DeleteAssistant). */
  deleteAssistant(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Assistants/{Sid}", {
      pathParams: { Sid: sid },
      ...options,
    });
  }

  /** `GET /v1/Assistants/{Sid}` (FetchAssistant). */
  fetchAssistant(sid: string, options: RequestOptions = {}): Promise<Assistant> {
    return this.request<Assistant>("GET", "/v1/Assistants/{Sid}", {
      pathParams: { Sid: sid },
      ...options,
    });
  }

  /** `POST /v1/Assistants/{Sid}` (UpdateAssistant). */
  updateAssistant(
    sid: string,
    form: FormParams = {},
    options: RequestOptions = {}
  ): Promise<Assistant> {
    return this.request<Assistant>("POST", "/v1/Assistants/{Sid}", {
      pathParams: { Sid: sid },
      form,
      ...options,
    });
  }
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
