/**
 * Zero-dependency TypeScript SDK for the Amazon SageMaker Feature Store Runtime
 * API (`apisguru-apis-amazonaws.com-sagemaker-featurestore-runtime-2020-07-01-openapi`).
 *
 * Only Web Standards are used at runtime: `fetch`, `URL`, `Headers` and
 * `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/BatchGetRecord", operationId: "BatchGetRecord" },
  {
    method: "DELETE",
    path: "/FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString&EventTime",
    operationId: "DeleteRecord",
  },
  {
    method: "GET",
    path: "/FeatureGroup/{FeatureGroupName}#RecordIdentifierValueAsString",
    operationId: "GetRecord",
  },
  { method: "PUT", path: "/FeatureGroup/{FeatureGroupName}", operationId: "PutRecord" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | ReadonlyArray<string | number> | null | undefined;

/** Store targeted by an operation. */
export type TargetStore = "OnlineStore" | "OfflineStore";

/** Deletion strategy used by `DeleteRecord`. */
export type DeletionMode = "SoftDelete" | "HardDelete";

/** Whether `ExpiresAt` is requested in a response. */
export type ExpirationTimeResponse = "Enabled" | "Disabled";

/** Unit of a time-to-live duration. */
export type TtlDurationUnit = "Seconds" | "Minutes" | "Hours" | "Days" | "Weeks";

/** Time to live duration applied to a record. */
export interface TtlDuration {
  readonly Unit: TtlDurationUnit;
  readonly Value: number;
}

/** A single feature value of a record. */
export interface FeatureValue {
  readonly FeatureName: string;
  readonly ValueAsString: string;
}

/** A full record: an ordered list of feature values. */
export type FeatureRecord = ReadonlyArray<FeatureValue>;

/** Identifies the records of one feature group to retrieve in a batch. */
export interface BatchGetRecordIdentifier {
  readonly FeatureGroupName: string;
  readonly RecordIdentifiersValueAsString: ReadonlyArray<string>;
  readonly FeatureNames?: ReadonlyArray<string>;
}

/** Request body of `POST /BatchGetRecord`. */
export interface BatchGetRecordRequest {
  readonly Identifiers: ReadonlyArray<BatchGetRecordIdentifier>;
  readonly ExpirationTimeResponse?: ExpirationTimeResponse;
}

/** One successfully retrieved record of a batch. */
export interface BatchGetRecordResultDetail {
  readonly FeatureGroupName: string;
  readonly RecordIdentifierValueAsString: string;
  readonly Record: FeatureRecord;
  readonly ExpiresAt?: string;
}

/** One failed record retrieval of a batch. */
export interface BatchGetRecordError {
  readonly FeatureGroupName: string;
  readonly RecordIdentifierValueAsString: string;
  readonly ErrorCode: string;
  readonly ErrorMessage: string;
}

/** Response body of `POST /BatchGetRecord`. */
export interface BatchGetRecordResponse {
  readonly Records: ReadonlyArray<BatchGetRecordResultDetail>;
  readonly Errors: ReadonlyArray<BatchGetRecordError>;
  readonly UnprocessedIdentifiers: ReadonlyArray<BatchGetRecordIdentifier>;
}

/** Response body of `GET /FeatureGroup/{FeatureGroupName}`. */
export interface GetRecordResponse {
  readonly Record?: FeatureRecord;
  readonly ExpiresAt?: string;
}

/** Request body of `PUT /FeatureGroup/{FeatureGroupName}`. */
export interface PutRecordRequest {
  readonly Record: FeatureRecord;
  readonly TargetStores?: ReadonlyArray<TargetStore>;
  readonly TtlDuration?: TtlDuration;
}

/** Path parameter of the feature-group scoped operations. */
export interface FeatureGroupParams {
  readonly FeatureGroupName: string;
}

