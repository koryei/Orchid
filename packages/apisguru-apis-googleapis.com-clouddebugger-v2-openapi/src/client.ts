/**
 * Zero-dependency TypeScript SDK for the Google Cloud Debugger API v2
 * (`apisguru-apis-googleapis.com-clouddebugger-v2-openapi`).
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
  {
    method: "POST",
    path: "/v2/controller/debuggees/register",
    operationId: "clouddebugger.controller.debuggees.register",
  },
  {
    method: "GET",
    path: "/v2/controller/debuggees/{debuggeeId}/breakpoints",
    operationId: "clouddebugger.controller.debuggees.breakpoints.list",
  },
  {
    method: "PUT",
    path: "/v2/controller/debuggees/{debuggeeId}/breakpoints/{id}",
    operationId: "clouddebugger.controller.debuggees.breakpoints.update",
  },
  {
    method: "GET",
    path: "/v2/debugger/debuggees",
    operationId: "clouddebugger.debugger.debuggees.list",
  },
  {
    method: "GET",
    path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints",
    operationId: "clouddebugger.debugger.debuggees.breakpoints.list",
  },
  {
    method: "POST",
    path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints/set",
    operationId: "clouddebugger.debugger.debuggees.breakpoints.set",
  },
  {
    method: "DELETE",
    path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}",
    operationId: "clouddebugger.debugger.debuggees.breakpoints.delete",
  },
  {
    method: "GET",
    path: "/v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}",
    operationId: "clouddebugger.debugger.debuggees.breakpoints.get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Source location of a breakpoint or stack frame. */
export interface SourceLocation {
  readonly column?: number;
  readonly line?: number;
  readonly path?: string;
}

/** Format template with positional parameters. */
export interface FormatMessage {
  readonly format?: string;
  readonly parameters?: readonly string[];
}

/** Contextual status message for a breakpoint or variable. */
export interface StatusMessage {
  readonly description?: FormatMessage;
  readonly isError?: boolean;
  readonly refersTo?: string;
}

/** A captured variable or argument, possibly compound. */
export interface Variable {
  readonly members?: readonly Variable[];
  readonly name?: string;
  readonly status?: StatusMessage;
  readonly type?: string;
  readonly value?: string;
  readonly varTableIndex?: number;
}

/** One stack frame context. */
export interface StackFrame {
  readonly arguments?: readonly Variable[];
  readonly function?: string;
  readonly locals?: readonly Variable[];
  readonly location?: SourceLocation;
}

/** Alias context for a repo revision. */
export interface AliasContext {
  readonly kind?: string;
  readonly name?: string;
}

/** A project/repo identifier pair. */
export interface ProjectRepoId {
  readonly projectId?: string;
  readonly repoName?: string;
}

/** Unique identifier for a cloud repo. */
export interface RepoId {
  readonly projectRepoId?: ProjectRepoId;
  readonly uid?: string;
}

/** Source context pointing at a cloud repo revision. */
export interface CloudRepoSourceContext {
  readonly aliasContext?: AliasContext;
  readonly aliasName?: string;
  readonly repoId?: RepoId;
  readonly revisionId?: string;
}

/** Unique identifier for a cloud workspace. */
export interface CloudWorkspaceId {
  readonly name?: string;
  readonly repoId?: RepoId;
}

/** Source context pointing at a cloud workspace snapshot. */
export interface CloudWorkspaceSourceContext {
  readonly snapshotId?: string;
  readonly workspaceId?: CloudWorkspaceId;
}

/** Source context referring to a Gerrit project. */
export interface GerritSourceContext {
  readonly aliasContext?: AliasContext;
  readonly aliasName?: string;
  readonly gerritProject?: string;
  readonly hostUri?: string;
  readonly revisionId?: string;
}

/** Source context referring to a third party Git repo. */
export interface GitSourceContext {
  readonly revisionId?: string;
  readonly url?: string;
}

/** Reference to a tree of files. */
export interface SourceContext {
  readonly cloudRepo?: CloudRepoSourceContext;
  readonly cloudWorkspace?: CloudWorkspaceSourceContext;
  readonly gerrit?: GerritSourceContext;
  readonly git?: GitSourceContext;
}

/** A source context with additional descriptive labels. */
export interface ExtendedSourceContext {
  readonly context?: SourceContext;
  readonly labels?: Record<string, string>;
}

/** Represents the debugged application. */
export interface Debuggee {
  readonly agentVersion?: string;
  readonly canaryMode?: string;
  readonly description?: string;
  readonly extSourceContexts?: readonly ExtendedSourceContext[];
  readonly id?: string;
  readonly isDisabled?: boolean;
  readonly isInactive?: boolean;
  readonly labels?: Record<string, string>;
  readonly project?: string;
  readonly sourceContexts?: readonly SourceContext[];
  readonly status?: StatusMessage;
  readonly uniquifier?: string;
}

