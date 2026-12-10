/**
 * Zero-dependency TypeScript SDK for the Twilio Studio v2 API
 * (`apisguru-apis-twilio.com-twilio_studio_v2-1.55.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams`,
 * `TextEncoder`, `AbortController` and `btoa`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/Flows", operationId: "ListFlow" },
  { method: "POST", path: "/v2/Flows", operationId: "CreateFlow" },
  { method: "POST", path: "/v2/Flows/Validate", operationId: "UpdateFlowValidate" },
  { method: "GET", path: "/v2/Flows/{FlowSid}/Executions", operationId: "ListExecution" },
  { method: "POST", path: "/v2/Flows/{FlowSid}/Executions", operationId: "CreateExecution" },
  {
    method: "GET",
    path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Context",
    operationId: "FetchExecutionContext",
  },
  {
    method: "GET",
    path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps",
    operationId: "ListExecutionStep",
  },
  {
    method: "GET",
    path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}",
    operationId: "FetchExecutionStep",
  },
  {
    method: "GET",
    path: "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context",
    operationId: "FetchExecutionStepContext",
  },
  { method: "DELETE", path: "/v2/Flows/{FlowSid}/Executions/{Sid}", operationId: "DeleteExecution" },
  { method: "GET", path: "/v2/Flows/{FlowSid}/Executions/{Sid}", operationId: "FetchExecution" },
  { method: "POST", path: "/v2/Flows/{FlowSid}/Executions/{Sid}", operationId: "UpdateExecution" },
  { method: "DELETE", path: "/v2/Flows/{Sid}", operationId: "DeleteFlow" },
  { method: "GET", path: "/v2/Flows/{Sid}", operationId: "FetchFlow" },
  { method: "POST", path: "/v2/Flows/{Sid}", operationId: "UpdateFlow" },
  { method: "GET", path: "/v2/Flows/{Sid}/Revisions", operationId: "ListFlowRevision" },
  { method: "GET", path: "/v2/Flows/{Sid}/Revisions/{Revision}", operationId: "FetchFlowRevision" },
  { method: "GET", path: "/v2/Flows/{Sid}/TestUsers", operationId: "FetchTestUser" },
  { method: "POST", path: "/v2/Flows/{Sid}/TestUsers", operationId: "UpdateTestUser" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The status of a Flow: `draft` or `published`. */
export type FlowStatus = "draft" | "published";

/** The status of an Execution: `active` or `ended`. */
export type ExecutionStatus = "active" | "ended";

/** Pagination metadata returned by every Twilio list operation. */
export interface Meta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** A Studio Flow resource. */
export interface Flow {
  readonly account_sid?: string | null;
  readonly commit_message?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly definition?: unknown;
  readonly errors?: readonly unknown[] | null;
  readonly friendly_name?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly revision?: number | null;
  readonly sid?: string | null;
  readonly status?: FlowStatus | null;
  readonly url?: string | null;
  readonly valid?: boolean | null;
  readonly warnings?: readonly unknown[] | null;
  readonly webhook_url?: string | null;
}

/** A Studio Flow Execution resource. */
export interface Execution {
  readonly account_sid?: string | null;
  readonly contact_channel_address?: string | null;
  readonly context?: unknown;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly flow_sid?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly sid?: string | null;
  readonly status?: ExecutionStatus | null;
  readonly url?: string | null;
}

/** The JSON context of an Execution. */
export interface ExecutionContext {
  readonly account_sid?: string | null;
  readonly context?: unknown;
  readonly execution_sid?: string | null;
  readonly flow_sid?: string | null;
  readonly url?: string | null;
}

/** One Step within an Execution. */
export interface ExecutionStep {
  readonly account_sid?: string | null;
  readonly context?: unknown;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly execution_sid?: string | null;
  readonly flow_sid?: string | null;
  readonly links?: Record<string, unknown> | null;
  readonly name?: string | null;
  readonly sid?: string | null;
  readonly transitioned_from?: string | null;
  readonly transitioned_to?: string | null;
  readonly url?: string | null;
}

/** The JSON context of an Execution Step. */
export interface ExecutionStepContext {
  readonly account_sid?: string | null;
  readonly context?: unknown;
  readonly execution_sid?: string | null;
  readonly flow_sid?: string | null;
  readonly step_sid?: string | null;
  readonly url?: string | null;
}

