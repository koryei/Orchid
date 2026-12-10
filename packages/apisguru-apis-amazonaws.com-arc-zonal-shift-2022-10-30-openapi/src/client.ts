/**
 * Zero-dependency TypeScript SDK for AWS ARC - Zonal Shift
 * (`apisguru-apis-amazonaws.com-arc-zonal-shift-2022-10-30-openapi`).
 *
 * Pure Web Standards only: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/zonalshifts/{zonalShiftId}", operationId: "CancelZonalShift" },
  { method: "PATCH", path: "/zonalshifts/{zonalShiftId}", operationId: "UpdateZonalShift" },
  { method: "GET", path: "/managedresources/{resourceIdentifier}", operationId: "GetManagedResource" },
  { method: "GET", path: "/managedresources", operationId: "ListManagedResources" },
  { method: "GET", path: "/zonalshifts", operationId: "ListZonalShifts" },
  { method: "POST", path: "/zonalshifts", operationId: "StartZonalShift" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a URL path template. */
export type PathParam = string | number;

/** Status of a zonal shift. */
export type ZonalShiftStatus = "ACTIVE" | "EXPIRED" | "CANCELED";

/** Whether a zonal shift is applied to a resource. */
export type AppliedStatus = "APPLIED" | "NOT_APPLIED";

/** A zonal shift active in an AWS Region. */
export interface ZonalShift {
  /** Availability Zone traffic is moved away from. */
  readonly awayFrom: string;
  /** Latest comment entered for the zonal shift. */
  readonly comment: string;
  /** Expiry time of the zonal shift (RFC 3339 date-time). */
  readonly expiryTime: string;
  /** ARN of the resource the zonal shift applies to. */
  readonly resourceIdentifier: string;
  /** Time the zonal shift started (RFC 3339 date-time). */
  readonly startTime: string;
  /** Status of the zonal shift. */
  readonly status: ZonalShiftStatus;
  /** Identifier of the zonal shift. */
  readonly zonalShiftId: string;
}

/** Summary of a zonal shift returned by the list operation. */
export interface ZonalShiftSummary {
  readonly awayFrom: string;
  readonly comment: string;
  readonly expiryTime: string;
  readonly resourceIdentifier: string;
  readonly startTime: string;
  readonly status: ZonalShiftStatus;
  readonly zonalShiftId: string;
}

/** A zonal shift together with its applied status for one resource. */
export interface ZonalShiftInResource {
  readonly appliedStatus: AppliedStatus;
  readonly awayFrom: string;
  readonly comment: string;
  readonly expiryTime: string;
  readonly resourceIdentifier: string;
  readonly startTime: string;
  readonly zonalShiftId: string;
}

/** A resource registered for zonal shifts. */
export interface ManagedResourceSummary {
  readonly arn?: string;
  /** Availability Zones the resource is deployed in. */
  readonly availabilityZones: readonly string[];
  readonly name?: string;
}

/** Response of `GetManagedResource`. */
export interface GetManagedResourceResponse {
  /** Availability Zone name to weight (0 or 1) map. */
  readonly appliedWeights: Readonly<Record<string, number>>;
  readonly arn?: string;
  readonly name?: string;
  readonly zonalShifts: readonly ZonalShiftInResource[];
}

/** Response of `ListManagedResources`. */
export interface ListManagedResourcesResponse {
  readonly items: readonly ManagedResourceSummary[];
  readonly nextToken?: string;
}

/** Response of `ListZonalShifts`. */
export interface ListZonalShiftsResponse {
  readonly items?: readonly ZonalShiftSummary[];
  readonly nextToken?: string;
}

/** Request body of `StartZonalShift`. */
export interface StartZonalShiftRequest {
  readonly awayFrom: string;
  readonly comment: string;
  readonly expiresIn: string;
  readonly resourceIdentifier: string;
}

/** Request body of `UpdateZonalShift`. */
export interface UpdateZonalShiftRequest {
  readonly comment?: string;
  readonly expiresIn?: string;
}