/** Breakpoint specification, status and results. */
export interface Breakpoint {
  readonly action?: string;
  readonly canaryExpireTime?: string;
  readonly condition?: string;
  readonly createTime?: string;
  readonly evaluatedExpressions?: readonly Variable[];
  readonly expressions?: readonly string[];
  readonly finalTime?: string;
  readonly id?: string;
  readonly isFinalState?: boolean;
  readonly labels?: Record<string, string>;
  readonly location?: SourceLocation;
  readonly logLevel?: string;
  readonly logMessageFormat?: string;
  readonly stackFrames?: readonly StackFrame[];
  readonly state?: string;
  readonly status?: StatusMessage;
  readonly userEmail?: string;
  readonly variableTable?: readonly Variable[];
}

/** Request to register a debuggee. */
export interface RegisterDebuggeeRequest {
  readonly debuggee?: Debuggee;
}

/** Response for registering a debuggee. */
export interface RegisterDebuggeeResponse {
  readonly agentId?: string;
  readonly debuggee?: Debuggee;
}

/** Response for listing active breakpoints. */
export interface ListActiveBreakpointsResponse {
  readonly breakpoints?: readonly Breakpoint[];
  readonly nextWaitToken?: string;
  readonly waitExpired?: boolean;
}

/** Request to update an active breakpoint. */
export interface UpdateActiveBreakpointRequest {
  readonly breakpoint?: Breakpoint;
}

/** Response for updating an active breakpoint. */
export interface UpdateActiveBreakpointResponse {
  readonly [key: string]: never;
}

/** Response for listing debuggees. */
export interface ListDebuggeesResponse {
  readonly debuggees?: readonly Debuggee[];
}

/** Response for listing breakpoints. */
export interface ListBreakpointsResponse {
  readonly breakpoints?: readonly Breakpoint[];
  readonly nextWaitToken?: string;
}

/** Response for setting a breakpoint. */
export interface SetBreakpointResponse {
  readonly breakpoint?: Breakpoint;
}

