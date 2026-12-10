/**
 * Zero-dependency TypeScript SDK for the Azure Machine Learning HyperDrive
 * REST API (`apisguru-apis-azure.com-machinelearningservices-hyperdrive-2019-09-30-swagger`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `FormData`
 * and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the HyperDrive OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: "/hyperdrive/v1.0/{armScope}/runs",
    operationId: "HyperparameterTuning_CreateExperiment",
  },
  {
    method: "POST",
    path: "/hyperdrive/v1.0/{armScope}/runs/{runId}/cancel",
    operationId: "HyperparameterTuning_CancelExperiment",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Early-termination policy base (discriminated by `name`). */
export interface HyperDrivePolicyConfigBase {
  readonly name: string;
}

/** Hyperparameter sampling configuration. */
export interface HyperDriveGeneratorConfig {
  readonly name: "RANDOM" | "GRID" | "BAYESIANOPTIMIZATION" | string;
  readonly parameter_space: Record<string, readonly unknown[]>;
}

/** Primary metric name plus the optimization goal. */
export interface HyperDrivePrimaryMetricConfig {
  readonly goal: "MAXIMIZE" | "MINIMIZE" | string;
  readonly name: string;
}

/** Fields shared by the create request and the experiment response. */
export interface HyperDriveExperimentBase {
  readonly description?: string | null;
  readonly generator_config: HyperDriveGeneratorConfig;
  readonly max_concurrent_jobs?: number;
  readonly max_duration_minutes?: number;
  readonly max_total_jobs?: number;
  readonly name: string;
  readonly platform: "AML" | string;
  readonly platform_config: Record<string, unknown>;
  readonly policy_config: HyperDrivePolicyConfigBase;
  readonly primary_metric_config: HyperDrivePrimaryMetricConfig;
  readonly study_id?: number | null;
}

/** Request payload for `POST .../runs`. */
export interface HyperDriveCreateExperiment extends HyperDriveExperimentBase {
  readonly user: string;
}

/** HyperDrive run as returned by the service. */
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

/** Successful response of `POST .../runs`. */
export interface HyperDriveExperimentResponse {
  readonly code: number;
  readonly result: HyperDriveExperiment;
}

/** Successful response of `POST .../runs/{runId}/cancel`. */
export interface HyperDriveCancelExperimentResponse {
  readonly code: number;
  readonly result: string;
}

/** Error envelope returned by the service for non-2xx responses. */
export interface HyperDriveErrorResponse {
  readonly code: number;
  readonly message: string;
}

/** The configuration file sent as the multipart `config` part. */
export type ExperimentConfigPart = string | Blob | Uint8Array;

/** Parameters accepted by {@link HyperDriveClient.createExperiment}. */
export interface CreateExperimentParams {
  /** ARM scope, e.g. `subscriptions/{id}/resourceGroups/{rg}/providers/...`. */
  readonly armScope: string;
  /** JSON-serialized `HyperDriveCreateExperiment` document. */
  readonly config: ExperimentConfigPart;
  /** Optional filename reported in the multipart part (default `config.json`). */
  readonly configFileName?: string;
}

/** Parameters accepted by {@link HyperDriveClient.cancelExperiment}. */
export interface CancelExperimentParams {
  /** ARM scope, same format as for experiment creation. */
  readonly armScope: string;
  /** HyperDrive run id to cancel. */
  readonly runId: string;
  /** Optional `RunHistoryHost` header value. */
  readonly runHistoryHost?: string;
}

/** Constructor options for {@link HyperDriveClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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
  readonly signal?: AbortSignal;
  readonly headers?: Record<string, string>;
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

/** Encode a path-template value, preserving `/` for ARM scopes. */
function encodeScope(value: string): string {
  return value
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return key === "armScope" ? encodeScope(value) : encodeURIComponent(value);
  });
}

function toConfigBlob(config: ExperimentConfigPart): Blob {
  if (typeof config === "string" || config instanceof Blob) {
    return new Blob([config], { type: "application/json" });
  }
  const bytes = new Uint8Array(config.length);
  bytes.set(config);
  return new Blob([bytes], { type: "application/json" });
}

/**
 * Typed client for the Azure ML HyperDrive API.
 *
 * @example
 * const client = new HyperDriveClient({ baseUrl: "https://azure.local" });
 * const created = await client.createExperiment({ armScope, config: JSON.stringify(payload) });
 */
export class HyperDriveClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    if (relative.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /hyperdrive/v1.0/{armScope}/runs` — create a HyperDrive experiment. */
  async createExperiment(
    params: CreateExperimentParams,
    options: RequestOptions = {}
  ): Promise<HyperDriveExperimentResponse> {
    const path = fillPath("/hyperdrive/v1.0/{armScope}/runs", { armScope: params.armScope });
    const form = new FormData();
    form.append("config", toConfigBlob(params.config), params.configFileName ?? "config.json");
    return this.request<HyperDriveExperimentResponse>("POST", path, options, form);
  }

  /** `POST /hyperdrive/v1.0/{armScope}/runs/{runId}/cancel` — cancel a HyperDrive experiment. */
  async cancelExperiment(
    params: CancelExperimentParams,
    options: RequestOptions = {}
  ): Promise<HyperDriveCancelExperimentResponse> {
    const path = fillPath("/hyperdrive/v1.0/{armScope}/runs/{runId}/cancel", {
      armScope: params.armScope,
      runId: params.runId,
    });
    const headers: Record<string, string> = { ...options.headers };
    if (params.runHistoryHost !== undefined) {
      headers["RunHistoryHost"] = params.runHistoryHost;
    }
    return this.request<HyperDriveCancelExperimentResponse>("POST", path, { ...options, headers });
  }

  private async request<T>(
    method: string,
    path: string,
    options: RequestOptions,
    body?: FormData
  ): Promise<T> {
    const url = this.buildUrl(path);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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

/** Convenience factory mirroring `new HyperDriveClient(options)`. */
export function createClient(options: ClientOptions = {}): HyperDriveClient {
  return new HyperDriveClient(options);
}
