/**
 * Zero-dependency TypeScript SDK for the Google Cloud Asset API
 * (`apisguru-apis-googleapis.com-cloudasset-v1p4beta1-openapi`).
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
    method: "GET",
    path: "/v1p4beta1/{parent}:analyzeIamPolicy",
    operationId: "cloudasset.analyzeIamPolicy",
  },
  {
    method: "POST",
    path: "/v1p4beta1/{parent}:exportIamPolicyAnalysis",
    operationId: "cloudasset.exportIamPolicyAnalysis",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Status of one entity (identity, resource or access) under analysis. */
export interface AnalysisState {
  readonly cause?: string;
  readonly code?: string;
}

/** A Google Cloud resource under analysis. */
export interface AnalysisResource {
  readonly analysisState?: AnalysisState;
  readonly fullResourceName?: string;
}

/** An identity under analysis. */
export interface AnalysisIdentity {
  readonly analysisState?: AnalysisState;
  readonly name?: string;
}

/** A directional edge between two nodes of an analysis graph. */
export interface AnalysisEdge {
  readonly sourceNode?: string;
  readonly targetNode?: string;
}

/** An IAM role or permission under analysis. */
export interface AnalysisAccess {
  readonly analysisState?: AnalysisState;
  readonly permission?: string;
  readonly role?: string;
}

/** An access control list derived from an IAM policy binding. */
export interface AnalysisAccessControlList {
  readonly accesses?: readonly AnalysisAccess[];
  readonly resourceEdges?: readonly AnalysisEdge[];
  readonly resources?: readonly AnalysisResource[];
}

/** The identity list derived from the members of an IAM binding. */
export interface AnalysisIdentityList {
  readonly groupEdges?: readonly AnalysisEdge[];
  readonly identities?: readonly AnalysisIdentity[];
}

/** An IAM policy binding under analysis with its derived access lists. */
export interface AnalysisResult {
  readonly accessControlLists?: readonly AnalysisAccessControlList[];
  readonly attachedResourceFullName?: string;
  readonly fullyExplored?: boolean;
  readonly iamBinding?: IamBinding;
  readonly identityList?: AnalysisIdentityList;
}

/** One grouped analysis: the query plus every matching result. */
export interface IamPolicyAnalysis {
  readonly analysisQuery?: IamPolicyAnalysisQuery;
  readonly analysisResults?: readonly AnalysisResult[];
  readonly fullyExplored?: boolean;
}

/** The IAM policy analysis query. */
export interface IamPolicyAnalysisQuery {
  readonly accessSelector?: AccessSelector;
  readonly identitySelector?: IdentitySelector;
  readonly parent?: string;
  readonly resourceSelector?: ResourceSelector;
}

/** Roles and/or permissions to analyze. */
export interface AccessSelector {
  readonly permissions?: readonly string[];
  readonly roles?: readonly string[];
}

/** The identity to analyze. */
export interface IdentitySelector {
  readonly identity?: string;
}

/** The resource to analyze. */
export interface ResourceSelector {
  readonly fullResourceName?: string;
}

/** Associates members (principals) with a role. */
export interface IamBinding {
  readonly condition?: Expr;
  readonly members?: readonly string[];
  readonly role?: string;
}

/** A textual expression in Common Expression Language syntax. */
export interface Expr {
  readonly description?: string;
  readonly expression?: string;
  readonly location?: string;
  readonly title?: string;
}

/** The response message for `analyzeIamPolicy`. */
export interface AnalyzeIamPolicyResponse {
  readonly fullyExplored?: boolean;
  readonly mainAnalysis?: IamPolicyAnalysis;
  readonly nonCriticalErrors?: readonly AnalysisState[];
  readonly serviceAccountImpersonationAnalysis?: readonly IamPolicyAnalysis[];
}

/** Request options shared by both long-running analysis calls. */
export interface AnalysisOptions {
  readonly analyzeServiceAccountImpersonation?: boolean;
  readonly executionTimeout?: string;
  readonly expandGroups?: boolean;
  readonly expandResources?: boolean;
  readonly expandRoles?: boolean;
  readonly outputGroupEdges?: boolean;
  readonly outputResourceEdges?: boolean;
}

/** A Cloud Storage destination for exported analysis results. */
export interface GcsDestination {
  readonly uri?: string;
}

/** Output configuration of an export request. */
export interface IamPolicyAnalysisOutputConfig {
  readonly gcsDestination?: GcsDestination;
}

/** The request body of `exportIamPolicyAnalysis`. */
export interface ExportIamPolicyAnalysisRequest {
  readonly analysisQuery?: IamPolicyAnalysisQuery;
  readonly options?: AnalysisOptions;
  readonly outputConfig?: IamPolicyAnalysisOutputConfig;
}

/** A long-running operation returned by the export call. */
export interface Operation {
  readonly done?: boolean;
  readonly error?: Status;
  readonly metadata?: Record<string, unknown>;
  readonly name?: string;
  readonly response?: Record<string, unknown>;
}

