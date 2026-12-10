/**
 * Zero-dependency TypeScript SDK for the Cloud Datastore Admin API (v1beta1).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController.
 */

/** Loose JSON object shape used for free-form Google API payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link DatastoreAdminClient}. */
export interface DatastoreAdminClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class DatastoreApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "DatastoreApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_BASE_URL = "https://datastore.googleapis.com";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? 0 : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Identifies a subset of entities in a project. */
export interface GoogleDatastoreAdminV1beta1EntityFilter extends JsonObject {
  kinds?: string[];
  namespaceIds?: string[];
}

/** Measures the progress of a particular metric. */
export interface GoogleDatastoreAdminV1beta1Progress extends JsonObject {
  workCompleted?: string;
  workEstimated?: string;
}

/** Request body for `projects.export`. */
export interface GoogleDatastoreAdminV1beta1ExportEntitiesRequest extends JsonObject {
  entityFilter?: GoogleDatastoreAdminV1beta1EntityFilter;
  labels?: Record<string, string>;
  outputUrlPrefix?: string;
}

/** Request body for `projects.import`. */
export interface GoogleDatastoreAdminV1beta1ImportEntitiesRequest extends JsonObject {
  entityFilter?: GoogleDatastoreAdminV1beta1EntityFilter;
  inputUrl?: string;
  labels?: Record<string, string>;
}

/** The `Status` error model used by Google APIs. */
export interface Status extends JsonObject {
  code?: number;
  details?: JsonObject[];
  message?: string;
}

/** A long-running operation returned by the admin endpoints. */
export interface GoogleLongrunningOperation extends JsonObject {
  done?: boolean;
  error?: Status;
  metadata?: JsonObject;
  name?: string;
  response?: JsonObject;
}

/** Path parameters shared by every admin endpoint. */
export interface ProjectPathParams {
  projectId: string;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/v1beta1/projects/{projectId}:export",
    operationId: "datastore.projects.export",
  },
  {
    method: "POST",
    path: "/v1beta1/projects/{projectId}:import",
    operationId: "datastore.projects.import",
  },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

/** Substitutes `{name}` placeholders in an OpenAPI path template. */
export function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Client for the Cloud Datastore Admin API v1beta1.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a one-liner.
 */
export class DatastoreAdminClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: DatastoreAdminClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a path (already containing no placeholders) against the base URL. */
  buildUrl(path: string): string {
    const base = new URL(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.origin}${base.pathname.replace(/\/+$/, "")}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("Refusing to send a request to a foreign origin");
    }
    return url.toString();
  }

  private async request<T>(
    method: string,
    path: string,
    body: JsonObject | undefined,
    options?: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new DatastoreApiError(
          `HTTP ${response.status} for ${method} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof DatastoreApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /**
   * Exports a copy of all or a subset of entities to another storage system.
   *
   * `POST /v1beta1/projects/{projectId}:export`
   */
  exportEntities(
    params: ProjectPathParams,
    body: GoogleDatastoreAdminV1beta1ExportEntitiesRequest = {},
    options?: RequestOptions
  ): Promise<GoogleLongrunningOperation> {
    const path = fillPath("/v1beta1/projects/{projectId}:export", { projectId: params.projectId });
    return this.request<GoogleLongrunningOperation>("POST", path, body, options);
  }

  /**
   * Imports entities into Cloud Datastore, overwriting entities with the same key.
   *
   * `POST /v1beta1/projects/{projectId}:import`
   */
  importEntities(
    params: ProjectPathParams,
    body: GoogleDatastoreAdminV1beta1ImportEntitiesRequest = {},
    options?: RequestOptions
  ): Promise<GoogleLongrunningOperation> {
    const path = fillPath("/v1beta1/projects/{projectId}:import", { projectId: params.projectId });
    return this.request<GoogleLongrunningOperation>("POST", path, body, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: DatastoreAdminClientConfig = {}): DatastoreAdminClient {
  return new DatastoreAdminClient(config);
}
