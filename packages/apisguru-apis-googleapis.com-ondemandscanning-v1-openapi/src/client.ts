/**
 * Zero-dependency TypeScript SDK for the Google On-Demand Scanning API
 * (`ondemandscanning.googleapis.com`, v1).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "ondemandscanning.projects.locations.operations.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "ondemandscanning.projects.locations.operations.get" },
  {
    method: "GET",
    path: "/v1/{name}/operations",
    operationId: "ondemandscanning.projects.locations.operations.list",
  },
  {
    method: "POST",
    path: "/v1/{name}:cancel",
    operationId: "ondemandscanning.projects.locations.operations.cancel",
  },
  {
    method: "POST",
    path: "/v1/{name}:wait",
    operationId: "ondemandscanning.projects.locations.operations.wait",
  },
  {
    method: "POST",
    path: "/v1/{parent}/scans:analyzePackages",
    operationId: "ondemandscanning.projects.locations.scans.analyzePackages",
  },
  {
    method: "GET",
    path: "/v1/{parent}/vulnerabilities",
    operationId: "ondemandscanning.projects.locations.scans.vulnerabilities.list",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Google common query parameters shared by every operation. */
export interface CommonQuery {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota-purpose identifier, up to 40 characters. */
  quotaUser?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
}

/** Query parameters of `projects.locations.operations.list`. */
export interface ListOperationsQuery extends CommonQuery {
  /** The standard list filter. */
  filter?: string;
  /** The standard list page size. */
  pageSize?: number;
  /** The standard list page token. */
  pageToken?: string;
}

/** Query parameters of `projects.locations.operations.wait`. */
export interface WaitOperationQuery extends CommonQuery {
  /** Maximum duration to wait before timing out. */
  timeout?: string;
}

/** Query parameters of `projects.locations.scans.vulnerabilities.list`. */
export interface ListVulnerabilitiesQuery extends CommonQuery {
  /** The number of vulnerabilities to retrieve. */
  pageSize?: number;
  /** The page token from a previous ListVulnerabilities call. */
  pageToken?: string;
}

/** The `Status` error model used by Google APIs. */
export interface Status {
  readonly code?: number;
  readonly message?: string;
  readonly details?: readonly Record<string, unknown>[];
}

