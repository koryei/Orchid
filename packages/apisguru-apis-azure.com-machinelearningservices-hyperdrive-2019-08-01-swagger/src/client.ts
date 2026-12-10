/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning HyperDrive REST API
 * (`apisguru-apis-azure.com-machinelearningservices-hyperdrive-2019-08-01-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`
 * and a hand-rolled `multipart/form-data` encoder.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/hyperdrive/v1.0/{armScope}/runs", operationId: "HyperDrive_CreateExperiment" },
  { method: "POST", path: "/hyperdrive/v1.0/{armScope}/runs/{runId}/cancel", operationId: "HyperDrive_CancelExperiment" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Sampling method used to explore the hyperparameter space. */
export type GeneratorName = "RANDOM" | "GRID" | "BAYESIANOPTIMIZATION";

/** Early-termination policy discriminator. */
export type PolicyName = "Default" | "Bandit" | "MedianStopping" | "TruncationSelection";

/** Goal applied to the primary metric. */
export type PrimaryMetricGoal = "MAXIMIZE" | "MINIMIZE";

/** Hyperparameter space and sampling configuration. */
export interface GeneratorConfig {
  readonly name: GeneratorName;
  readonly parameter_space: Record<string, readonly unknown[]>;
}

/** Early-termination policy configuration. */
export interface HyperDrivePolicyConfig {
  readonly name: PolicyName;
  readonly properties?: Record<string, unknown>;
}

/** Primary metric to optimize together with its optimization goal. */
export interface PrimaryMetricConfig {
  readonly goal: PrimaryMetricGoal;
  readonly name: string;
}

/** Fields shared by the create request and the experiment response. */
export interface HyperDriveExperimentBase {
  readonly description?: string | null;
  readonly generator_config: GeneratorConfig;
  readonly max_concurrent_jobs?: number;
  readonly max_duration_minutes?: number;
  readonly max_total_jobs?: number;
  readonly name: string;
  readonly platform: "AML";
  readonly platform_config: Record<string, unknown>;
  readonly policy_config: HyperDrivePolicyConfig;
  readonly primary_metric_config: PrimaryMetricConfig;
  readonly study_id?: number | null;
}

/** Request payload for `POST /hyperdrive/v1.0/{armScope}/runs`. */
export interface HyperDriveCreateExperiment extends HyperDriveExperimentBase {
  readonly user: string;
}

/** HyperDrive experiment as returned by the service. */
export interface HyperDriveExperiment extends HyperDriveExperimentBase {
  readonly all_jobs_generated: boolean;
  readonly cancellation_requested: boolean;
  readonly created: string;
  readonly created_by_user_id: number;
  readonly experiment_id: string;
  readonly experiment_uri?: string;
  readonly hyperdrive_run_id: string;
  readonly modified: string;
  readonly status: string;
  readonly study_uri?: string;
}

/** Successful response of the create operation. */
export interface HyperDriveExperimentResponse {
  readonly code: number;
  readonly result: HyperDriveExperiment;
}

/** Successful response of the cancel operation. */
export interface HyperDriveCancelExperimentResponse {
  readonly code: number;
  readonly result: string;
}

/** Error envelope returned for any failing operation. */
export interface HyperDriveErrorResponse {
  readonly code: number;
  readonly message: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server declared by the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Supplies a bearer token for the `azure_auth` OAuth2 security scheme. */
  getToken?: () => Promise<string | undefined> | string | undefined;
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
  readonly signal?: AbortSignal;
}

/** Parameters accepted by {@link OrchidClient.createExperiment}. */
export interface CreateExperimentParams {
  /** ARM scope: `subscriptions/{id}/resourceGroups/{rg}/providers/Microsoft.MachineLearningServices/workspaces/{ws}/experiments/{exp}`. */
  readonly armScope: string;
  /** The experiment configuration, either as JSON text or as a typed object. */
  readonly config: HyperDriveCreateExperiment | string;
}

/** Parameters accepted by {@link OrchidClient.cancelExperiment}. */
export interface CancelExperimentParams {
  /** ARM scope of the experiment that owns the run. */
  readonly armScope: string;
  /** HyperDrive run identifier to cancel. */
  readonly runId: string;
  /** Optional host of the run history service. */
  readonly runHistoryHost?: string;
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

const DEFAULT_BASE_URL = "https://azure.local";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const MAX_RETRY_AFTER_MS = 2_000;

let boundaryCounter = 0;

function nextBoundary(): string {
  boundaryCounter += 1;
  return `----OrchidHyperDriveBoundary${boundaryCounter}`;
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

function encodePathSegment(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

/**
 * Encodes an ARM scope while preserving its `/` separators
 * (`x-ms-skip-url-encoding: true` in the OpenAPI document). Every segment is
 * still validated against traversal attempts.
 */
function encodeArmScope(value: string): string {
  if (value.length === 0) {
    throw new Error("Empty armScope");
  }
  const segments = value.split("/");
  const encoded = segments.map((segment) => {
    if (segment.length === 0) {
      throw new Error("Empty armScope segment");
    }
    if (segment === "." || segment === ".." || segment.includes("\\")) {
      throw new Error(`Unsafe armScope segment: ${segment}`);
    }
    return encodeURIComponent(segment);
  });
  return encoded.join("/");
}

interface MultipartPart {
  readonly name: string;
  readonly filename?: string;
  readonly contentType?: string;
  readonly value: string;
}

function buildMultipartBody(boundary: string, part: MultipartPart): string {
  const disposition = part.filename
    ? `form-data; name="${part.name}"; filename="${part.filename}"`
    : `form-data; name="${part.name}"`;
  const contentType = part.contentType ? `Content-Type: ${part.contentType}\r\n` : "";
  return `--${boundary}\r\nContent-Disposition: ${disposition}\r\n${contentType}\r\n${part.value}\r\n--${boundary}--\r\n`;
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError(`Malformed JSON response (${status})`, status, text);
    }
    return text;
  }
}

function retryDelay(response: Response, attempt: number, baseDelayMs: number): number {
  const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
  if (Number.isFinite(retryAfter) && retryAfter > 0) {
    return Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Typed client for the HyperDrive REST API.
 *
 * @example
 * const client = new OrchidClient({ getToken: () => process.env.TOKEN });
 * await client.cancelExperiment({ armScope, runId: "demorun_1558388311" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly getToken: (() => Promise<string | undefined> | string | undefined) | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.getToken = options.getToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    return url;
  }

  /** `POST /hyperdrive/v1.0/{armScope}/runs` — create a HyperDrive experiment. */
  async createExperiment(
    params: CreateExperimentParams,
    options: RequestOptions = {}
  ): Promise<HyperDriveExperimentResponse> {
    const armScope = encodeArmScope(params.armScope);
    const configText = typeof params.config === "string" ? params.config : JSON.stringify(params.config);
    const boundary = nextBoundary();
    const body = buildMultipartBody(boundary, {
      name: "config",
      filename: "config.json",
      contentType: "application/json",
      value: configText,
    });
    return this.request<HyperDriveExperimentResponse>(
      "POST",
      `/hyperdrive/v1.0/${armScope}/runs`,
      {
        headers: {
          Accept: "application/json",
          "Content-Type": `multipart/form-data; boundary=${boundary}`,
        },
        body,
      },
      options
    );
  }

  /** `POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel` — cancel a HyperDrive experiment. */
  async cancelExperiment(
    params: CancelExperimentParams,
    options: RequestOptions = {}
  ): Promise<HyperDriveCancelExperimentResponse> {
    const armScope = encodeArmScope(params.armScope);
    const runId = encodePathSegment(params.runId);
    const headers: Record<string, string> = { Accept: "application/json" };
    if (params.runHistoryHost !== undefined) {
      headers["RunHistoryHost"] = params.runHistoryHost;
    }
    return this.request<HyperDriveCancelExperimentResponse>(
      "POST",
      `/hyperdrive/v1.0/${armScope}/runs/${runId}/cancel`,
      { headers },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    init: { headers?: Record<string, string>; body?: string },
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) {
          controller.abort();
        } else {
          options.signal.addEventListener("abort", forwardAbort, { once: true });
        }
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        for (const [key, value] of Object.entries(init.headers ?? {})) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        const token = await this.getToken?.();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: init.body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(retryDelay(response, attempt, this.baseDelayMs));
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
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
