/**
 * Zero-dependency TypeScript SDK for the Google Policy Troubleshooter API
 * (`apisguru-apis-googleapis.com-policytroubleshooter-v1beta-openapi`).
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
  { method: "POST", path: "/v1beta/iam:troubleshoot", operationId: "policytroubleshooter.iam.troubleshoot" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Access state of a permission check. */
export type AccessState =
  | "ACCESS_STATE_UNSPECIFIED"
  | "GRANTED"
  | "NOT_GRANTED"
  | "UNKNOWN_CONDITIONAL"
  | "UNKNOWN_INFO_DENIED";

/** Relevance heuristic used by the troubleshooter explanations. */
export type HeuristicRelevance = "HEURISTIC_RELEVANCE_UNSPECIFIED" | "NORMAL" | "HIGH";

/** A textual expression in Common Expression Language (CEL) syntax. */
export interface GoogleTypeExpr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** Information about the member, resource, and permission to check. */
export interface AccessTuple {
  fullResourceName?: string;
  permission?: string;
  principal?: string;
}

/** Request body for `POST /v1beta/iam:troubleshoot`. */
export interface TroubleshootIamPolicyRequest {
  accessTuple?: AccessTuple;
}

/** Associates `members`, or principals, with a `role`. */
export interface GoogleIamV1Binding {
  condition?: GoogleTypeExpr;
  members?: readonly string[];
  role?: string;
}

/** Provides the configuration for logging a type of permissions. */
export interface GoogleIamV1AuditLogConfig {
  exemptedMembers?: readonly string[];
  logType?: "LOG_TYPE_UNSPECIFIED" | "ADMIN_READ" | "DATA_WRITE" | "DATA_READ";
}

/** Specifies the audit configuration for a service. */
export interface GoogleIamV1AuditConfig {
  auditLogConfigs?: readonly GoogleIamV1AuditLogConfig[];
  service?: string;
}

/** An Identity and Access Management (IAM) policy. */
export interface GoogleIamV1Policy {
  auditConfigs?: readonly GoogleIamV1AuditConfig[];
  bindings?: readonly GoogleIamV1Binding[];
  etag?: string;
  version?: number;
}

/** Details about whether the binding includes the member. */
export interface AnnotatedMembership {
  membership?:
    | "MEMBERSHIP_UNSPECIFIED"
    | "MEMBERSHIP_INCLUDED"
    | "MEMBERSHIP_NOT_INCLUDED"
    | "MEMBERSHIP_UNKNOWN_INFO_DENIED"
    | "MEMBERSHIP_UNKNOWN_UNSUPPORTED";
  relevance?: HeuristicRelevance;
}

/** Details about how a binding in a policy affects a member's ability to use a permission. */
export interface BindingExplanation {
  access?: AccessState;
  condition?: GoogleTypeExpr;
  memberships?: Readonly<Record<string, AnnotatedMembership>>;
  relevance?: HeuristicRelevance;
  role?: string;
  rolePermission?:
    | "ROLE_PERMISSION_UNSPECIFIED"
    | "ROLE_PERMISSION_INCLUDED"
    | "ROLE_PERMISSION_NOT_INCLUDED"
    | "ROLE_PERMISSION_UNKNOWN_INFO_DENIED";
  rolePermissionRelevance?: HeuristicRelevance;
}

/** Details about how a specific IAM Policy contributed to the access check. */
export interface ExplainedPolicy {
  access?: AccessState;
  bindingExplanations?: readonly BindingExplanation[];
  fullResourceName?: string;
  policy?: GoogleIamV1Policy;
  relevance?: HeuristicRelevance;
}

/** Response body for `POST /v1beta/iam:troubleshoot`. */
export interface TroubleshootIamPolicyResponse {
  access?: AccessState;
  explainedPolicies?: readonly ExplainedPolicy[];
}

/** Google standard query parameters shared by every method of the document. */
export interface GoogleQueryParams {
  "access_token"?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
  "$.xgafv"?: "1" | "2";
}

/** Parameters accepted by {@link OrchidClient.troubleshootIamPolicy}. */
export interface TroubleshootParams extends GoogleQueryParams {
  /** Request body sent as JSON. */
  body?: TroubleshootIamPolicyRequest;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as the `access_token` query parameter. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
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

function toQuery(params: GoogleQueryParams): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query[key] = value as QueryValue;
    }
  }
  return query;
}

/**
 * Typed client for the Google Policy Troubleshooter API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const result = await client.troubleshootIamPolicy({
 *   body: { accessTuple: { principal: "alice@example.com", permission: "compute.instances.get", fullResourceName: "//compute.googleapis.com/projects/p/zones/z/instances/i" } },
 * });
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

  /**
   * `POST /v1beta/iam:troubleshoot` — checks whether a member has a specific
   * permission for a specific resource and explains why.
   */
  async troubleshootIamPolicy(
    params: TroubleshootParams = {},
    options: RequestOptions = {}
  ): Promise<TroubleshootIamPolicyResponse> {
    const { body, ...queryParams } = params;
    const query = toQuery(queryParams);
    if (query["access_token"] === undefined && this.accessToken !== undefined) {
      query["access_token"] = this.accessToken;
    }
    if (query["key"] === undefined && this.apiKey !== undefined) {
      query["key"] = this.apiKey;
    }
    return this.request<TroubleshootIamPolicyResponse>(
      "POST",
      "/v1beta/iam:troubleshoot",
      query,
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
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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