/** A long-running operation returned by the API. */
export interface Operation {
  readonly name?: string;
  readonly metadata?: Record<string, unknown>;
  readonly done?: boolean;
  readonly error?: Status;
  readonly response?: Record<string, unknown>;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Response of `operations.list`. */
export interface ListOperationsResponse {
  readonly operations?: readonly Operation[];
  readonly nextPageToken?: string;
}

/** A package version (source or binary). */
export interface PackageVersion {
  readonly name?: string;
  readonly version?: string;
  readonly licenses?: readonly string[];
}

/** Request body of `scans.analyzePackages`. */
export interface AnalyzePackagesRequestV1 {
  readonly packages?: readonly PackageData[];
  readonly resourceUri?: string;
  readonly includeOsvData?: boolean;
}

/** One package submitted for analysis. */
export interface PackageData {
  readonly package?: string;
  readonly version?: string;
  readonly cpeUri?: string;
  readonly packageType?: string;
  readonly os?: string;
  readonly osVersion?: string;
  readonly architecture?: string;
  readonly licenses?: readonly string[];
  readonly hashDigest?: string;
  readonly patchedCve?: readonly string[];
  readonly unused?: string;
  readonly sourceVersion?: PackageVersion;
  readonly binaryVersion?: PackageVersion;
}

/** Response of `scans.analyzePackages`. */
export interface AnalyzePackagesResponseV1 {
  readonly scan?: string;
}

/** A structured package version. */
export interface Version {
  readonly epoch?: number;
  readonly name?: string;
  readonly revision?: string;
  readonly inclusive?: boolean;
  readonly kind?: string;
  readonly fullName?: string;
}

/** A related URL. */
export interface RelatedUrl {
  readonly url?: string;
  readonly label?: string;
}

/** A distro/package pair affected by a vulnerability, with its fix. */
export interface PackageIssue {
  readonly affectedCpeUri?: string;
  readonly affectedPackage?: string;
  readonly affectedVersion?: Version;
  readonly fixedCpeUri?: string;
  readonly fixedPackage?: string;
  readonly fixedVersion?: Version;
  readonly fixAvailable?: boolean;
  readonly packageType?: string;
  readonly effectiveSeverity?: string;
  readonly fileLocation?: readonly { readonly filePath?: string }[];
}

/** Common Vulnerability Scoring System metrics. */
export interface Cvss {
  readonly attackVector?: string;
  readonly attackComplexity?: string;
  readonly privilegesRequired?: string;
  readonly userInteraction?: string;
  readonly scope?: string;
  readonly confidentialityImpact?: string;
  readonly integrityImpact?: string;
  readonly availabilityImpact?: string;
  readonly authentication?: string;
  readonly baseScore?: number;
  readonly exploitabilityScore?: number;
  readonly impactScore?: number;
}

/** VEX justification for a NOT_AFFECTED assessment. */
export interface Justification {
  readonly justificationType?: string;
  readonly details?: string;
}

/** A remediation action for a vulnerability. */
export interface Remediation {
  readonly remediationType?: string;
  readonly remediationUri?: RelatedUrl;
  readonly details?: string;
}

/** Publisher-provided VEX information for a vulnerability. */
export interface VexAssessment {
  readonly cve?: string;
  readonly vulnerabilityId?: string;
  readonly noteName?: string;
  readonly relatedUris?: readonly RelatedUrl[];
  readonly remediations?: readonly Remediation[];
  readonly justification?: Justification;
  readonly impacts?: readonly string[];
  readonly state?: string;
}

/** A vulnerability occurrence found on a resource. */
export interface VulnerabilityOccurrence {
  readonly type?: string;
  readonly severity?: string;
  readonly cvssScore?: number;
  readonly cvssVersion?: string;
  readonly cvssV2?: Cvss;
  readonly cvssv3?: Cvss;
  readonly effectiveSeverity?: string;
  readonly extraDetails?: string;
  readonly fixAvailable?: boolean;
  readonly longDescription?: string;
  readonly packageIssue?: readonly PackageIssue[];
  readonly relatedUrls?: readonly RelatedUrl[];
  readonly shortDescription?: string;
  readonly vexAssessment?: VexAssessment;
}

/** An instance of an analysis type found on a resource. */
export interface Occurrence {
  readonly name?: string;
  readonly kind?: string;
  readonly resourceUri?: string;
  readonly noteName?: string;
  readonly remediation?: string;
  readonly createTime?: string;
  readonly updateTime?: string;
  readonly vulnerability?: VulnerabilityOccurrence;
  readonly discovery?: Record<string, unknown>;
  readonly image?: Record<string, unknown>;
  readonly package?: Record<string, unknown>;
  readonly deployment?: Record<string, unknown>;
  readonly build?: Record<string, unknown>;
  readonly upgrade?: Record<string, unknown>;
  readonly attestation?: Record<string, unknown>;
  readonly sbomReference?: Record<string, unknown>;
  readonly envelope?: Record<string, unknown>;
  readonly compliance?: Record<string, unknown>;
}

/** Response of `scans.vulnerabilities.list`. */
export interface ListVulnerabilitiesResponseV1 {
  readonly occurrences?: readonly Occurrence[];
  readonly nextPageToken?: string;
}

/** Constructor options for {@link OnDemandScanningClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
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

const DEFAULT_BASE_URL = "https://ondemandscanning.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeResourceSegment(segment: string): string {
  if (segment.length === 0) {
    throw new Error("Empty path parameter segment");
  }
  if (segment === "." || segment === ".." || /^%2e/i.test(segment)) {
    throw new Error(`Unsafe path parameter: ${segment}`);
  }
  if (segment.includes("\\") || /[\r\n\0]/.test(segment)) {
    throw new Error(`Unsafe path parameter: ${segment}`);
  }
  return encodeURIComponent(segment);
}

/**
 * Resource names in Google APIs are slash-separated paths
 * (`projects/p/locations/l/operations/o`); each segment is encoded and
 * traversal segments are rejected.
 */
function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  return raw.split("/").map(encodeResourceSegment).join("/");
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

function toQuery(query: CommonQuery | undefined, extra: Record<string, QueryValue>): Record<string, QueryValue> {
  const merged: Record<string, QueryValue> = {};
  if (query) {
    merged["$.xgafv"] = query.dollarXgafv;
    merged["access_token"] = query.accessToken;
    merged["alt"] = query.alt;
    merged["callback"] = query.callback;
    merged["fields"] = query.fields;
    merged["key"] = query.key;
    merged["oauth_token"] = query.oauthToken;
    merged["prettyPrint"] = query.prettyPrint;
    merged["quotaUser"] = query.quotaUser;
    merged["uploadType"] = query.uploadType;
    merged["upload_protocol"] = query.uploadProtocol;
  }
  for (const [key, value] of Object.entries(extra)) {
    if (value !== undefined) {
      merged[key] = value;
    }
  }
  return merged;
}

/**
 * Typed client for the Google On-Demand Scanning API.
 *
 * @example
 * const client = new OnDemandScanningClient({ token: process.env.GOOGLE_TOKEN });
 * const operation = await client.analyzePackages("projects/p/locations/europe-west1", {
 *   resourceUri: "gcr.io/project/image@sha256:abc",
 * });
 */
export class OnDemandScanningClient {
  readonly baseUrl: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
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

