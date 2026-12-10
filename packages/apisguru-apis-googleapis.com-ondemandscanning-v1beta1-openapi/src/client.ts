/**
 * Zero-dependency TypeScript SDK for the On-Demand Scanning API
 * (`apisguru-apis-googleapis.com-ondemandscanning-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "ondemandscanning.projects.locations.operations.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "ondemandscanning.projects.locations.operations.get" },
  { method: "GET", path: "/v1beta1/{name}/operations", operationId: "ondemandscanning.projects.locations.operations.list" },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "ondemandscanning.projects.locations.operations.cancel" },
  { method: "POST", path: "/v1beta1/{name}:wait", operationId: "ondemandscanning.projects.locations.operations.wait" },
  { method: "POST", path: "/v1beta1/{parent}/scans:analyzePackages", operationId: "ondemandscanning.projects.locations.scans.analyzePackages" },
  { method: "GET", path: "/v1beta1/{parent}/vulnerabilities", operationId: "ondemandscanning.projects.locations.scans.vulnerabilities.list" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** A generic empty response body. */
export type Empty = Record<string, never>;

/** The logical error model shared by Google APIs. */
export interface Status {
  code?: number;
  message?: string;
  details?: readonly Record<string, unknown>[];
}

/** A long-running operation resource. */
export interface Operation {
  name?: string;
  metadata?: Record<string, unknown>;
  done?: boolean;
  error?: Status;
  response?: Record<string, unknown>;
}

/** Response of `GET /v1beta1/{name}/operations`. */
export interface ListOperationsResponse {
  operations?: readonly Operation[];
  nextPageToken?: string;
}

/** A structured package version. */
export interface Version {
  epoch?: number;
  name?: string;
  revision?: string;
  inclusive?: boolean;
  kind?: string;
  fullName?: string;
}

/** Package data submitted for analysis. */
export interface PackageData {
  package?: string;
  version?: string;
  cpeUri?: string;
  packageType?: string;
  architecture?: string;
  os?: string;
  osVersion?: string;
  licenses?: readonly string[];
}

/** Request body of `POST /v1beta1/{parent}/scans:analyzePackages`. */
export interface AnalyzePackagesRequest {
  resourceUri?: string;
  packages?: readonly PackageData[];
}

/** One affected package of a vulnerability occurrence. */
export interface PackageIssue {
  affectedCpeUri?: string;
  affectedPackage?: string;
  affectedVersion?: Version;
  fixedCpeUri?: string;
  fixedPackage?: string;
  fixedVersion?: Version;
  fixAvailable?: boolean;
  packageType?: string;
  effectiveSeverity?: string;
  fileLocation?: readonly { filePath?: string }[];
}

/** A URL related to a resource. */
export interface RelatedUrl {
  url?: string;
  label?: string;
}

/** A vulnerability occurrence on a resource. */
export interface VulnerabilityOccurrence {
  type?: string;
  severity?: string;
  cvssScore?: number;
  cvssVersion?: string;
  shortDescription?: string;
  longDescription?: string;
  effectiveSeverity?: string;
  fixAvailable?: boolean;
  extraDetails?: string;
  relatedUrls?: readonly RelatedUrl[];
  packageIssue?: readonly PackageIssue[];
}

/** An instance of an analysis type found on a resource. */
export interface Occurrence {
  name?: string;
  resourceUri?: string;
  noteName?: string;
  kind?: string;
  remediation?: string;
  createTime?: string;
  updateTime?: string;
  vulnerability?: VulnerabilityOccurrence;
}

/** Response of `GET /v1beta1/{parent}/vulnerabilities`. */
export interface ListVulnerabilitiesResponse {
  occurrences?: readonly Occurrence[];
  nextPageToken?: string;
}

/** Query parameters shared by every Google API method. */
export interface GoogleParams {
  /** `$.xgafv` — V1 error format. */
  dollarXgafv?: "1" | "2";
  /** `access_token` — OAuth access token. */
  accessToken?: string;
  /** `alt` — data format for the response. */
  alt?: "json" | "media" | "proto";
  /** `callback` — JSONP callback. */
  callback?: string;
  /** `fields` — partial response selector. */
  fields?: string;
  /** `key` — API key. */
  key?: string;
  /** `oauth_token` — OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** `prettyPrint` — indented response. */
  prettyPrint?: boolean;
  /** `quotaUser` — quota identifier. */
  quotaUser?: string;
  /** `upload_protocol` — upload protocol. */
  uploadProtocol?: string;
  /** `uploadType` — legacy upload protocol. */
  uploadType?: string;
}

