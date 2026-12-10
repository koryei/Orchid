/**
 * Zero-dependency TypeScript SDK for the Google Organization Policy API v2
 * (`apisguru-apis-googleapis.com-orgpolicy-v2-openapi`).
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
  { method: "DELETE", path: "/v2/{name}", operationId: "orgpolicy.projects.policies.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "orgpolicy.projects.policies.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "orgpolicy.projects.policies.patch" },
  {
    method: "GET",
    path: "/v2/{name}:getEffectivePolicy",
    operationId: "orgpolicy.projects.policies.getEffectivePolicy",
  },
  { method: "GET", path: "/v2/{parent}/constraints", operationId: "orgpolicy.projects.constraints.list" },
  {
    method: "GET",
    path: "/v2/{parent}/customConstraints",
    operationId: "orgpolicy.organizations.customConstraints.list",
  },
  {
    method: "POST",
    path: "/v2/{parent}/customConstraints",
    operationId: "orgpolicy.organizations.customConstraints.create",
  },
  { method: "GET", path: "/v2/{parent}/policies", operationId: "orgpolicy.projects.policies.list" },
  { method: "POST", path: "/v2/{parent}/policies", operationId: "orgpolicy.projects.policies.create" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Envelope for a successful response with no meaningful payload. */
export type Empty = Record<string, unknown>;

/** CEL expression used by policy rule conditions. */
export interface GoogleTypeExpr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Allowed/denied values of a list-constraint policy rule. */
export interface PolicyRuleStringValues {
  allowedValues?: readonly string[];
  deniedValues?: readonly string[];
}

/** A rule used to express a policy. */
export interface PolicyRule {
  allowAll?: boolean;
  condition?: GoogleTypeExpr;
  denyAll?: boolean;
  enforce?: boolean;
  values?: PolicyRuleStringValues;
}

/** Dry-run or live specification of a policy. */
export interface PolicySpec {
  etag?: string;
  inheritFromParent?: boolean;
  reset?: boolean;
  rules?: readonly PolicyRule[];
  updateTime?: string;
}

/** Deprecated alternate (launch) policy specification. */
export interface AlternatePolicySpec {
  launch?: string;
  spec?: PolicySpec;
}

/** An organization policy attached to a Google Cloud resource. */
export interface Policy {
  alternate?: AlternatePolicySpec;
  dryRunSpec?: PolicySpec;
  etag?: string;
  name?: string;
  spec?: PolicySpec;
}

/** Boolean-flavoured constraint marker. */
export type ConstraintBooleanConstraint = Record<string, unknown>;

/** List-flavoured constraint capabilities. */
export interface ConstraintListConstraint {
  supportsIn?: boolean;
  supportsUnder?: boolean;
}

/** A constraint that can be enforced through a policy. */
export interface Constraint {
  booleanConstraint?: ConstraintBooleanConstraint;
  constraintDefault?: string;
  description?: string;
  displayName?: string;
  listConstraint?: ConstraintListConstraint;
  name?: string;
  supportsDryRun?: boolean;
}

/** A customer-defined constraint scoped to an organization. */
export interface CustomConstraint {
  actionType?: string;
  condition?: string;
  description?: string;
  displayName?: string;
  methodTypes?: readonly string[];
  name?: string;
  resourceTypes?: readonly string[];
  updateTime?: string;
}

/** Response of `GET /v2/{parent}/constraints`. */
export interface ListConstraintsResponse {
  constraints?: readonly Constraint[];
  nextPageToken?: string;
}

/** Response of `GET /v2/{parent}/customConstraints`. */
export interface ListCustomConstraintsResponse {
  customConstraints?: readonly CustomConstraint[];
  nextPageToken?: string;
}

/** Response of `GET /v2/{parent}/policies`. */
export interface ListPoliciesResponse {
  nextPageToken?: string;
  policies?: readonly Policy[];
}

/** Google-wide system query parameters shared by every operation. */
export interface GoogleRequestParams {
  /** `$.xgafv` — V1 error format. */
  dollarXgafv?: "1" | "2";
  accessToken?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauthToken?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadProtocol?: string;
  uploadType?: string;
}

