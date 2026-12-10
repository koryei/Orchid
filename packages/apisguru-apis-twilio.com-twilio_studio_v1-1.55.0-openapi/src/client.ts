/**
 * Zero-dependency TypeScript SDK for the Twilio Studio API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of `specs/valid/apisguru-apis-twilio.com-twilio_studio_v1-1.55.0-openapi.json`
 * is implemented and declared in {@link SDK_ENDPOINTS}.
 */

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link StudioClient}. */
export interface StudioClientOptions {
  /** API root, defaults to `https://studio.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP basic authentication. */
  accountSid?: string;
  /** Twilio auth token used for HTTP basic authentication. */
  authToken?: string;
  /** Static bearer token, used when no basic credentials are configured. */
  token?: string;
  /** Async credential supplier invoked before every request. */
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

/** Per-request options accepted by the low-level transport. */
export interface RequestOptions {
  pathParams?: Record<string, string | number | boolean>;
  query?: Record<string, string | number | boolean | undefined>;
  form?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class StudioApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "StudioApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://studio.twilio.com";

function guardValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a value containing CR or LF");
  }
  return value;
}

function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  guardValue(raw);
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || raw.includes("%")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * input that could escape the origin (SSRF / path traversal).
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: Record<string, string | number | boolean>,
  query?: Record<string, string | number | boolean | undefined>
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
    return encodePathValue(String(value));
  });
  const basePath = base.pathname.replace(/\/+$/, "");
  const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${basePath}${relative}`);
  if (url.origin !== base.origin) {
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
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodeBasic(accountSid: string, authToken: string): string {
  return `Basic ${btoa(`${guardValue(accountSid)}:${guardValue(authToken)}`)}`;
}

/** Typed client for the Twilio Studio API v1. */
export class StudioClient {
  readonly baseUrl: string;
  private readonly accountSid?: string;
  private readonly authToken?: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: StudioClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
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
        if (attempt >= this.maxRetries || !this.isRetryable(err)) {
          throw err;
        }
        const delay =
          err instanceof StudioApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(delay);
      }
    }
  }

  private isRetryable(err: unknown): boolean {
    if (err instanceof StudioApiError) {
      return RETRYABLE_STATUS.has(err.status);
    }
    return err instanceof Error;
  }

  private async authorization(): Promise<string | undefined> {
    if (this.accountSid && this.authToken) {
      return encodeBasic(this.accountSid, this.authToken);
    }
    if (this.token) {
      return `Bearer ${guardValue(this.token)}`;
    }
    if (this.getToken) {
      const supplied = await this.getToken();
      if (supplied) {
        return supplied.startsWith("Basic ") || supplied.startsWith("Bearer ")
          ? guardValue(supplied)
          : `Bearer ${guardValue(supplied)}`;
      }
    }
    return undefined;
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, guardValue(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, guardValue(value));
      }
    }
    const authorization = await this.authorization();
    if (authorization) {
      headers.set("Authorization", authorization);
    }
    let payload: string | undefined;
    if (opts.form) {
      const encoded = new URLSearchParams();
      for (const [key, value] of Object.entries(opts.form)) {
        if (value !== undefined) {
          encoded.set(key, String(value));
        }
      }
      payload = encoded.toString();
      headers.set("Content-Type", "application/x-www-form-urlencoded");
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
      const error = new StudioApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- flows --------------------------------------------------------------

  /** `GET /v1/Flows` - Retrieve a list of all Flows. */
  listFlows(query: FlowListQuery = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows", { query: { ...query } });
  }

  /** `GET /v1/Flows/{Sid}` - Retrieve a specific Flow. */
  fetchFlow(sid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{Sid}", { pathParams: { Sid: sid } });
  }

  /** `DELETE /v1/Flows/{Sid}` - Delete a specific Flow. */
  async deleteFlow(sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Flows/{Sid}", { pathParams: { Sid: sid } });
  }

  // ---- engagements (deprecated) ------------------------------------------

  /** `GET /v1/Flows/{FlowSid}/Engagements` - Retrieve a list of all Engagements for the Flow. */
  listEngagements(flowSid: string, query: PageQuery = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Engagements", {
      pathParams: { FlowSid: flowSid },
      query: { ...query },
    });
  }

  /** `POST /v1/Flows/{FlowSid}/Engagements` - Triggers a new Engagement for the Flow. */
  createEngagement(flowSid: string, form: EngagementForm): Promise<unknown> {
    return this.request<unknown>("POST", "/v1/Flows/{FlowSid}/Engagements", {
      pathParams: { FlowSid: flowSid },
      form: { ...form },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Engagements/{Sid}` - Retrieve an Engagement. */
  fetchEngagement(flowSid: string, sid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Engagements/{Sid}", {
      pathParams: { FlowSid: flowSid, Sid: sid },
    });
  }

  /** `DELETE /v1/Flows/{FlowSid}/Engagements/{Sid}` - Delete this Engagement and all Steps relating to it. */
  async deleteEngagement(flowSid: string, sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Flows/{FlowSid}/Engagements/{Sid}", {
      pathParams: { FlowSid: flowSid, Sid: sid },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Context` - Retrieve the most recent context for an Engagement. */
  fetchEngagementContext(flowSid: string, engagementSid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Context", {
      pathParams: { FlowSid: flowSid, EngagementSid: engagementSid },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps` - Retrieve a list of all Steps for an Engagement. */
  listEngagementSteps(flowSid: string, engagementSid: string, query: PageQuery = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps", {
      pathParams: { FlowSid: flowSid, EngagementSid: engagementSid },
      query: { ...query },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{Sid}` - Retrieve a Step. */
  fetchEngagementStep(flowSid: string, engagementSid: string, sid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{Sid}", {
      pathParams: { FlowSid: flowSid, EngagementSid: engagementSid, Sid: sid },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{StepSid}/Context` - Retrieve the context for an Engagement Step. */
  fetchEngagementStepContext(flowSid: string, engagementSid: string, stepSid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{StepSid}/Context", {
      pathParams: { FlowSid: flowSid, EngagementSid: engagementSid, StepSid: stepSid },
    });
  }

  // ---- executions ---------------------------------------------------------

  /** `GET /v1/Flows/{FlowSid}/Executions` - Retrieve a list of all Executions for the Flow. */
  listExecutions(flowSid: string, query: ExecutionListQuery = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Executions", {
      pathParams: { FlowSid: flowSid },
      query: { ...query },
    });
  }

  /** `POST /v1/Flows/{FlowSid}/Executions` - Triggers a new Execution for the Flow. */
  createExecution(flowSid: string, form: ExecutionForm): Promise<unknown> {
    return this.request<unknown>("POST", "/v1/Flows/{FlowSid}/Executions", {
      pathParams: { FlowSid: flowSid },
      form: { ...form },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Executions/{Sid}` - Retrieve an Execution. */
  fetchExecution(flowSid: string, sid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Executions/{Sid}", {
      pathParams: { FlowSid: flowSid, Sid: sid },
    });
  }

  /** `POST /v1/Flows/{FlowSid}/Executions/{Sid}` - Update the status of an Execution to `ended`. */
  updateExecution(flowSid: string, sid: string, form: { Status: string }): Promise<unknown> {
    return this.request<unknown>("POST", "/v1/Flows/{FlowSid}/Executions/{Sid}", {
      pathParams: { FlowSid: flowSid, Sid: sid },
      form: { Status: form.Status },
    });
  }

  /** `DELETE /v1/Flows/{FlowSid}/Executions/{Sid}` - Delete the Execution and all Steps relating to it. */
  async deleteExecution(flowSid: string, sid: string): Promise<void> {
    await this.request<void>("DELETE", "/v1/Flows/{FlowSid}/Executions/{Sid}", {
      pathParams: { FlowSid: flowSid, Sid: sid },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Context` - Retrieve the most recent context for an Execution. */
  fetchExecutionContext(flowSid: string, executionSid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Context", {
      pathParams: { FlowSid: flowSid, ExecutionSid: executionSid },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps` - Retrieve a list of all Steps for an Execution. */
  listExecutionSteps(flowSid: string, executionSid: string, query: PageQuery = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps", {
      pathParams: { FlowSid: flowSid, ExecutionSid: executionSid },
      query: { ...query },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}` - Retrieve a Step. */
  fetchExecutionStep(flowSid: string, executionSid: string, sid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}", {
      pathParams: { FlowSid: flowSid, ExecutionSid: executionSid, Sid: sid },
    });
  }

  /** `GET /v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context` - Retrieve the context for an Execution Step. */
  fetchExecutionStepContext(flowSid: string, executionSid: string, stepSid: string): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context", {
      pathParams: { FlowSid: flowSid, ExecutionSid: executionSid, StepSid: stepSid },
    });
  }
}

