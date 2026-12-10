/**
 * Zero-dependency TypeScript SDK for the Policy Troubleshooter API
 * (`apisguru-apis-googleapis.com-policytroubleshooter-v1-openapi`).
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
  { method: "POST", path: "/v1/iam:troubleshoot", operationId: "policytroubleshooter.iam.troubleshoot" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access determination for a principal, permission and resource. */
export type AccessState =
  | "ACCESS_STATE_UNSPECIFIED"
  | "GRANTED"
  | "NOT_GRANTED"
  | "UNKNOWN_CONDITIONAL"
  | "UNKNOWN_INFO_DENIED";

/** Heuristic relevance of a policy, binding or permission to a determination. */
export type HeuristicRelevance = "HEURISTIC_RELEVANCE_UNSPECIFIED" | "NORMAL" | "HIGH";

/** Whether a binding's role contains the requested permission. */
export type RolePermission =
  | "ROLE_PERMISSION_UNSPECIFIED"
  | "ROLE_PERMISSION_INCLUDED"
  | "ROLE_PERMISSION_NOT_INCLUDED"
  | "ROLE_PERMISSION_UNKNOWN_INFO_DENIED";

/** Whether a binding includes the requested principal. */
export type Membership =
  | "MEMBERSHIP_UNSPECIFIED"
  | "MEMBERSHIP_INCLUDED"
  | "MEMBERSHIP_NOT_INCLUDED"
  | "MEMBERSHIP_UNKNOWN_INFO_DENIED"
  | "MEMBERSHIP_UNKNOWN_UNSUPPORTED";

/** Data format for the response. */
export type AltFormat = "json" | "media" | "proto";

/** V1 error format. */
export type XgafvFormat = "1" | "2";

/** Represents a textual expression in Common Expression Language syntax. */
export interface Expr {
  readonly description?: string;
  readonly expression?: string;
  readonly location?: string;
  readonly title?: string;
}

/** Information about the principal, resource and permission to check. */
export interface AccessTuple {
  readonly fullResourceName?: string;
  readonly permission?: string;
  readonly principal?: string;
}

/** Details about whether a binding includes the principal. */
export interface AnnotatedMembership {
  readonly membership?: Membership;
  readonly relevance?: HeuristicRelevance;
}

/** Details about how a binding in a policy affects a principal's ability to use a permission. */
export interface BindingExplanation {
  readonly access?: AccessState;
  readonly condition?: Expr;
  readonly memberships?: Record<string, AnnotatedMembership>;
  readonly relevance?: HeuristicRelevance;
  readonly role?: string;
  readonly rolePermission?: RolePermission;
  readonly rolePermissionRelevance?: HeuristicRelevance;
}

/** Configuration for logging of one permission type. */
export interface AuditLogConfig {
  readonly exemptedMembers?: readonly string[];
  readonly logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Audit logging configuration for a service. */
export interface AuditConfig {
  readonly auditLogConfigs?: readonly AuditLogConfig[];
  readonly service?: string;
}

/** Associates members (principals) with a role. */
export interface Binding {
  readonly condition?: Expr;
  readonly members?: readonly string[];
  readonly role?: string;
}

/** An Identity and Access Management policy. */
export interface IamPolicy {
  readonly auditConfigs?: readonly AuditConfig[];
  readonly bindings?: readonly Binding[];
  readonly etag?: string;
  readonly version?: number;
}

/** A logical error model with code, message and details. */
export interface RpcStatus {
  readonly code?: number;
  readonly details?: readonly Record<string, unknown>[];
  readonly message?: string;
}

/** Details about how a specific IAM policy contributed to the access check. */
export interface ExplainedPolicy {
  readonly access?: AccessState;
  readonly bindingExplanations?: readonly BindingExplanation[];
  readonly fullResourceName?: string;
  readonly policy?: IamPolicy;
  readonly relevance?: HeuristicRelevance;
}

/** Request for `iam.troubleshoot`. */
export interface TroubleshootIamPolicyRequest {
  readonly accessTuple?: AccessTuple;
}

/** Response for `iam.troubleshoot`. */
export interface TroubleshootIamPolicyResponse {
  readonly access?: AccessState;
  readonly errors?: readonly RpcStatus[];
  readonly explainedPolicies?: readonly ExplainedPolicy[];
}

/** Query parameters shared by every method of the API. */
export interface GlobalParams {
  /** V1 error format. */
  xgafv?: XgafvFormat;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response. */
  alt?: AltFormat;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Arbitrary string used for quota purposes. */
  quotaUser?: string;
  /** Legacy upload protocol for media. */
  uploadType?: string;
  /** Upload protocol for media (e.g. `raw`, `multipart`). */
  uploadProtocol?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `key` query parameter. */
  apiKey?: string;
  /** OAuth access token sent as the `access_token` query parameter. */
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

const DEFAULT_BASE_URL = "https://policytroubleshooter.googleapis.com";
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

/**
 * Typed client for the Policy Troubleshooter API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const result = await client.troubleshootIamPolicy({
 *   accessTuple: { principal: "user:alice@example.com", permission: "storage.objects.get" },
 * });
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
    for (const [name, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(name, String(value));
      }
    }
    return url;
  }

  /**
   * `POST /v1/iam:troubleshoot` — checks whether a principal has a specific
   * permission for a specific resource and explains why.
   */
  async troubleshootIamPolicy(
    body: TroubleshootIamPolicyRequest = {},
    params: GlobalParams = {},
    options: RequestOptions = {}
  ): Promise<TroubleshootIamPolicyResponse> {
    return this.request<TroubleshootIamPolicyResponse>(
      "POST",
      "/v1/iam:troubleshoot",
      {
        "$.xgafv": params.xgafv,
        access_token: params.accessToken ?? this.accessToken,
        alt: params.alt,
        callback: params.callback,
        fields: params.fields,
        key: params.key ?? this.apiKey,
        oauth_token: params.oauthToken,
        prettyPrint: params.prettyPrint,
        quotaUser: params.quotaUser,
        upload_protocol: params.uploadProtocol,
        uploadType: params.uploadType,
      },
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
    const url = this.buildUrl(path, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [name, value] of Object.entries(this.headers)) {
          headers.set(name, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        headers.set("Content-Type", "application/json");

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: body === undefined ? undefined : JSON.stringify(body),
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
