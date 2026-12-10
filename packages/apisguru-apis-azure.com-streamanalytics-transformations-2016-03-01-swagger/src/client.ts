/**
 * Zero-dependency TypeScript SDK for the Azure Stream Analytics Transformations
 * management client (`apisguru-apis-azure.com-streamanalytics-transformations-2016-03-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const TRANSFORMATION_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.StreamAnalytics/streamingjobs/{jobName}/transformations/{transformationName}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: TRANSFORMATION_PATH, operationId: "Transformations_Get" },
  { method: "PATCH", path: TRANSFORMATION_PATH, operationId: "Transformations_Update" },
  { method: "PUT", path: TRANSFORMATION_PATH, operationId: "Transformations_CreateOrReplace" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** The base sub-resource model definition. */
export interface SubResource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
}

/** The properties that are associated with a transformation. */
export interface TransformationProperties {
  readonly etag?: string;
  readonly query?: string;
  readonly streamingUnits?: number;
}

/**
 * A transformation object, containing all information associated with the
 * named transformation. All transformations are contained under a streaming
 * job.
 */
export interface Transformation extends SubResource {
  readonly properties?: TransformationProperties;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Default `api-version` query parameter (defaults to the spec version). */
  apiVersion?: string;
  /** Bearer token sent as an `Authorization` header. */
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

/** Path parameters shared by every transformation operation. */
export interface TransformationPathParams {
  /** GUID which uniquely identifies the Azure subscription. */
  subscriptionId: string;
  /** The name of the resource group that contains the resource. */
  resourceGroupName: string;
  /** The name of the streaming job. */
  jobName: string;
  /** The name of the transformation. */
  transformationName: string;
  /** Client API version query parameter. */
  apiVersion?: string;
}

/** Options accepted by `Transformations_Get`. */
export type TransformationsGetParams = TransformationPathParams;

/** Options accepted by `Transformations_Update` (PATCH). */
export interface TransformationsUpdateParams extends TransformationPathParams {
  /** Optimistic-concurrency ETag sent as the `If-Match` header. */
  ifMatch?: string;
  /** The partial transformation definition to merge into the existing one. */
  body: Transformation;
}

/** Options accepted by `Transformations_CreateOrReplace` (PUT). */
export interface TransformationsCreateOrReplaceParams extends TransformationPathParams {
  /** Optimistic-concurrency ETag sent as the `If-Match` header. */
  ifMatch?: string;
  /** `*` creates a new transformation but refuses to update an existing one. */
  ifNoneMatch?: string;
  /** The full transformation definition to create or replace. */
  body: Transformation;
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

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2016-03-01";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: string, label: string): string {
  if (value.length === 0) {
    throw new Error(`Missing required path parameter: ${label}`);
  }
  return encodeURIComponent(value);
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
 * Typed client for the Azure Stream Analytics Transformations resource.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const transformation = await client.transformationsGet({
 *   subscriptionId: sub,
 *   resourceGroupName: "rg",
 *   jobName: "job",
 *   transformationName: "transformation",
 * });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    if (path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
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

  /**
   * `GET .../transformations/{transformationName}` — gets details about the
   * specified transformation.
   */
  async transformationsGet(
    params: TransformationsGetParams,
    options: RequestOptions = {}
  ): Promise<Transformation> {
    return this.request<Transformation>(
      "GET",
      this.transformationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      {},
      options
    );
  }

  /**
   * `PATCH .../transformations/{transformationName}` — partially updates an
   * existing transformation without affecting the rest of the job or
   * transformation definition.
   */
  async transformationsUpdate(
    params: TransformationsUpdateParams,
    options: RequestOptions = {}
  ): Promise<Transformation> {
    return this.request<Transformation>(
      "PATCH",
      this.transformationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { "If-Match": params.ifMatch },
      options
    );
  }

  /**
   * `PUT .../transformations/{transformationName}` — creates a transformation
   * or replaces an already existing transformation under an existing job.
   */
  async transformationsCreateOrReplace(
    params: TransformationsCreateOrReplaceParams,
    options: RequestOptions = {}
  ): Promise<Transformation> {
    return this.request<Transformation>(
      "PUT",
      this.transformationPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      params.body,
      { "If-Match": params.ifMatch, "If-None-Match": params.ifNoneMatch },
      options
    );
  }

  private transformationPath(params: TransformationPathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourcegroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.StreamAnalytics/streamingjobs/" +
      `${encodeSegment(params.jobName, "jobName")}` +
      `/transformations/${encodeSegment(params.transformationName, "transformationName")}`
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    extraHeaders: Record<string, string | undefined>,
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          if (value !== undefined && value.length > 0) {
            headers.set(key, sanitizeHeaderValue(value));
          }
        }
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