/** One revision of a Flow definition. */
export interface FlowRevision {
  readonly account_sid?: string | null;
  readonly commit_message?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly definition?: unknown;
  readonly errors?: readonly unknown[] | null;
  readonly friendly_name?: string | null;
  readonly revision?: number | null;
  readonly sid?: string | null;
  readonly status?: FlowStatus | null;
  readonly url?: string | null;
  readonly valid?: boolean | null;
}

/** The test users allowed to test draft Flow versions. */
export interface TestUser {
  readonly sid?: string | null;
  readonly test_users?: readonly string[] | null;
  readonly url?: string | null;
}

/** The result of validating a Flow definition. */
export interface FlowValidate {
  readonly valid?: boolean | null;
}

/** Paginated Flow list. */
export interface FlowList {
  readonly flows?: readonly Flow[];
  readonly meta?: Meta;
}

/** Paginated Execution list. */
export interface ExecutionList {
  readonly executions?: readonly Execution[];
  readonly meta?: Meta;
}

/** Paginated Execution Step list. */
export interface ExecutionStepList {
  readonly steps?: readonly ExecutionStep[];
  readonly meta?: Meta;
}

/** Paginated Flow revision list. */
export interface FlowRevisionList {
  readonly revisions?: readonly FlowRevision[];
  readonly meta?: Meta;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Pagination parameters shared by every list operation. */
export interface PageParams {
  readonly PageSize?: number;
  readonly Page?: number;
  readonly PageToken?: string;
}

/** Parameters of `GET /v2/Flows/{FlowSid}/Executions`. */
export interface ListExecutionParams extends PageParams {
  readonly DateCreatedFrom?: string;
  readonly DateCreatedTo?: string;
}

/** Body of `POST /v2/Flows`. */
export interface CreateFlowParams {
  readonly FriendlyName: string;
  readonly Status: FlowStatus;
  readonly Definition: unknown;
  readonly CommitMessage?: string;
}

/** Body of `POST /v2/Flows/{Sid}`. */
export interface UpdateFlowParams {
  readonly Status: FlowStatus;
  readonly FriendlyName?: string;
  readonly Definition?: unknown;
  readonly CommitMessage?: string;
}

/** Body of `POST /v2/Flows/Validate`. */
export interface FlowValidateParams {
  readonly FriendlyName: string;
  readonly Status: FlowStatus;
  readonly Definition: unknown;
  readonly CommitMessage?: string;
}

/** Body of `POST /v2/Flows/{FlowSid}/Executions`. */
export interface CreateExecutionParams {
  readonly To: string;
  readonly From: string;
  readonly Parameters?: unknown;
}

/** Body of `POST /v2/Flows/{FlowSid}/Executions/{Sid}`. */
export interface UpdateExecutionParams {
  readonly Status: "ended";
}

/** Body of `POST /v2/Flows/{Sid}/TestUsers`. */
export interface UpdateTestUserParams {
  readonly TestUsers: readonly string[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the Twilio Studio server of the OpenAPI document. */
  readonly baseUrl?: string;
  /** Account SID used for HTTP basic authentication. */
  readonly accountSid?: string;
  /** Auth token used for HTTP basic authentication. */
  readonly authToken?: string;
  /** Basic-auth user overriding `accountSid`. */
  readonly username?: string;
  /** Basic-auth password overriding `authToken`. */
  readonly password?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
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

const DEFAULT_BASE_URL = "https://studio.twilio.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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

function base64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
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

function encodeForm(values: object): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, raw] of Object.entries(values) as [string, unknown][]) {
    if (raw === undefined || raw === null) {
      continue;
    }
    if (Array.isArray(raw)) {
      const list: unknown[] = raw;
      for (const item of list) {
        params.append(key, String(item));
      }
      continue;
    }
    if (typeof raw === "object") {
      params.append(key, JSON.stringify(raw));
      continue;
    }
    params.append(key, String(raw));
  }
  return params;
}

/** Request shape accepted by the internal transport. */
interface RequestInit_ {
  readonly query?: Record<string, QueryValue>;
  readonly form?: object;
  readonly signal?: AbortSignal;
}