/** A logical error model returned inside an operation. */
export interface Status {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** Options accepted by `analyzeIamPolicy`. */
export interface AnalyzeIamPolicyParams {
  /** Required. The relative name of the root asset. */
  parent: string;
  /** Optional. The permissions to appear in result. */
  permissions?: readonly string[];
  /** Optional. The roles to appear in result. */
  roles?: readonly string[];
  /** Required. The identity to analyze, e.g. `user:mike@example.com`. */
  identity?: string;
  /** Required. Full resource name of the resource to analyze. */
  fullResourceName?: string;
  options?: AnalysisOptions;
  /** OAuth access token query parameter (`access_token`). */
  accessToken?: string;
  /** API key query parameter (`key`). */
  key?: string;
  /** Data format for the response (`alt`). */
  alt?: "json" | "media" | "proto";
  /** Selector for a subset of response fields (`fields`). */
  fields?: string;
  /** Pretty-print the response (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Quota bucket for the call (`quotaUser`). */
  quotaUser?: string;
  /** JSONP callback name (`callback`). */
  callback?: string;
}

/** Options accepted by `exportIamPolicyAnalysis`. */
export interface ExportIamPolicyAnalysisParams {
  /** Required. The relative name of the root asset. */
  parent: string;
  /** The export request body. */
  body?: ExportIamPolicyAnalysisRequest;
  /** OAuth access token query parameter (`access_token`). */
  accessToken?: string;
  /** API key query parameter (`key`). */
  key?: string;
  /** Data format for the response (`alt`). */
  alt?: "json" | "media" | "proto";
  /** Selector for a subset of response fields (`fields`). */
  fields?: string;
  /** Pretty-print the response (`prettyPrint`). */
  prettyPrint?: boolean;
  /** Quota bucket for the call (`quotaUser`). */
  quotaUser?: string;
  /** JSONP callback name (`callback`). */
  callback?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as an `Authorization` header. */
  accessToken?: string;
  /** API key appended as the `key` query parameter. */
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

const DEFAULT_BASE_URL = "https://cloudasset.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Encode a Google resource name, keeping `/` separators literal while
 * encoding every other reserved character and rejecting traversal segments.
 */
function encodeResourceName(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment === ".." || segment === ".") {
        throw new Error(`Invalid path traversal segment in ${label}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

function appendList(
  query: Record<string, QueryValue>,
  prefix: string,
  values: readonly string[] | undefined
): void {
  if (!values || values.length === 0) {
    return;
  }
  for (const value of values) {
    const existing = query[prefix];
    query[prefix] = existing === undefined ? value : `${String(existing)},${value}`;
  }
}

function commonQuery(params: AnalyzeIamPolicyParams | ExportIamPolicyAnalysisParams): Record<string, QueryValue> {
  return {
    "access_token": params.accessToken,
    "alt": params.alt,
    "callback": params.callback,
    "fields": params.fields,
    "key": params.key,
    "prettyPrint": params.prettyPrint,
    "quotaUser": params.quotaUser,
  };
}

function analysisQuery(params: AnalyzeIamPolicyParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  appendList(query, "analysisQuery.accessSelector.permissions", params.permissions);
  appendList(query, "analysisQuery.accessSelector.roles", params.roles);
  query["analysisQuery.identitySelector.identity"] = params.identity;
  query["analysisQuery.resourceSelector.fullResourceName"] = params.fullResourceName;
  const options = params.options ?? {};
  query["options.analyzeServiceAccountImpersonation"] = options.analyzeServiceAccountImpersonation;
  query["options.executionTimeout"] = options.executionTimeout;
  query["options.expandGroups"] = options.expandGroups;
  query["options.expandResources"] = options.expandResources;
  query["options.expandRoles"] = options.expandRoles;
  query["options.outputGroupEdges"] = options.outputGroupEdges;
  query["options.outputResourceEdges"] = options.outputResourceEdges;
  return query;
}

/**
 * Typed client for the Google Cloud Asset API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const result = await client.analyzeIamPolicy({ parent: "projects/demo" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged: Record<string, QueryValue> = { ...query };
    if (this.apiKey !== undefined && merged["key"] === undefined) {
      merged["key"] = this.apiKey;
    }
    for (const [name, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /**
   * `GET /v1p4beta1/{parent}:analyzeIamPolicy` — analyzes IAM policies to
   * answer which identities have what accesses on which resources.
   */
  async analyzeIamPolicy(
    params: AnalyzeIamPolicyParams,
    options: RequestOptions = {}
  ): Promise<AnalyzeIamPolicyResponse> {
    const path = `/v1p4beta1/${encodeResourceName(params.parent, "parent")}:analyzeIamPolicy`;
    return this.request<AnalyzeIamPolicyResponse>(
      "GET",
      path,
      { ...analysisQuery(params), ...commonQuery(params) },
      undefined,
      options
    );
  }

  /**
   * `POST /v1p4beta1/{parent}:exportIamPolicyAnalysis` — exports the answers of
   * which identities have what accesses on which resources to Cloud Storage.
   */
  async exportIamPolicyAnalysis(
    params: ExportIamPolicyAnalysisParams,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const path = `/v1p4beta1/${encodeResourceName(params.parent, "parent")}:exportIamPolicyAnalysis`;
    return this.request<Operation>(
      "POST",
      path,
      commonQuery(params),
      params.body ?? {},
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