  /** `DELETE /v1/{name}` — delete a long-running operation. */
  async deleteOperation(
    name: string,
    query?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { name }, toQuery(query, {}), undefined, options);
  }

  /** `GET /v1/{name}` — get the latest state of a long-running operation. */
  async getOperation(name: string, query?: CommonQuery, options: RequestOptions = {}): Promise<Operation> {
    return this.request<Operation>("GET", "/v1/{name}", { name }, toQuery(query, {}), undefined, options);
  }

  /** `GET /v1/{name}/operations` — list operations matching a filter. */
  async listOperations(
    name: string,
    query: ListOperationsQuery = {},
    options: RequestOptions = {}
  ): Promise<ListOperationsResponse> {
    const params = toQuery(query, {
      filter: query.filter,
      pageSize: query.pageSize,
      pageToken: query.pageToken,
    });
    return this.request<ListOperationsResponse>(
      "GET",
      "/v1/{name}/operations",
      { name },
      params,
      undefined,
      options
    );
  }

  /** `POST /v1/{name}:cancel` — start asynchronous cancellation of an operation. */
  async cancelOperation(
    name: string,
    body?: Record<string, unknown>,
    query?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("POST", "/v1/{name}:cancel", { name }, toQuery(query, {}), body, options);
  }

  /** `POST /v1/{name}:wait` — wait until an operation is done or times out. */
  async waitOperation(
    name: string,
    query: WaitOperationQuery = {},
    body?: Record<string, unknown>,
    options: RequestOptions = {}
  ): Promise<Operation> {
    const params = toQuery(query, { timeout: query.timeout });
    return this.request<Operation>("POST", "/v1/{name}:wait", { name }, params, body, options);
  }

  /** `POST /v1/{parent}/scans:analyzePackages` — analyse a list of packages. */
  async analyzePackages(
    parent: string,
    body: AnalyzePackagesRequestV1,
    query?: CommonQuery,
    options: RequestOptions = {}
  ): Promise<Operation> {
    return this.request<Operation>(
      "POST",
      "/v1/{parent}/scans:analyzePackages",
      { parent },
      toQuery(query, {}),
      body,
      options
    );
  }

  /** `GET /v1/{parent}/vulnerabilities` — list vulnerabilities of a completed scan. */
  async listVulnerabilities(
    parent: string,
    query: ListVulnerabilitiesQuery = {},
    options: RequestOptions = {}
  ): Promise<ListVulnerabilitiesResponseV1> {
    const params = toQuery(query, { pageSize: query.pageSize, pageToken: query.pageToken });
    return this.request<ListVulnerabilitiesResponseV1>(
      "GET",
      "/v1/{parent}/vulnerabilities",
      { parent },
      params,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }
        headers.set("Accept", "application/json");
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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

/** Convenience factory mirroring `new OnDemandScanningClient(options)`. */
export function createClient(options: ClientOptions = {}): OnDemandScanningClient {
  return new OnDemandScanningClient(options);
}