/**
 * Typed client for the Twilio Studio v2 API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const flows = await client.listFlows({ PageSize: 20 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accountSid: string | undefined;
  private readonly authToken: string | undefined;
  private readonly username: string | undefined;
  private readonly password: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accountSid = options.accountSid;
    this.authToken = options.authToken;
    this.username = options.username;
    this.password = options.password;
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

  /** Substitute and encode `{Name}` path parameters. */
  static path(template: string, params: Record<string, string>): string {
    return template.replace(/\{(\w+)\}/g, (_match: string, key: string) => {
      const value = params[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /v2/Flows` — Retrieve a list of all Flows. */
  listFlows(params: PageParams = {}, options: RequestOptions = {}): Promise<FlowList> {
    return this.request<FlowList>("GET", "/v2/Flows", {
      query: { PageSize: params.PageSize, Page: params.Page, PageToken: params.PageToken },
      signal: options.signal,
    });
  }

  /** `POST /v2/Flows` — Create a Flow. */
  createFlow(params: CreateFlowParams, options: RequestOptions = {}): Promise<Flow> {
    return this.request<Flow>("POST", "/v2/Flows", { form: params, signal: options.signal });
  }

  /** `POST /v2/Flows/Validate` — Validate a flow JSON definition. */
  updateFlowValidate(params: FlowValidateParams, options: RequestOptions = {}): Promise<FlowValidate> {
    return this.request<FlowValidate>("POST", "/v2/Flows/Validate", {
      form: params,
      signal: options.signal,
    });
  }

  /** `GET /v2/Flows/{FlowSid}/Executions` — Retrieve a list of all Executions for the Flow. */
  listExecutions(
    flowSid: string,
    params: ListExecutionParams = {},
    options: RequestOptions = {}
  ): Promise<ExecutionList> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions", { FlowSid: flowSid });
    return this.request<ExecutionList>("GET", path, {
      query: {
        DateCreatedFrom: params.DateCreatedFrom,
        DateCreatedTo: params.DateCreatedTo,
        PageSize: params.PageSize,
        Page: params.Page,
        PageToken: params.PageToken,
      },
      signal: options.signal,
    });
  }

  /** `POST /v2/Flows/{FlowSid}/Executions` — Trigger a new Execution for the Flow. */
  createExecution(
    flowSid: string,
    params: CreateExecutionParams,
    options: RequestOptions = {}
  ): Promise<Execution> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions", { FlowSid: flowSid });
    return this.request<Execution>("POST", path, { form: params, signal: options.signal });
  }

  /** `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Context` — Fetch an Execution context. */
  fetchExecutionContext(
    flowSid: string,
    executionSid: string,
    options: RequestOptions = {}
  ): Promise<ExecutionContext> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Context", {
      FlowSid: flowSid,
      ExecutionSid: executionSid,
    });
    return this.request<ExecutionContext>("GET", path, { signal: options.signal });
  }

  /** `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps` — List the Steps of an Execution. */
  listExecutionSteps(
    flowSid: string,
    executionSid: string,
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ExecutionStepList> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps", {
      FlowSid: flowSid,
      ExecutionSid: executionSid,
    });
    return this.request<ExecutionStepList>("GET", path, {
      query: { PageSize: params.PageSize, Page: params.Page, PageToken: params.PageToken },
      signal: options.signal,
    });
  }

  /** `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}` — Fetch a Step. */
  fetchExecutionStep(
    flowSid: string,
    executionSid: string,
    sid: string,
    options: RequestOptions = {}
  ): Promise<ExecutionStep> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{Sid}", {
      FlowSid: flowSid,
      ExecutionSid: executionSid,
      Sid: sid,
    });
    return this.request<ExecutionStep>("GET", path, { signal: options.signal });
  }

  /** `GET /v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context` — Fetch a Step context. */
  fetchExecutionStepContext(
    flowSid: string,
    executionSid: string,
    stepSid: string,
    options: RequestOptions = {}
  ): Promise<ExecutionStepContext> {
    const path = OrchidClient.path(
      "/v2/Flows/{FlowSid}/Executions/{ExecutionSid}/Steps/{StepSid}/Context",
      { FlowSid: flowSid, ExecutionSid: executionSid, StepSid: stepSid }
    );
    return this.request<ExecutionStepContext>("GET", path, { signal: options.signal });
  }

  /** `DELETE /v2/Flows/{FlowSid}/Executions/{Sid}` — Delete an Execution and its Steps. */
  deleteExecution(flowSid: string, sid: string, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions/{Sid}", { FlowSid: flowSid, Sid: sid });
    return this.request<void>("DELETE", path, { signal: options.signal });
  }

  /** `GET /v2/Flows/{FlowSid}/Executions/{Sid}` — Retrieve an Execution. */
  fetchExecution(flowSid: string, sid: string, options: RequestOptions = {}): Promise<Execution> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions/{Sid}", { FlowSid: flowSid, Sid: sid });
    return this.request<Execution>("GET", path, { signal: options.signal });
  }

  /** `POST /v2/Flows/{FlowSid}/Executions/{Sid}` — Update the status of an Execution to `ended`. */
  updateExecution(
    flowSid: string,
    sid: string,
    params: UpdateExecutionParams,
    options: RequestOptions = {}
  ): Promise<Execution> {
    const path = OrchidClient.path("/v2/Flows/{FlowSid}/Executions/{Sid}", { FlowSid: flowSid, Sid: sid });
    return this.request<Execution>("POST", path, { form: params, signal: options.signal });
  }

  /** `DELETE /v2/Flows/{Sid}` — Delete a specific Flow. */
  deleteFlow(sid: string, options: RequestOptions = {}): Promise<void> {
    const path = OrchidClient.path("/v2/Flows/{Sid}", { Sid: sid });
    return this.request<void>("DELETE", path, { signal: options.signal });
  }

  /** `GET /v2/Flows/{Sid}` — Retrieve a specific Flow. */
  fetchFlow(sid: string, options: RequestOptions = {}): Promise<Flow> {
    const path = OrchidClient.path("/v2/Flows/{Sid}", { Sid: sid });
    return this.request<Flow>("GET", path, { signal: options.signal });
  }

  /** `POST /v2/Flows/{Sid}` — Update a Flow. */
  updateFlow(sid: string, params: UpdateFlowParams, options: RequestOptions = {}): Promise<Flow> {
    const path = OrchidClient.path("/v2/Flows/{Sid}", { Sid: sid });
    return this.request<Flow>("POST", path, { form: params, signal: options.signal });
  }

  /** `GET /v2/Flows/{Sid}/Revisions` — Retrieve a list of all Flow revisions. */
  listFlowRevisions(sid: string, params: PageParams = {}, options: RequestOptions = {}): Promise<FlowRevisionList> {
    const path = OrchidClient.path("/v2/Flows/{Sid}/Revisions", { Sid: sid });
    return this.request<FlowRevisionList>("GET", path, {
      query: { PageSize: params.PageSize, Page: params.Page, PageToken: params.PageToken },
      signal: options.signal,
    });
  }

  /** `GET /v2/Flows/{Sid}/Revisions/{Revision}` — Retrieve a specific Flow revision. */
  fetchFlowRevision(sid: string, revision: string, options: RequestOptions = {}): Promise<FlowRevision> {
    const path = OrchidClient.path("/v2/Flows/{Sid}/Revisions/{Revision}", { Sid: sid, Revision: revision });
    return this.request<FlowRevision>("GET", path, { signal: options.signal });
  }

  /** `GET /v2/Flows/{Sid}/TestUsers` — Fetch flow test users. */
  fetchTestUser(sid: string, options: RequestOptions = {}): Promise<TestUser> {
    const path = OrchidClient.path("/v2/Flows/{Sid}/TestUsers", { Sid: sid });
    return this.request<TestUser>("GET", path, { signal: options.signal });
  }

  /** `POST /v2/Flows/{Sid}/TestUsers` — Update flow test users. */
  updateTestUser(sid: string, params: UpdateTestUserParams, options: RequestOptions = {}): Promise<TestUser> {
    const path = OrchidClient.path("/v2/Flows/{Sid}/TestUsers", { Sid: sid });
    return this.request<TestUser>("POST", path, { form: params, signal: options.signal });
  }

  private authorization(): string | undefined {
    if (this.username !== undefined && this.password !== undefined) {
      return `Basic ${base64(`${this.username}:${this.password}`)}`;
    }
    if (this.accountSid !== undefined && this.authToken !== undefined) {
      return `Basic ${base64(`${this.accountSid}:${this.authToken}`)}`;
    }
    return undefined;
  }

  private async request<T>(method: string, path: string, options: RequestInit_ = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const form = options.form === undefined ? undefined : encodeForm(options.form).toString();
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal?.aborted) {
        controller.abort();
      }
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const authorization = this.authorization();
        if (authorization !== undefined) {
          headers.set("Authorization", authorization);
        }
        if (form !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, { method, headers, body: form, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${url.pathname}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    throw lastError instanceof Error ? lastError : new Error(`Request failed: ${method} ${path}`);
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