/** Constructor options for {@link ZonalShiftClient}. */
export interface ClientOptions {
  /** API root, defaults to the regional Zonal Shift endpoint. */
  readonly baseUrl?: string;
  /** AWS region used to derive the default base URL (default `us-east-1`). */
  readonly region?: string;
  /** Extra headers merged into every request. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  readonly timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  readonly maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  readonly baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  readonly fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Shared per-call fields for every operation. */
export interface CallOptions {
  /** Per-call headers, typically the `X-Amz-*` SigV4 values. */
  readonly headers?: Readonly<Record<string, string>>;
  /** Caller-owned abort signal. */
  readonly signal?: AbortSignal;
}

/** Parameters of `CancelZonalShift`. */
export interface CancelZonalShiftParams extends CallOptions {
  readonly zonalShiftId: string;
}

/** Parameters of `UpdateZonalShift`. */
export interface UpdateZonalShiftParams extends CallOptions {
  readonly zonalShiftId: string;
  readonly comment?: string;
  readonly expiresIn?: string;
}

/** Parameters of `GetManagedResource`. */
export interface GetManagedResourceParams extends CallOptions {
  readonly resourceIdentifier: string;
}

/** Parameters of `ListManagedResources`. */
export interface ListManagedResourcesParams extends CallOptions {
  readonly maxResults?: number;
  readonly nextToken?: string;
}

/** Parameters of `ListZonalShifts`. */
export interface ListZonalShiftsParams extends CallOptions {
  readonly maxResults?: number;
  readonly nextToken?: string;
  readonly status?: ZonalShiftStatus;
}

/** Parameters of `StartZonalShift`. */
export interface StartZonalShiftParams extends CallOptions {
  readonly awayFrom: string;
  readonly comment: string;
  readonly expiresIn: string;
  readonly resourceIdentifier: string;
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

interface RequestInit_2 {
  readonly pathParams?: Readonly<Record<string, PathParam>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly headers?: Readonly<Record<string, string>>;
  readonly signal?: AbortSignal;
}

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const MAX_COMMENT_LENGTH = 128;
const MAX_RESULTS_LIMIT = 100;
const EXPIRES_IN_PATTERN = /^([1-9][0-9]*)(m|h)$/;

function defaultBaseUrl(region: string): string {
  return `https://arc-zonal-shift.${region}.amazonaws.com`;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathParam(value: PathParam): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[\r\n]/.test(raw)) {
    throw new Error("Invalid CRLF sequence in path parameter");
  }
  if (raw.includes("..") || raw.includes("\\")) {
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

function assertZonalShiftId(zonalShiftId: string): void {
  if (zonalShiftId.length < 6 || zonalShiftId.length > 36) {
    throw new RangeError("zonalShiftId must be 6-36 characters");
  }
  if (!/^[A-Za-z0-9-]+$/.test(zonalShiftId)) {
    throw new TypeError("zonalShiftId must match ^[A-Za-z0-9-]+$");
  }
}

function assertResourceIdentifier(resourceIdentifier: string): void {
  if (resourceIdentifier.length < 8 || resourceIdentifier.length > 1024) {
    throw new RangeError("resourceIdentifier must be 8-1024 characters");
  }
}

function assertComment(comment: string): void {
  if (comment.length > MAX_COMMENT_LENGTH) {
    throw new RangeError(`comment must be at most ${MAX_COMMENT_LENGTH} characters`);
  }
}

function assertExpiresIn(expiresIn: string): void {
  if (!EXPIRES_IN_PATTERN.test(expiresIn)) {
    throw new TypeError("expiresIn must match ^([1-9][0-9]*)(m|h)$");
  }
}

function assertMaxResults(maxResults: number | undefined): void {
  if (maxResults === undefined) {
    return;
  }
  if (!Number.isInteger(maxResults) || maxResults < 1 || maxResults > MAX_RESULTS_LIMIT) {
    throw new RangeError(`maxResults must be an integer between 1 and ${MAX_RESULTS_LIMIT}`);
  }
}

/**
 * Typed client for AWS ARC - Zonal Shift.
 *
 * @example
 * const client = new ZonalShiftClient({ region: "eu-west-1" });
 * const shifts = await client.listZonalShifts({ status: "ACTIVE" });
 */
export class ZonalShiftClient {
  readonly baseUrl: string;
  readonly region: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.region = options.region ?? DEFAULT_REGION;
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(this.region);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    pathTemplate: string,
    pathParams: Readonly<Record<string, PathParam>> = {},
    query: Readonly<Record<string, QueryValue>> = {}
  ): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const origin = new URL(base);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathParam(value);
    });
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base}${relative}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /zonalshifts/{zonalShiftId}` - cancel an active zonal shift. */
  async cancelZonalShift(
    params: CancelZonalShiftParams,
    options: RequestOptions = {}
  ): Promise<ZonalShift> {
    assertZonalShiftId(params.zonalShiftId);
    return this.request<ZonalShift>("DELETE", "/zonalshifts/{zonalShiftId}", {
      pathParams: { zonalShiftId: params.zonalShiftId },
      headers: params.headers,
      signal: options.signal ?? params.signal,
    });
  }

  /** `PATCH /zonalshifts/{zonalShiftId}` - update the expiration or comment of a zonal shift. */
  async updateZonalShift(
    params: UpdateZonalShiftParams,
    options: RequestOptions = {}
  ): Promise<ZonalShift> {
    assertZonalShiftId(params.zonalShiftId);
    if (params.comment !== undefined) {
      assertComment(params.comment);
    }
    if (params.expiresIn !== undefined) {
      assertExpiresIn(params.expiresIn);
    }
    const body: { comment?: string; expiresIn?: string } = {};
    if (params.comment !== undefined) {
      body.comment = params.comment;
    }
    if (params.expiresIn !== undefined) {
      body.expiresIn = params.expiresIn;
    }
    return this.request<ZonalShift>("PATCH", "/zonalshifts/{zonalShiftId}", {
      pathParams: { zonalShiftId: params.zonalShiftId },
      body,
      headers: params.headers,
      signal: options.signal ?? params.signal,
    });
  }

  /** `GET /managedresources/{resourceIdentifier}` - describe one managed resource. */
  async getManagedResource(
    params: GetManagedResourceParams,
    options: RequestOptions = {}
  ): Promise<GetManagedResourceResponse> {
    assertResourceIdentifier(params.resourceIdentifier);
    return this.request<GetManagedResourceResponse>(
      "GET",
      "/managedresources/{resourceIdentifier}",
      {
        pathParams: { resourceIdentifier: params.resourceIdentifier },
        headers: params.headers,
        signal: options.signal ?? params.signal,
      }
    );
  }

  /** `GET /managedresources` - list managed resources in the region. */
  async listManagedResources(
    params: ListManagedResourcesParams = {},
    options: RequestOptions = {}
  ): Promise<ListManagedResourcesResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListManagedResourcesResponse>("GET", "/managedresources", {
      query: { maxResults: params.maxResults, nextToken: params.nextToken },
      headers: params.headers,
      signal: options.signal ?? params.signal,
    });
  }

  /** `GET /zonalshifts` - list zonal shifts in the region. */
  async listZonalShifts(
    params: ListZonalShiftsParams = {},
    options: RequestOptions = {}
  ): Promise<ListZonalShiftsResponse> {
    assertMaxResults(params.maxResults);
    return this.request<ListZonalShiftsResponse>("GET", "/zonalshifts", {
      query: { maxResults: params.maxResults, nextToken: params.nextToken, status: params.status },
      headers: params.headers,
      signal: options.signal ?? params.signal,
    });
  }

  /** `POST /zonalshifts` - start a zonal shift for a managed resource. */
  async startZonalShift(
    params: StartZonalShiftParams,
    options: RequestOptions = {}
  ): Promise<ZonalShift> {
    if (params.awayFrom.length === 0) {
      throw new TypeError("awayFrom is required");
    }
    if (params.awayFrom.length > 20) {
      throw new RangeError("awayFrom must be at most 20 characters");
    }
    assertComment(params.comment);
    assertExpiresIn(params.expiresIn);
    assertResourceIdentifier(params.resourceIdentifier);
    const body: StartZonalShiftRequest = {
      awayFrom: params.awayFrom,
      comment: params.comment,
      expiresIn: params.expiresIn,
      resourceIdentifier: params.resourceIdentifier,
    };
    return this.request<ZonalShift>("POST", "/zonalshifts", {
      body,
      headers: params.headers,
      signal: options.signal ?? params.signal,
    });
  }

  private async request<T>(method: string, path: string, init: RequestInit_2 = {}): Promise<T> {
    const url = this.buildUrl(path, init.pathParams, init.query);
    const payload = init.body === undefined ? undefined : JSON.stringify(init.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      init.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...(init.headers ?? {}) })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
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
        init.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new ZonalShiftClient(options)`. */
export function createClient(options: ClientOptions = {}): ZonalShiftClient {
  return new ZonalShiftClient(options);
}
