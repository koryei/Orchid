/**
 * Zero-dependency TypeScript SDK for the BigQuery Data Policy API v1.
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. No runtime npm dependencies.
 *
 * Every operation of the OpenAPI document is implemented here and declared in
 * {@link SDK_ENDPOINTS}, giving 100% `(METHOD, path)` parity against
 * `specs/valid/apisguru-apis-googleapis.com-bigquerydatapolicy-v1-openapi.json`.
 */
import type {
  DataPolicy,
  Empty,
  GetIamPolicyRequest,
  ListDataPoliciesResponse,
  Policy,
  RenameDataPolicyRequest,
  SetIamPolicyRequest,
  TestIamPermissionsRequest,
  TestIamPermissionsResponse,
} from "./types";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/**
 * The `$alt`/`$.xgafv`-style global query parameters that Google APIs accept on
 * every method. All are optional; `undefined` values are omitted from the URL.
 */
export interface GlobalQueryParams {
  /** `$.xgafv` - V1 error format (`1` or `2`). */
  xgafv?: string;
  /** OAuth access token. */
  access_token?: string;
  /** Data format for response (`json`, `media` or `proto`). */
  alt?: string;
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket, up to 40 arbitrary characters. */
  quotaUser?: string;
  /** Upload protocol for media (`raw` or `multipart`). */
  upload_protocol?: string;
  /** Legacy upload protocol for media (`media` or `multipart`). */
  uploadType?: string;
}

/** Configuration for {@link DataPolicyClient}. */
export interface DataPolicyClientOptions extends GlobalQueryParams {
  /** API root, defaults to `https://bigquerydatapolicy.googleapis.com`. */
  baseUrl?: string;
  /** Static bearer token. Prefer {@link DataPolicyClientOptions.getToken} for refreshable credentials. */
  token?: string;
  /** Async bearer token supplier, invoked before every request. */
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
  body?: unknown;
  headers?: Record<string, string>;
}

/** Options accepted by {@link DataPolicyClient.listDataPolicies}. */
export interface ListDataPoliciesOptions extends GlobalQueryParams {
  /** Filters data policies by the policy tags they are associated with. */
  filter?: string;
  /** Maximum number of data policies to return (1-1000, defaults to 50). */
  pageSize?: number;
  /** `nextPageToken` from a previous list request. */
  pageToken?: string;
}

/** Error thrown for any non-2xx response or transport failure. */
export class DataPolicyApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  retryAfterMs?: number;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DataPolicyApiError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
const DEFAULT_BASE_URL = "https://bigquerydatapolicy.googleapis.com";

function rejectHeaderInjection(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Refusing to send a header value containing CR or LF");
  }
  return value;
}

/**
 * Encodes a Google-style resource name. Slashes separate resource segments and
 * are preserved; every segment is individually percent-encoded so that `.`/
 * `..` traversal, backslashes and control characters are rejected outright.
 */