/** Query parameters accepted by list endpoints. */
export interface PageQuery {
  PageSize?: number;
  Page?: number;
  PageToken?: string;
}

/** Query parameters accepted by `GET /v1/Flows`. */
export interface FlowListQuery extends PageQuery {}

/** Query parameters accepted by `GET /v1/Flows/{FlowSid}/Executions`. */
export interface ExecutionListQuery extends PageQuery {
  DateCreatedFrom?: string;
  DateCreatedTo?: string;
}

/** Form body accepted by `POST /v1/Flows/{FlowSid}/Engagements`. */
export interface EngagementForm {
  To: string;
  From: string;
  Parameters?: string;
}

/** Form body accepted by `POST /v1/Flows/{FlowSid}/Executions`. */
export interface ExecutionForm {
  To: string;
  From: string;
  Parameters?: string;
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/Flows", operationId: "ListFlow" },
  { method: "GET", path: "/v1/Flows/{Sid}", operationId: "FetchFlow" },
  { method: "DELETE", path: "/v1/Flows/{Sid}", operationId: "DeleteFlow" },
  { method: "GET", path: "/v1/Flows/{FlowSid}/Engagements", operationId: "ListEngagement" },
  { method: "POST", path: "/v1/Flows/{FlowSid}/Engagements", operationId: "CreateEngagement" },
  { method: "GET", path: "/v1/Flows/{FlowSid}/Engagements/{Sid}", operationId: "FetchEngagement" },
  { method: "DELETE", path: "/v1/Flows/{FlowSid}/Engagements/{Sid}", operationId: "DeleteEngagement" },
  {
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Context",
    operationId: "FetchEngagementContext",
  },
  { method: "GET", path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps", operationId: "ListStep" },
  {
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{Sid}",
    operationId: "FetchStep",
  },
  {
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Engagements/{EngagementSid}/Steps/{StepSid}/Context",
    operationId: "FetchStepContext",
  },
  { method: "GET", path: "/v1/Flows/{FlowSid}/Executions", operationId: "ListExecution" },
  { method: "POST", path: "/v1/Flows/{FlowSid}/Executions", operationId: "CreateExecution" },
  { method: "GET", path: "/v1/Flows/{FlowSid}/Executions/{Sid}", operationId: "FetchExecution" },
  { method: "POST", path: "/v1/Flows/{FlowSid}/Executions/{Sid}", operationId: "UpdateExecution" },
  { method: "DELETE", path: "/v1/Flows/{FlowSid}/Executions/{Sid}", operationId: "DeleteExecution" },
  {
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Context",
    operationId: "FetchExecutionContext",
  },
  {
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps",
    operationId: "ListExecutionStep",
  },
  {
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}",
    operationId: "FetchExecutionStep",
  },
  {
    method: "GET",
    path: "/v1/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context",
    operationId: "FetchExecutionStepContext",
  },
];
