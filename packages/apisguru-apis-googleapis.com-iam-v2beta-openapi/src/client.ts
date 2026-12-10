/**
 * Zero-dependency TypeScript SDK for the Identity and Access Management (IAM)
 * API v2beta (`apisguru-apis-googleapis.com-iam-v2beta-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the IAM v2beta OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v2beta/{name}", operationId: "iam.policies.delete" },
  { method: "GET", path: "/v2beta/{name}", operationId: "iam.policies.operations.get" },
  { method: "PUT", path: "/v2beta/{name}", operationId: "iam.policies.update" },
  { method: "GET", path: "/v2beta/{parent}", operationId: "iam.policies.listPolicies" },
  { method: "POST", path: "/v2beta/{parent}", operationId: "iam.policies.createPolicy" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A textual expression in the Common Expression Language (CEL) syntax. */
export interface GoogleTypeExpr {
  description?: string;
  expression?: string;
  location?: string;
  title?: string;
}

/** A deny rule in an IAM deny policy. */
export interface GoogleIamV2betaDenyRule {
  denialCondition?: GoogleTypeExpr;
  deniedPermissions?: string[];
  deniedPrincipals?: string[];
  exceptionPermissions?: string[];
  exceptionPrincipals?: string[];
}

/** A single rule in a `Policy`. */
export interface GoogleIamV2betaPolicyRule {
  denyRule?: GoogleIamV2betaDenyRule;
  description?: string;
}

/** Data for an IAM policy. */
export interface GoogleIamV2betaPolicy {
  annotations?: Record<string, string>;
  createTime?: string;
  deleteTime?: string;
  displayName?: string;
  etag?: string;
  kind?: string;
  name?: string;
  rules?: GoogleIamV2betaPolicyRule[];
  uid?: string;
  updateTime?: string;
}

/** Response message for `ListPolicies`. */
export interface GoogleIamV2betaListPoliciesResponse {
  nextPageToken?: string;
  policies?: GoogleIamV2betaPolicy[];
}

/** The `Status` type defines a logical error model. */
export interface GoogleRpcStatus {
  code?: number;
  details?: Record<string, unknown>[];
  message?: string;
}

/** A long-running operation returned by the IAM v2beta write operations. */
export interface GoogleLongrunningOperation {
  done?: boolean;
  error?: GoogleRpcStatus;
  metadata?: Record<string, unknown>;
  name?: string;
  response?: Record<string, unknown>;
}

/** Query parameters accepted by `GET /v2beta/{parent}`. */
export interface ListPoliciesParams {
  pageSize?: number;
  pageToken?: string;
}

/** Query parameters accepted by `POST /v2beta/{parent}`. */
export interface CreatePolicyParams {
  policyId?: string;
}

/** Query parameters accepted by `DELETE /v2beta/{name}`. */
export interface DeletePolicyParams {
  etag?: string;
}

/** Extra query parameters shared by every IAM v2beta operation. */
export interface CommonParams {
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  uploadType?: string;
  upload_protocol?: string;
  access_token?: string;
  "$.xgafv"?: "1" | "2";
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent in the `Authorization` header. */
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
  common?: CommonParams;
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

const DEFAULT_BASE_URL = "https://iam.googleapis.com";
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
 * Encode one path segment, keeping already percent-encoded triplets intact so
 * that Google resource names such as `...googleapis.com%2Fprojects%2Fp` are not
 * double encoded.
 */
function encodeSegment(segment: string): string {
  return encodeURIComponent(segment).replace(/%25([0-9A-Fa-f]{2})/g, "%$1");
}

/**
 * Encode a resource name for use inside a path while preserving `/`
 * separators and pre-encoded sequences.
 */
export function encodePathValue(value: string): string {
  if (value.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error("Path parameter contains control characters");
  }
  return value.split("/").map(encodeSegment).join("/");
}

function joinQuery(
  common: CommonParams | undefined,
  extra: Record<string, QueryValue>
): Record<string, QueryValue> {
  return { ...(common ?? {}), ...extra };
}

/**
 * Typed client for the Identity and Access Management (IAM) API v2beta.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const page = await client.listPolicies("policies/cloudresourcemanager.googleapis.com%2Fprojects%2Fp/denypolicies");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const filled = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodePathValue(value);
    });
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const url = new URL(`${base}${filled.startsWith("/") ? filled : `/${filled}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v2beta/{name}` (iam.policies.delete) — deletes a policy permanently. */
  async deletePolicy(
    name: string,
    params: DeletePolicyParams = {},
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    const query = joinQuery(options.common, { etag: params.etag });
    return this.request<GoogleLongrunningOperation>(
      "DELETE",
      "/v2beta/{name}",
      { name },
      query,
      undefined,
      options
    );
  }

  /** `GET /v2beta/{name}` (iam.policies.operations.get) — polls a long-running operation. */
  async getOperation(
    name: string,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "GET",
      "/v2beta/{name}",
      { name },
      joinQuery(options.common, {}),
      undefined,
      options
    );
  }

  /** `PUT /v2beta/{name}` (iam.policies.update) — updates a policy's rules and display name. */
  async updatePolicy(
    name: string,
    policy: GoogleIamV2betaPolicy,
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    return this.request<GoogleLongrunningOperation>(
      "PUT",
      "/v2beta/{name}",
      { name },
      joinQuery(options.common, {}),
      policy,
      options
    );
  }

  /** `GET /v2beta/{parent}` (iam.policies.listPolicies) — lists policies attached to a resource. */
  async listPolicies(
    parent: string,
    params: ListPoliciesParams = {},
    options: RequestOptions = {}
  ): Promise<GoogleIamV2betaListPoliciesResponse> {
    const query = joinQuery(options.common, {
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    });
    return this.request<GoogleIamV2betaListPoliciesResponse>(
      "GET",
      "/v2beta/{parent}",
      { parent },
      query,
      undefined,
      options
    );
  }

  /** `POST /v2beta/{parent}` (iam.policies.createPolicy) — creates a policy. */
  async createPolicy(
    parent: string,
    policy: GoogleIamV2betaPolicy,
    params: CreatePolicyParams = {},
    options: RequestOptions = {}
  ): Promise<GoogleLongrunningOperation> {
    const query = joinQuery(options.common, { policyId: params.policyId });
    return this.request<GoogleLongrunningOperation>(
      "POST",
      "/v2beta/{parent}",
      { parent },
      query,
      policy,
      options
    );
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, query);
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
        throw new ApiError(
          `HTTP ${response.status} for ${method} ${pathTemplate}`,
          response.status,
          parsed
        );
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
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