/** Parameters of `DELETE /v2/{name}`. */
export interface DeletePolicyParams {
  name: string;
  etag?: string;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `GET /v2/{name}`. */
export interface GetPolicyParams {
  name: string;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `PATCH /v2/{name}`. */
export interface PatchPolicyParams {
  name: string;
  updateMask?: string;
  body?: Policy;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `GET /v2/{name}:getEffectivePolicy`. */
export interface GetEffectivePolicyParams {
  name: string;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `GET /v2/{parent}/constraints`. */
export interface ListConstraintsParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `GET /v2/{parent}/customConstraints`. */
export interface ListCustomConstraintsParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `POST /v2/{parent}/customConstraints`. */
export interface CreateCustomConstraintParams {
  parent: string;
  body: CustomConstraint;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `GET /v2/{parent}/policies`. */
export interface ListPoliciesParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Parameters of `POST /v2/{parent}/policies`. */
export interface CreatePolicyParams {
  parent: string;
  body: Policy;
  request?: GoogleRequestParams;
  signal?: AbortSignal;
}

/** Constructor options for {@link OrgPolicyClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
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

interface RequestCall {
  pathParams?: Readonly<Record<string, string | undefined>>;
  query?: Record<string, QueryValue>;
  request?: GoogleRequestParams;
  body?: unknown;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://orgpolicy.googleapis.com/";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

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

/** Percent-encode a resource name while preserving its `/` hierarchy. */
function encodeResourcePath(value: string): string {
  if (value.length === 0) {
    throw new Error("Missing path parameter");
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path traversal blocked");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeResourcePath(value);
  });
}

function googleQuery(params: GoogleRequestParams | undefined): Record<string, QueryValue> {
  if (params === undefined) {
    return {};
  }
  return {
    "$.xgafv": params.dollarXgafv,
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

/**
 * Typed client for the Google Organization Policy API v2.
 *
 * @example
 * const client = new OrgPolicyClient({ headers: { Authorization: `Bearer ${token}` } });
 * const policies = await client.listPolicies({ parent: "projects/123" });
 */
export class OrgPolicyClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v2/{name}` — deletes a policy. */
  async deletePolicy(params: DeletePolicyParams): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v2/{name}", {
      pathParams: { name: params.name },
      query: { etag: params.etag },
      request: params.request,
      signal: params.signal,
    });
  }

  /** `GET /v2/{name}` — gets a policy on a resource. */
  async getPolicy(params: GetPolicyParams): Promise<Policy> {
    return this.request<Policy>("GET", "/v2/{name}", {
      pathParams: { name: params.name },
      request: params.request,
      signal: params.signal,
    });
  }

  /** `PATCH /v2/{name}` — updates a policy. */
  async patchPolicy(params: PatchPolicyParams): Promise<Policy> {
    return this.request<Policy>("PATCH", "/v2/{name}", {
      pathParams: { name: params.name },
      query: { updateMask: params.updateMask },
      body: params.body,
      request: params.request,
      signal: params.signal,
    });
  }

  /** `GET /v2/{name}:getEffectivePolicy` — gets the merged effective policy. */
  async getEffectivePolicy(params: GetEffectivePolicyParams): Promise<Policy> {
    return this.request<Policy>("GET", "/v2/{name}:getEffectivePolicy", {
      pathParams: { name: params.name },
      request: params.request,
      signal: params.signal,
    });
  }

  /** `GET /v2/{parent}/constraints` — lists constraints applicable to a resource. */
  async listConstraints(params: ListConstraintsParams): Promise<ListConstraintsResponse> {
    return this.request<ListConstraintsResponse>("GET", "/v2/{parent}/constraints", {
      pathParams: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      request: params.request,
      signal: params.signal,
    });
  }

  /** `GET /v2/{parent}/customConstraints` — lists custom constraints of an organization. */
  async listCustomConstraints(
    params: ListCustomConstraintsParams
  ): Promise<ListCustomConstraintsResponse> {
    return this.request<ListCustomConstraintsResponse>("GET", "/v2/{parent}/customConstraints", {
      pathParams: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      request: params.request,
      signal: params.signal,
    });
  }

  /** `POST /v2/{parent}/customConstraints` — creates a custom constraint. */
  async createCustomConstraint(params: CreateCustomConstraintParams): Promise<CustomConstraint> {
    return this.request<CustomConstraint>("POST", "/v2/{parent}/customConstraints", {
      pathParams: { parent: params.parent },
      body: params.body,
      request: params.request,
      signal: params.signal,
    });
  }

  /** `GET /v2/{parent}/policies` — lists policies of a resource. */
  async listPolicies(params: ListPoliciesParams): Promise<ListPoliciesResponse> {
    return this.request<ListPoliciesResponse>("GET", "/v2/{parent}/policies", {
      pathParams: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      request: params.request,
      signal: params.signal,
    });
  }

  /** `POST /v2/{parent}/policies` — creates a policy. */
  async createPolicy(params: CreatePolicyParams): Promise<Policy> {
    return this.request<Policy>("POST", "/v2/{parent}/policies", {
      pathParams: { parent: params.parent },
      body: params.body,
      request: params.request,
      signal: params.signal,
    });
  }

  private async request<T>(method: string, template: string, call: RequestCall): Promise<T> {
    const path = fillPath(template, call.pathParams ?? {});
    const url = this.buildUrl(path, { ...googleQuery(call.request), ...call.query });
    const hasBody = call.body !== undefined;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (hasBody) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(hasBody ? { body: JSON.stringify(call.body) } : {}),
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
        call.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OrgPolicyClient(options)`. */
export function createClient(options: ClientOptions = {}): OrgPolicyClient {
  return new OrgPolicyClient(options);
}