/** Parameters of `DELETE /FeatureGroup/{FeatureGroupName}`. */
export interface DeleteRecordParams extends FeatureGroupParams {
  readonly RecordIdentifierValueAsString: string;
  readonly EventTime: string;
  readonly TargetStores?: ReadonlyArray<TargetStore>;
  readonly DeletionMode?: DeletionMode;
}

/** Parameters of `GET /FeatureGroup/{FeatureGroupName}`. */
export interface GetRecordParams extends FeatureGroupParams {
  readonly RecordIdentifierValueAsString: string;
  readonly FeatureName?: ReadonlyArray<string>;
  readonly ExpirationTimeResponse?: ExpirationTimeResponse;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the us-east-1 server of the OpenAPI document. */
  baseUrl?: string;
  /** AWS region substituted into the default base URL. */
  region?: string;
  /** Extra headers merged into every request (e.g. SigV4 `Authorization`). */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/500/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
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

const DEFAULT_REGION = "us-east-1";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);

function defaultBaseUrl(region: string): string {
  return `https://featurestore-runtime.sagemaker.${region}.amazonaws.com`;
}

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
 * Substitute `{name}` path parameters of an OpenAPI path template.
 *
 * Everything after a `#` in the template documents query parameters (for
 * example `#RecordIdentifierValueAsString&EventTime`) and is not part of the
 * request path, so it is dropped here.
 */
function fillPath(template: string, params: Record<string, string>): string {
  const hashIndex = template.indexOf("#");
  const pathPart = hashIndex >= 0 ? template.slice(0, hashIndex) : template;
  return pathPart.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Amazon SageMaker Feature Store Runtime API.
 *
 * @example
 * const client = new OrchidClient({ region: "eu-west-1", headers: signedHeaders });
 * const record = await client.getRecord({ FeatureGroupName: "users", RecordIdentifierValueAsString: "42" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? defaultBaseUrl(options.region ?? DEFAULT_REGION);
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /**
   * Build a same-origin URL for a known endpoint path.
   *
   * Array query values are appended once per element.
   */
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
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /BatchGetRecord` — retrieve a batch of records from feature groups. */
  async batchGetRecord(
    body: BatchGetRecordRequest,
    options: RequestOptions = {}
  ): Promise<BatchGetRecordResponse> {
    return this.request<BatchGetRecordResponse>("POST", "/BatchGetRecord", {}, body, options);
  }

  /** `DELETE /FeatureGroup/{FeatureGroupName}` — delete one record. */
  async deleteRecord(params: DeleteRecordParams, options: RequestOptions = {}): Promise<void> {
    await this.request<undefined>(
      "DELETE",
      fillPath("/FeatureGroup/{FeatureGroupName}", { FeatureGroupName: params.FeatureGroupName }),
      {
        RecordIdentifierValueAsString: params.RecordIdentifierValueAsString,
        EventTime: params.EventTime,
        TargetStores: params.TargetStores,
        DeletionMode: params.DeletionMode,
      },
      undefined,
      options
    );
  }

  /** `GET /FeatureGroup/{FeatureGroupName}` — read the latest record of a feature group. */
  async getRecord(params: GetRecordParams, options: RequestOptions = {}): Promise<GetRecordResponse> {
    return this.request<GetRecordResponse>(
      "GET",
      fillPath("/FeatureGroup/{FeatureGroupName}", { FeatureGroupName: params.FeatureGroupName }),
      {
        RecordIdentifierValueAsString: params.RecordIdentifierValueAsString,
        FeatureName: params.FeatureName,
        ExpirationTimeResponse: params.ExpirationTimeResponse,
      },
      undefined,
      options
    );
  }

  /** `PUT /FeatureGroup/{FeatureGroupName}` — ingest one record. */
  async putRecord(
    params: FeatureGroupParams,
    body: PutRecordRequest,
    options: RequestOptions = {}
  ): Promise<void> {
    await this.request<undefined>(
      "PUT",
      fillPath("/FeatureGroup/{FeatureGroupName}", { FeatureGroupName: params.FeatureGroupName }),
      {},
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
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const payload = body === undefined ? undefined : JSON.stringify(body);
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