function encodePathValue(raw: string): string {
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Path parameter must not contain CR or LF");
  }
  if (raw.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter segment: ${JSON.stringify(segment)}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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

/** Collects the defined global query parameters into a plain query object. */
export function globalQuery(params: GlobalQueryParams): Record<string, string | number | boolean | undefined> {
  const out: Record<string, string | number | boolean | undefined> = {};
  if (params.xgafv !== undefined) out["$.xgafv"] = params.xgafv;
  if (params.access_token !== undefined) out.access_token = params.access_token;
  if (params.alt !== undefined) out.alt = params.alt;
  if (params.callback !== undefined) out.callback = params.callback;
  if (params.fields !== undefined) out.fields = params.fields;
  if (params.key !== undefined) out.key = params.key;
  if (params.oauth_token !== undefined) out.oauth_token = params.oauth_token;
  if (params.prettyPrint !== undefined) out.prettyPrint = params.prettyPrint;
  if (params.quotaUser !== undefined) out.quotaUser = params.quotaUser;
  if (params.upload_protocol !== undefined) out.upload_protocol = params.upload_protocol;
  if (params.uploadType !== undefined) out.uploadType = params.uploadType;
  return out;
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
  if (err instanceof DataPolicyApiError) {
    return RETRYABLE_STATUS.has(err.status);
  }
  return err instanceof Error;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Typed client for the BigQuery Data Policy API v1. */
export class DataPolicyClient {
  readonly baseUrl: string;
  private readonly token?: string;
  private readonly getToken?: () => Promise<string | undefined> | string | undefined;
  private readonly headers: Record<string, string>;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly defaults: GlobalQueryParams;

  constructor(options: DataPolicyClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.getToken = options.getToken;
    this.headers = options.headers ?? {};
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.defaults = options;
  }

  /** Merges per-call global parameters over the client-level defaults. */
  private queryFor(perCall: GlobalQueryParams | undefined, extra: Record<string, string | number | boolean | undefined> = {}) {
    const merged: GlobalQueryParams = { ...this.defaults, ...perCall };
    return { ...globalQuery(merged), ...extra };
  }

  /** Low-level transport with retries, timeouts and abort support. */
  async request<T>(method: string, pathTemplate: string, opts: RequestOptions = {}): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, opts.pathParams, opts.query);
    for (let attempt = 0; ; attempt++) {
      try {
        return await this.attempt<T>(method, url, opts);
      } catch (err) {
        if (attempt >= this.maxRetries || !isRetryable(err)) {
          throw err;
        }
        const hinted =
          err instanceof DataPolicyApiError && err.retryAfterMs !== undefined
            ? err.retryAfterMs
            : this.baseDelayMs * (attempt + 1);
        await sleep(hinted);
      }
    }
  }

  private async attempt<T>(method: string, url: string, opts: RequestOptions): Promise<T> {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, rejectHeaderInjection(value));
    }
    if (opts.headers) {
      for (const [key, value] of Object.entries(opts.headers)) {
        headers.set(key, rejectHeaderInjection(value));
      }
    }
    const bearer = this.token ?? (this.getToken ? await this.getToken() : undefined);
    if (bearer) {
      headers.set("Authorization", rejectHeaderInjection(`Bearer ${bearer}`));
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
      const error = new DataPolicyApiError(`HTTP ${response.status} for ${method} ${url}`, response.status, parsed);
      const retryAfter = Number(response.headers.get("Retry-After") ?? "");
      if (RETRYABLE_STATUS.has(response.status) && Number.isFinite(retryAfter) && retryAfter > 0) {
        error.retryAfterMs = Math.min(retryAfter * 1000, 5000);
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  // ---- data policies ------------------------------------------------------

  /** `GET /v1/{name}` - Gets the data policy specified by its resource name. */
  getDataPolicy(name: string, params?: GlobalQueryParams): Promise<DataPolicy> {
    return this.request<DataPolicy>("GET", "/v1/{name}", {
      pathParams: { name },
      query: this.queryFor(params),
    });
  }

  /** `DELETE /v1/{name}` - Deletes the data policy specified by its resource name. */
  deleteDataPolicy(name: string, params?: GlobalQueryParams): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", {
      pathParams: { name },
      query: this.queryFor(params),
    });
  }

  /** `PATCH /v1/{name}` - Updates the metadata for an existing data policy. */
  patchDataPolicy(
    name: string,
    body: DataPolicy,
    options: { updateMask?: string } & GlobalQueryParams = {}
  ): Promise<DataPolicy> {
    const { updateMask, ...rest } = options;
    return this.request<DataPolicy>("PATCH", "/v1/{name}", {
      pathParams: { name },
      query: this.queryFor(rest, { updateMask }),
      body,
    });
  }

  /** `POST /v1/{name}:rename` - Renames the id (display name) of the specified data policy. */
  renameDataPolicy(name: string, body: RenameDataPolicyRequest, params?: GlobalQueryParams): Promise<DataPolicy> {
    return this.request<DataPolicy>("POST", "/v1/{name}:rename", {
      pathParams: { name },
      query: this.queryFor(params),
      body,
    });
  }

  /** `GET /v1/{parent}/dataPolicies` - Lists all data policies in the specified parent project. */
  listDataPolicies(parent: string, options: ListDataPoliciesOptions = {}): Promise<ListDataPoliciesResponse> {
    const { filter, pageSize, pageToken, ...rest } = options;
    return this.request<ListDataPoliciesResponse>("GET", "/v1/{parent}/dataPolicies", {
      pathParams: { parent },
      query: this.queryFor(rest, { filter, pageSize, pageToken }),
    });
  }

  /** `POST /v1/{parent}/dataPolicies` - Creates a new data policy under a project. */
  createDataPolicy(parent: string, body: DataPolicy, params?: GlobalQueryParams): Promise<DataPolicy> {
    return this.request<DataPolicy>("POST", "/v1/{parent}/dataPolicies", {
      pathParams: { parent },
      query: this.queryFor(params),
      body,
    });
  }

  // ---- IAM ----------------------------------------------------------------

  /** `POST /v1/{resource}:getIamPolicy` - Gets the IAM policy for the specified data policy. */
  getIamPolicy(
    resource: string,
    body: GetIamPolicyRequest = {},
    params?: GlobalQueryParams
  ): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:getIamPolicy", {
      pathParams: { resource },
      query: this.queryFor(params),
      body,
    });
  }

  /** `POST /v1/{resource}:setIamPolicy` - Sets the IAM policy for the specified data policy. */
  setIamPolicy(resource: string, body: SetIamPolicyRequest, params?: GlobalQueryParams): Promise<Policy> {
    return this.request<Policy>("POST", "/v1/{resource}:setIamPolicy", {
      pathParams: { resource },
      query: this.queryFor(params),
      body,
    });
  }

  /** `POST /v1/{resource}:testIamPermissions` - Returns the caller's permission on the resource. */
  testIamPermissions(
    resource: string,
    body: TestIamPermissionsRequest,
    params?: GlobalQueryParams
  ): Promise<TestIamPermissionsResponse> {
    return this.request<TestIamPermissionsResponse>("POST", "/v1/{resource}:testIamPermissions", {
      pathParams: { resource },
      query: this.queryFor(params),
      body,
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
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.delete",
  },
  {
    method: "GET",
    path: "/v1/{name}",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.get",
  },
  {
    method: "PATCH",
    path: "/v1/{name}",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.patch",
  },
  {
    method: "POST",
    path: "/v1/{name}:rename",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.rename",
  },
  {
    method: "GET",
    path: "/v1/{parent}/dataPolicies",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.list",
  },
  {
    method: "POST",
    path: "/v1/{parent}/dataPolicies",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.create",
  },
  {
    method: "POST",
    path: "/v1/{resource}:getIamPolicy",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    operationId: "bigquerydatapolicy.projects.locations.dataPolicies.testIamPermissions",
  },
];