/** Response for getting breakpoint information. */
export interface GetBreakpointResponse {
  readonly breakpoint?: Breakpoint;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Google-standard system query parameters accepted by every operation. */
export interface GoogleQueryParams {
  readonly xgafv?: string;
  readonly accessToken?: string;
  readonly alt?: string;
  readonly callback?: string;
  readonly fields?: string;
  readonly key?: string;
  readonly oauthToken?: string;
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly uploadProtocol?: string;
  readonly uploadType?: string;
}

/** Query parameters for `controller.debuggees.breakpoints.list`. */
export interface ControllerListBreakpointsParams extends GoogleQueryParams {
  readonly agentId?: string;
  readonly successOnTimeout?: boolean;
  readonly waitToken?: string;
}

/** Query parameters for `debugger.debuggees.list`. */
export interface ListDebuggeesParams extends GoogleQueryParams {
  readonly clientVersion?: string;
  readonly includeInactive?: boolean;
  readonly project?: string;
}

/** Query parameters for `debugger.debuggees.breakpoints.list`. */
export interface DebuggerListBreakpointsParams extends GoogleQueryParams {
  readonly actionValue?: string;
  readonly clientVersion?: string;
  readonly includeAllUsers?: boolean;
  readonly includeInactive?: boolean;
  readonly stripResults?: boolean;
  readonly waitToken?: string;
}

/** Query parameters for `debugger.debuggees.breakpoints.set`. */
export interface SetBreakpointParams extends GoogleQueryParams {
  readonly canaryOption?: string;
  readonly clientVersion?: string;
}

/** Query parameters for breakpoint get/delete operations. */
export interface BreakpointIdParams extends GoogleQueryParams {
  readonly clientVersion?: string;
}

/** Constructor options for {@link CloudDebuggerClient}. */
export interface ClientOptions {
  /** API root, defaults to the OpenAPI server URL. */
  baseUrl?: string;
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
  /** Optional bearer-token provider (OAuth 2.0 access token). */
  getAccessToken?: () => string | undefined | Promise<string | undefined>;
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

const DEFAULT_BASE_URL = "https://clouddebugger.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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

function toQueryRecord(params: GoogleQueryParams): Record<string, QueryValue> {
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
  params: GoogleQueryParams,
  extra: Record<string, QueryValue>
): Record<string, QueryValue> {
  return { ...toQueryRecord(params), ...extra };
}

/**
 * Typed client for the Google Cloud Debugger API v2.
 *
 * @example
 * const client = new CloudDebuggerClient();
 * const debuggees = await client.debuggerDebuggeesList({ project: "123" });
 */
export class CloudDebuggerClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly getAccessToken?: () => string | undefined | Promise<string | undefined>;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.getAccessToken = options.getAccessToken;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /v2/controller/debuggees/register` — register a debuggee with the controller. */
  async controllerDebuggeesRegister(
    body: RegisterDebuggeeRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<RegisterDebuggeeResponse> {
    return this.request<RegisterDebuggeeResponse>(
      "POST",
      "/v2/controller/debuggees/register",
      {},
      toQueryRecord(params),
      body,
      options
    );
  }

  /** `GET /v2/controller/debuggees/{debuggeeId}/breakpoints` — list active breakpoints for the agent. */
  async controllerBreakpointsList(
    debuggeeId: string,
    params: ControllerListBreakpointsParams = {},
    options: RequestOptions = {}
  ): Promise<ListActiveBreakpointsResponse> {
    return this.request<ListActiveBreakpointsResponse>(
      "GET",
      "/v2/controller/debuggees/{debuggeeId}/breakpoints",
      { debuggeeId },
      mergeQuery(params, {
        agentId: params.agentId,
        successOnTimeout: params.successOnTimeout,
        waitToken: params.waitToken,
      }),
      undefined,
      options
    );
  }

  /** `PUT /v2/controller/debuggees/{debuggeeId}/breakpoints/{id}` — update an active breakpoint. */
  async controllerBreakpointsUpdate(
    debuggeeId: string,
    id: string,
    body: UpdateActiveBreakpointRequest,
    params: GoogleQueryParams = {},
    options: RequestOptions = {}
  ): Promise<UpdateActiveBreakpointResponse> {
    return this.request<UpdateActiveBreakpointResponse>(
      "PUT",
      "/v2/controller/debuggees/{debuggeeId}/breakpoints/{id}",
      { debuggeeId, id },
      toQueryRecord(params),
      body,
      options
    );
  }

  /** `GET /v2/debugger/debuggees` — list debuggees the user can access. */
  async debuggerDebuggeesList(
    params: ListDebuggeesParams = {},
    options: RequestOptions = {}
  ): Promise<ListDebuggeesResponse> {
    return this.request<ListDebuggeesResponse>(
      "GET",
      "/v2/debugger/debuggees",
      {},
      mergeQuery(params, {
        clientVersion: params.clientVersion,
        includeInactive: params.includeInactive,
        project: params.project,
      }),
      undefined,
      options
    );
  }

  /** `GET /v2/debugger/debuggees/{debuggeeId}/breakpoints` — list breakpoints for a debuggee. */
  async debuggerBreakpointsList(
    debuggeeId: string,
    params: DebuggerListBreakpointsParams = {},
    options: RequestOptions = {}
  ): Promise<ListBreakpointsResponse> {
    return this.request<ListBreakpointsResponse>(
      "GET",
      "/v2/debugger/debuggees/{debuggeeId}/breakpoints",
      { debuggeeId },
      mergeQuery(params, {
        "action.value": params.actionValue,
        clientVersion: params.clientVersion,
        includeAllUsers: params.includeAllUsers,
        includeInactive: params.includeInactive,
        stripResults: params.stripResults,
        waitToken: params.waitToken,
      }),
      undefined,
      options
    );
  }

  /** `POST /v2/debugger/debuggees/{debuggeeId}/breakpoints/set` — set a breakpoint. */
  async debuggerBreakpointsSet(
    debuggeeId: string,
    body: Breakpoint,
    params: SetBreakpointParams = {},
    options: RequestOptions = {}
  ): Promise<SetBreakpointResponse> {
    return this.request<SetBreakpointResponse>(
      "POST",
      "/v2/debugger/debuggees/{debuggeeId}/breakpoints/set",
      { debuggeeId },
      mergeQuery(params, {
        canaryOption: params.canaryOption,
        clientVersion: params.clientVersion,
      }),
      body,
      options
    );
  }

  /** `DELETE /v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}` — delete a breakpoint. */
  async debuggerBreakpointsDelete(
    debuggeeId: string,
    breakpointId: string,
    params: BreakpointIdParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>(
      "DELETE",
      "/v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}",
      { debuggeeId, breakpointId },
      mergeQuery(params, { clientVersion: params.clientVersion }),
      undefined,
      options
    );
  }

  /** `GET /v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}` — get breakpoint information. */
  async debuggerBreakpointsGet(
    debuggeeId: string,
    breakpointId: string,
    params: BreakpointIdParams = {},
    options: RequestOptions = {}
  ): Promise<GetBreakpointResponse> {
    return this.request<GetBreakpointResponse>(
      "GET",
      "/v2/debugger/debuggees/{debuggeeId}/breakpoints/{breakpointId}",
      { debuggeeId, breakpointId },
      mergeQuery(params, { clientVersion: params.clientVersion }),
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const bodyText = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.getAccessToken) {
          const token = await this.getAccessToken();
          if (token) {
            headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
          }
        }
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new CloudDebuggerClient(options)`. */
export function createClient(options: ClientOptions = {}): CloudDebuggerClient {
  return new CloudDebuggerClient(options);
}
