/**
 * Zero-dependency TypeScript SDK for the NLPCloud spaCy (`en_core_web_sm`)
 * API (`apisguru-apis-nlpcloud.io-1.0.0-openapi`).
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
  { method: "GET", path: "/v1/en_core_web_sm/", operationId: "read_root_v1_en_core_web_sm__get" },
  {
    method: "POST",
    path: "/v1/en_core_web_sm/dependencies",
    operationId: "read_dependencies_v1_en_core_web_sm_dependencies_post",
  },
  {
    method: "POST",
    path: "/v1/en_core_web_sm/entities",
    operationId: "read_entities_v1_en_core_web_sm_entities_post",
  },
  {
    method: "POST",
    path: "/v1/en_core_web_sm/sentence-dependencies",
    operationId: "read_sentence_dependencies_v1_en_core_web_sm_sentence_dependencies_post",
  },
  {
    method: "GET",
    path: "/v1/en_core_web_sm/version",
    operationId: "read_version_v1_en_core_web_sm_version_get",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Request body accepted by the spaCy analysis endpoints. */
export interface UserRequestIn {
  readonly text: string;
}

/** A token with its part-of-speech tag. */
export interface Word {
  readonly text: string;
  readonly tag: string;
}

/** A labelled dependency arc between two token offsets. */
export interface Arc {
  readonly start: number;
  readonly end: number;
  readonly label: string;
  readonly text: string;
  readonly dir: string;
}

/** Token/dependency analysis of a text. */
export interface DependenciesOut {
  readonly words: readonly Word[];
  readonly arcs: readonly Arc[];
}

/** One named entity span. */
export interface EntityOut {
  readonly start: number;
  readonly end: number;
  readonly type: string;
  readonly text: string;
}

/** Named-entity analysis of a text. */
export interface EntitiesOut {
  readonly entities: readonly EntityOut[];
}

/** Dependency analysis of a single sentence. */
export interface SentenceDependencyOut {
  readonly sentence: string;
  readonly dependencies: DependenciesOut;
}

/** Sentence-split dependency analysis of a text. */
export interface SentenceDependenciesOut {
  readonly sentence_dependencies: readonly SentenceDependencyOut[];
}

/** Model version information. */
export interface VersionOut {
  readonly spacy: string;
}

/** One field-level validation failure returned with HTTP 422. */
export interface ValidationError {
  readonly loc: readonly string[];
  readonly msg: string;
  readonly type: string;
}

/** Validation-error envelope returned with HTTP 422. */
export interface HTTPValidationError {
  readonly detail?: readonly ValidationError[];
}

/** Constructor options for {@link NlpCloudClient}. */
export interface ClientOptions {
  /** API root, defaults to the documented NLPCloud origin. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  apiKey?: string;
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

const DEFAULT_BASE_URL = "https://api.nlpcloud.io";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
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

/**
 * Typed client for the NLPCloud spaCy API.
 *
 * @example
 * const client = new NlpCloudClient({ apiKey: process.env.NLPCLOUD_TOKEN });
 * const entities = await client.readEntities({ text: "Paris is in France." });
 */
export class NlpCloudClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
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

  /** `GET /v1/en_core_web_sm/` — read the model root. */
  async readRoot(options: RequestOptions = {}): Promise<unknown> {
    return this.request<unknown>("GET", "/v1/en_core_web_sm/", {}, undefined, options);
  }

  /** `POST /v1/en_core_web_sm/dependencies` — token/dependency analysis of a text. */
  async readDependencies(
    body: UserRequestIn,
    options: RequestOptions = {}
  ): Promise<DependenciesOut> {
    return this.request<DependenciesOut>(
      "POST",
      "/v1/en_core_web_sm/dependencies",
      {},
      undefined,
      options,
      body
    );
  }

  /** `POST /v1/en_core_web_sm/entities` — named-entity recognition over a text. */
  async readEntities(body: UserRequestIn, options: RequestOptions = {}): Promise<EntitiesOut> {
    return this.request<EntitiesOut>(
      "POST",
      "/v1/en_core_web_sm/entities",
      {},
      undefined,
      options,
      body
    );
  }

  /** `POST /v1/en_core_web_sm/sentence-dependencies` — per-sentence dependency analysis. */
  async readSentenceDependencies(
    body: UserRequestIn,
    options: RequestOptions = {}
  ): Promise<SentenceDependenciesOut> {
    return this.request<SentenceDependenciesOut>(
      "POST",
      "/v1/en_core_web_sm/sentence-dependencies",
      {},
      undefined,
      options,
      body
    );
  }

  /** `GET /v1/en_core_web_sm/version` — spaCy version powering the model. */
  async readVersion(options: RequestOptions = {}): Promise<VersionOut> {
    return this.request<VersionOut>(
      "GET",
      "/v1/en_core_web_sm/version",
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions,
    body?: unknown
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
        headers.set("Accept", "application/json");
        if (this.apiKey !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
        }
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

/** Convenience factory mirroring `new NlpCloudClient(options)`. */
export function createClient(options: ClientOptions = {}): NlpCloudClient {
  return new NlpCloudClient(options);
}
