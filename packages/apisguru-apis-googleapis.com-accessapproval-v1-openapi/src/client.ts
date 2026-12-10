/**
 * Zero-dependency TypeScript SDK for the Google Access Approval API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 * No runtime npm dependencies.
 *
 * Endpoints are declared in {@link SDK_ENDPOINTS} with 100% parity against
 * `specs/valid/apisguru-apis-googleapis.com-accessapproval-v1-openapi.json`.
 */
import type {
  AccessApprovalSettings,
  ApprovalRequest,
  ApproveApprovalRequestMessage,
  DismissApprovalRequestMessage,
  Empty,
  GoogleCommonParams,
  InvalidateApprovalRequestMessage,
  ListApprovalRequestsParams,
  ListApprovalRequestsResponse,
  UpdateAccessApprovalSettingsParams,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Configuration for {@link AccessApprovalClient}. */
export interface AccessApprovalClientOptions {
  /** API root, defaults to `https://accessapproval.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 bearer token. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
  getToken?: () => Promise<string | undefined> | string | undefined;
  /** Google API key appended as the `key` query parameter. */
  apiKey?: string;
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
  body?: unknown;
  headers?: Record<string, string>;
}

/** Error thrown for any non-2xx response or transport failure. */
export class AccessApprovalError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "AccessApprovalError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://accessapproval.googleapis.com";

function rejectControlChars(value: string, label: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error(`${label} must not contain CR, LF or NUL`);
  }
  return value;
}

/**
 * Encodes a Google-style resource name (`projects/p1/approvalRequests/r1`)
 * one segment at a time, rejecting traversal and injection attempts.
 */
function encodeResourceName(raw: string): string {
  rejectControlChars(raw, "Path parameter");
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0) {
      throw new Error("Path parameter must not contain empty segments");
    }
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (segment.includes("\\") || segment.includes("%")) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

/**
 * Resolves a templated path against the configured base URL, rejecting any
 * value that could escape the configured origin (SSRF / path traversal).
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
    return encodeResourceName(String(value));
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

function isRetryable(err: unknown): boolean {
  if (err instanceof AccessApprovalError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error && err.name === "AbortError";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the Google Access Approval API v1. */
export class AccessApprovalClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly apiKey?: string;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: AccessApprovalClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Low-level JSON transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const query: Record<string, string | number | boolean | undefined> = { ...opts.query };
    if (this.apiKey !== undefined && query["key"] === undefined) {
      query["key"] = this.apiKey;
    }
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof AccessApprovalError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectControlChars(value, "Header value"));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectControlChars(value, "Header value"));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectControlChars(`Bearer ${bearer}`, "Header value"));
    }
    let payload: string | undefined;
    if (opts.body !== undefined) {
      headers.set("Content-Type", "application/json");
      payload = JSON.stringify(opts.body);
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
      const error = new AccessApprovalError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * `DELETE /v1/{name}` - Deletes the settings associated with a project,
   * folder, or organization.
   */
  deleteAccessApprovalSettings(name: string, query?: GoogleCommonParams): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { pathParams: { name }, query });
  }

  /**
   * `GET /v1/{name}` - Gets an approval request. Returns NOT_FOUND if the
   * request does not exist.
   */
  getApprovalRequest(name: string, query?: GoogleCommonParams): Promise<ApprovalRequest> {
    return this.request<ApprovalRequest>("GET", "/v1/{name}", { pathParams: { name }, query });
  }

  /**
   * `PATCH /v1/{name}` - Updates the settings associated with a project,
   * folder, or organization.
   */
  updateAccessApprovalSettings(
    name: string,
    body: AccessApprovalSettings,
    params?: UpdateAccessApprovalSettingsParams
  ): Promise<AccessApprovalSettings> {
    return this.request<AccessApprovalSettings>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: params,
      body,
    });
  }

  /** `POST /v1/{name}:approve` - Approves a request and returns the updated ApprovalRequest. */
  approveApprovalRequest(
    name: string,
    body?: ApproveApprovalRequestMessage,
    query?: GoogleCommonParams
  ): Promise<ApprovalRequest> {
    return this.request<ApprovalRequest>("POST", "/v1/{name}:approve", { pathParams: { name }, query, body });
  }

  /** `POST /v1/{name}:dismiss` - Dismisses a request and returns the updated ApprovalRequest. */
  dismissApprovalRequest(
    name: string,
    body?: DismissApprovalRequestMessage,
    query?: GoogleCommonParams
  ): Promise<ApprovalRequest> {
    return this.request<ApprovalRequest>("POST", "/v1/{name}:dismiss", { pathParams: { name }, query, body });
  }

  /** `POST /v1/{name}:invalidate` - Invalidates an existing ApprovalRequest. */
  invalidateApprovalRequest(
    name: string,
    body?: InvalidateApprovalRequestMessage,
    query?: GoogleCommonParams
  ): Promise<ApprovalRequest> {
    return this.request<ApprovalRequest>("POST", "/v1/{name}:invalidate", { pathParams: { name }, query, body });
  }

  /** `GET /v1/{parent}/approvalRequests` - Lists approval requests associated with a resource. */
  listApprovalRequests(parent: string, params?: ListApprovalRequestsParams): Promise<ListApprovalRequestsResponse> {
    return this.request<ListApprovalRequestsResponse>("GET", "/v1/{parent}/approvalRequests", {
      pathParams: { parent },
      query: params,
    });
  }
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "DELETE",
    path: "/v1/{name}",
    operationId: "accessapproval.projects.deleteAccessApprovalSettings",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "accessapproval.projects.approvalRequests.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "accessapproval.projects.updateAccessApprovalSettings",
  },
  {
    method: "POST",
    path: "/v1/{name}:approve",
    operationId: "accessapproval.projects.approvalRequests.approve",
  },
  {
    method: "POST",
    path: "/v1/{name}:dismiss",
    operationId: "accessapproval.projects.approvalRequests.dismiss",
  },
  {
    method: "POST",
    path: "/v1/{name}:invalidate",
    operationId: "accessapproval.projects.approvalRequests.invalidate",
  },
  {
    method: "GET",
    path: "/v1/{parent}/approvalRequests",
    operationId: "accessapproval.projects.approvalRequests.list",
  },
];