/** Parameters accepted by the operation delete/get/cancel methods. */
export type OperationParams = GoogleParams;

/** Parameters accepted by `listOperations`. */
export interface ListOperationsParams extends GoogleParams {
  filter?: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters accepted by `waitOperation`. */
export interface WaitOperationParams extends GoogleParams {
  timeout?: string;
}

/** Parameters accepted by `listVulnerabilities`. */
export interface ListVulnerabilitiesParams extends GoogleParams {
  pageSize?: number;
  pageToken?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
  /** Optional bearer token sent in the `Authorization` header. */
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

const DEFAULT_BASE_URL: string = "https://ondemandscanning.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathValue(value: string): string {
  if (/[\r\n\u0000]/.test(value)) {
    throw new Error("Invalid control character in path parameter");
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "." || segment === ".." || segment === "") {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    if (segment.includes("\\") || segment.includes("%2e") || segment.includes("%2E")) {
      throw new Error(`Unsafe path parameter: ${value}`);
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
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

function googleQuery(params: GoogleParams): Record<string, QueryValue> {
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
 * Typed client for the On-Demand Scanning API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const op = await client.getOperation("projects/p/locations/l/operations/o");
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
  buildUrl(
    path: string,
    pathParams: Record<string, string> = {},
    query: Record<string, QueryValue> = {}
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
      return encodePathValue(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta1/{name}` — deletes a long-running operation. */
  async deleteOperation(name: string, params: OperationParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta1/{name}", { pathParams: { name }, query: googleQuery(params) }, options);
  }

  /** `GET /v1beta1/{name}` — gets the latest state of a long-running operation. */
  async getOperation(name: string, params: OperationParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1beta1/{name}", { pathParams: { name }, query: googleQuery(params) }, options);
  }

  /** `GET /v1beta1/{name}/operations` — lists operations matching a filter. */
  async listOperations(name: string, params: ListOperationsParams = {}, options: RequestOptions = {}): Promise<ListOperationsResponse> {
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1beta1/{name}/operations",
      {
        pathParams: { name },
        query: { ...googleQuery(params), filter: params.filter, pageSize: params.pageSize, pageToken: params.pageToken },
      },
      options
    );
  }

  /** `POST /v1beta1/{name}:cancel` — starts asynchronous cancellation of an operation. */
  async cancelOperation(name: string, params: OperationParams = {}, options: RequestOptions = {}): Promise<Empty> {
    return this.request<Empty>("POST", "/v1beta1/{name}:cancel", { pathParams: { name }, query: googleQuery(params) }, options);
  }

  /** `POST /v1beta1/{name}:wait` — waits until an operation is done or times out. */
  async waitOperation(name: string, params: WaitOperationParams = {}, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta1/{name}:wait",
      { pathParams: { name }, query: { ...googleQuery(params), timeout: params.timeout } },
      options
    );
  }

  /** `POST /v1beta1/{parent}/scans:analyzePackages` — initiates analysis of packages. */
  async analyzePackages(
    parent: string,
    body: AnalyzePackagesRequest = {},
    params: GoogleParams = {},
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1beta1/{parent}/scans:analyzePackages",
      { pathParams: { parent }, query: googleQuery(params), body },
      options
    );
  }

  /** `GET /v1beta1/{parent}/vulnerabilities` — lists vulnerabilities of a scan. */
  async listVulnerabilities(
    parent: string,
    params: ListVulnerabilitiesParams = {},
    options: RequestOptions = {}
  ): Promise<ListVulnerabilitiesResponse> {
    return this.request<ListVulnerabilitiesResponse>(
      "GET",
      "/v1beta1/{parent}/vulnerabilities",
      { pathParams: { parent }, query: { ...googleQuery(params), pageSize: params.pageSize, pageToken: params.pageToken } },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    opts: { pathParams?: Record<string, string>; query?: Record<string, QueryValue>; body?: unknown },
    options: RequestOptions
  ): Promise<T> {
    const query: Record<string, QueryValue> = { ...opts.query };
    if (query.key === undefined && this.apiKey !== undefined) {
      query.key = this.apiKey;
    }
    const url = this.buildUrl(path, opts.pathParams ?? {}, query);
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
        const bearer = this.accessToken;
        if (bearer !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${bearer}`));
        }
        let payload: string | undefined;
        if (opts.body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(opts.body);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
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
        if (options.signal?.aborted === true) {
          throw error;
        }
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
