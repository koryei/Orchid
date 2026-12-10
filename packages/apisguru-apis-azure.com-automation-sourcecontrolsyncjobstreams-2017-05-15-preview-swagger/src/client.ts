/**
 * Zero-dependency TypeScript SDK for the Azure Automation Source Control Sync
 * Job Streams Resource Provider
 * (`apisguru-apis-azure.com-automation-sourcecontrolsyncjobstreams-2017-05-15-preview-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const STREAMS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/sourceControls/{sourceControlName}/sourceControlSyncJobs/{sourceControlSyncJobId}/streams";
const STREAM_PATH = `${STREAMS_PATH}/{streamId}`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: STREAMS_PATH, operationId: "SourceControlSyncJobStreams_ListBySyncJob" },
  { method: "GET", path: STREAM_PATH, operationId: "SourceControlSyncJobStreams_Get" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Error response of an operation failure. */
export interface ErrorResponse {
  readonly code?: string;
  readonly message?: string;
}

/** Definition of source control sync job stream properties. */
export interface SourceControlSyncJobStreamProperties {
  readonly sourceControlSyncJobStreamId?: string;
  readonly streamType?: "Error" | "Output";
  readonly summary?: string;
  readonly time?: string | null;
}

/** Definition of the source control sync job stream. */
export interface SourceControlSyncJobStream {
  readonly id?: string;
  readonly properties?: SourceControlSyncJobStreamProperties;
}

/** Definition of source control sync job stream by id properties. */
export interface SourceControlSyncJobStreamByIdProperties extends SourceControlSyncJobStreamProperties {
  readonly streamText?: string;
  readonly value?: Record<string, object>;
}

/** Definition of the source control sync job stream by id. */
export interface SourceControlSyncJobStreamById {
  readonly id?: string;
  readonly properties?: SourceControlSyncJobStreamByIdProperties;
}

/** The response model for the list source control sync job streams operation. */
export interface SourceControlSyncJobStreamsListBySyncJob {
  readonly nextLink?: string;
  readonly value?: readonly SourceControlSyncJobStream[];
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

/** Path parameters shared by every operation of the resource. */
export interface SyncJobStreamsPathParams {
  subscriptionId: string;
  resourceGroupName: string;
  automationAccountName: string;
  sourceControlName: string;
  sourceControlSyncJobId: string;
}

/** Options accepted by `SourceControlSyncJobStreams_ListBySyncJob`. */
export interface ListBySyncJobParams extends SyncJobStreamsPathParams {
  apiVersion?: string;
  filter?: string;
}

/** Options accepted by `SourceControlSyncJobStreams_Get`. */
export interface GetStreamParams extends SyncJobStreamsPathParams {
  streamId: string;
  apiVersion?: string;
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
const DEFAULT_API_VERSION = "2017-05-15-preview";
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
 * Typed client for the Azure Automation Source Control Sync Job Streams provider.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token });
 * const page = await client.listBySyncJob({
 *   subscriptionId: "sub",
 *   resourceGroupName: "rg",
 *   automationAccountName: "account",
 *   sourceControlName: "MySourceControl",
 *   sourceControlSyncJobId: "ce6fe3e3-9db3-4096-a6b4-82bfb4c10a2b",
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
   * `GET .../streams` — retrieve a list of sync job streams identified by sync job id.
   */
  async listBySyncJob(
    params: ListBySyncJobParams,
    options: RequestOptions = {}
  ): Promise<SourceControlSyncJobStreamsListBySyncJob> {
    return this.request<SourceControlSyncJobStreamsListBySyncJob>(
      "GET",
      this.streamsPath(params),
      {
        "api-version": params.apiVersion ?? this.apiVersion,
        $filter: params.filter,
      },
      undefined,
      options
    );
  }

  /**
   * `GET .../streams/{streamId}` — retrieve a sync job stream identified by stream id.
   */
  async getStream(
    params: GetStreamParams,
    options: RequestOptions = {}
  ): Promise<SourceControlSyncJobStreamById> {
    return this.request<SourceControlSyncJobStreamById>(
      "GET",
      this.streamPath(params),
      { "api-version": params.apiVersion ?? this.apiVersion },
      undefined,
      options
    );
  }

  private jobPath(params: SyncJobStreamsPathParams): string {
    return (
      `/subscriptions/${encodeSegment(params.subscriptionId, "subscriptionId")}` +
      `/resourceGroups/${encodeSegment(params.resourceGroupName, "resourceGroupName")}` +
      "/providers/Microsoft.Automation/automationAccounts/" +
      `${encodeSegment(params.automationAccountName, "automationAccountName")}` +
      `/sourceControls/${encodeSegment(params.sourceControlName, "sourceControlName")}` +
      `/sourceControlSyncJobs/${encodeSegment(params.sourceControlSyncJobId, "sourceControlSyncJobId")}`
    );
  }

  private streamsPath(params: SyncJobStreamsPathParams): string {
    return `${this.jobPath(params)}/streams`;
  }

  private streamPath(params: GetStreamParams): string {
    return `${this.streamsPath(params)}/${encodeSegment(params.streamId, "streamId")}`;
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
