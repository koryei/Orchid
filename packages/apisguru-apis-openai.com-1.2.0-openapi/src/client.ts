/**
 * Zero-dependency TypeScript SDK for the OpenAI API
 * (`apisguru-apis-openai.com-1.2.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `FormData` and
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
  { method: "POST", path: "/answers", operationId: "createAnswer" },
  { method: "POST", path: "/audio/transcriptions", operationId: "createTranscription" },
  { method: "POST", path: "/audio/translations", operationId: "createTranslation" },
  { method: "POST", path: "/chat/completions", operationId: "createChatCompletion" },
  { method: "POST", path: "/classifications", operationId: "createClassification" },
  { method: "POST", path: "/completions", operationId: "createCompletion" },
  { method: "POST", path: "/edits", operationId: "createEdit" },
  { method: "POST", path: "/embeddings", operationId: "createEmbedding" },
  { method: "GET", path: "/engines", operationId: "listEngines" },
  { method: "GET", path: "/engines/{engine_id}", operationId: "retrieveEngine" },
  { method: "POST", path: "/engines/{engine_id}/search", operationId: "createSearch" },
  { method: "GET", path: "/files", operationId: "listFiles" },
  { method: "POST", path: "/files", operationId: "createFile" },
  { method: "DELETE", path: "/files/{file_id}", operationId: "deleteFile" },
  { method: "GET", path: "/files/{file_id}", operationId: "retrieveFile" },
  { method: "GET", path: "/files/{file_id}/content", operationId: "downloadFile" },
  { method: "GET", path: "/fine-tunes", operationId: "listFineTunes" },
  { method: "POST", path: "/fine-tunes", operationId: "createFineTune" },
  { method: "GET", path: "/fine-tunes/{fine_tune_id}", operationId: "retrieveFineTune" },
  { method: "POST", path: "/fine-tunes/{fine_tune_id}/cancel", operationId: "cancelFineTune" },
  { method: "GET", path: "/fine-tunes/{fine_tune_id}/events", operationId: "listFineTuneEvents" },
  { method: "POST", path: "/images/edits", operationId: "createImageEdit" },
  { method: "POST", path: "/images/generations", operationId: "createImage" },
  { method: "POST", path: "/images/variations", operationId: "createImageVariation" },
  { method: "GET", path: "/models", operationId: "listModels" },
  { method: "DELETE", path: "/models/{model}", operationId: "deleteModel" },
  { method: "GET", path: "/models/{model}", operationId: "retrieveModel" },
  { method: "POST", path: "/moderations", operationId: "createModeration" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Value accepted in a multipart form field. */
export type FormValue = string | number | boolean | Blob;

/** A JSON-shaped request payload. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Multipart payload keyed by form field name. */
export interface FormFields {
  readonly [key: string]: FormValue;
}

/** Constructor options for {@link OpenAIClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization`. */
  apiKey?: string;
  /** Sent as `OpenAI-Organization` when provided. */
  organization?: string;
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
export interface CallOptions {
  readonly signal?: AbortSignal;
}

/** A single generated image reference. */
export interface ImageDatum {
  readonly url?: string;
  readonly b64_json?: string;
}

/** Envelope returned by the image endpoints. */
export interface ImagesResponse {
  readonly created: number;
  readonly data: readonly ImageDatum[];
}

/** A file tracked by the OpenAI file API. */
export interface OpenAIFile {
  readonly id: string;
  readonly object: string;
  readonly bytes: number;
  readonly created_at: number;
  readonly filename: string;
  readonly purpose: string;
  readonly status?: string;
  readonly status_details?: unknown;
}

/** Envelope returned when a resource is deleted. */
export interface DeletedResource {
  readonly id: string;
  readonly object: string;
  readonly deleted: boolean;
}

/** Standard list envelope. */
export interface ListEnvelope<T> {
  readonly object: string;
  readonly data: readonly T[];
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

/** Options accepted by the internal request pipeline. */
interface RequestConfig {
  readonly pathParams?: Record<string, PathValue>;
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly form?: FormFields;
  readonly raw?: boolean;
  readonly signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://api.openai.com/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodeSegment(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f|%5c/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function buildPath(template: string, params: Record<string, PathValue>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeSegment(value);
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Typed client for the OpenAI API.
 *
 * @example
 * const client = new OpenAIClient({ apiKey: process.env.OPENAI_API_KEY });
 * const models = await client.listModels();
 */
export class OpenAIClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly organization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.organization = options.organization;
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
    const resolved = buildPath(path, pathParams);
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

  /** POST /answers */
  createAnswer(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/answers", { body, signal: options.signal });
  }

  /** POST /audio/transcriptions */
  createTranscription(form: FormFields, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/audio/transcriptions", { form, signal: options.signal });
  }

  /** POST /audio/translations */
  createTranslation(form: FormFields, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/audio/translations", { form, signal: options.signal });
  }

  /** POST /chat/completions */
  createChatCompletion(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/chat/completions", { body, signal: options.signal });
  }

  /** POST /classifications */
  createClassification(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/classifications", { body, signal: options.signal });
  }

  /** POST /completions */
  createCompletion(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/completions", { body, signal: options.signal });
  }

  /** POST /edits */
  createEdit(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/edits", { body, signal: options.signal });
  }

  /** POST /embeddings */
  createEmbedding(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/embeddings", { body, signal: options.signal });
  }

  /** GET /engines */
  listEngines(options: CallOptions = {}): Promise<ListEnvelope<JsonObject>> {
    return this.send("GET", "/engines", { signal: options.signal });
  }

  /** GET /engines/{engine_id} */
  retrieveEngine(engineId: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("GET", "/engines/{engine_id}", {
      pathParams: { engine_id: engineId },
      signal: options.signal,
    });
  }

  /** POST /engines/{engine_id}/search */
  createSearch(engineId: string, body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/engines/{engine_id}/search", {
      pathParams: { engine_id: engineId },
      body,
      signal: options.signal,
    });
  }

  /** GET /files */
  listFiles(options: CallOptions = {}): Promise<ListEnvelope<OpenAIFile>> {
    return this.send("GET", "/files", { signal: options.signal });
  }

  /** POST /files */
  createFile(form: FormFields, options: CallOptions = {}): Promise<OpenAIFile> {
    return this.send("POST", "/files", { form, signal: options.signal });
  }

  /** DELETE /files/{file_id} */
  deleteFile(fileId: string, options: CallOptions = {}): Promise<DeletedResource> {
    return this.send("DELETE", "/files/{file_id}", {
      pathParams: { file_id: fileId },
      signal: options.signal,
    });
  }

  /** GET /files/{file_id} */
  retrieveFile(fileId: string, options: CallOptions = {}): Promise<OpenAIFile> {
    return this.send("GET", "/files/{file_id}", {
      pathParams: { file_id: fileId },
      signal: options.signal,
    });
  }

  /** GET /files/{file_id}/content */
  downloadFile(fileId: string, options: CallOptions = {}): Promise<string> {
    return this.send("GET", "/files/{file_id}/content", {
      pathParams: { file_id: fileId },
      raw: true,
      signal: options.signal,
    });
  }

  /** GET /fine-tunes */
  listFineTunes(options: CallOptions = {}): Promise<ListEnvelope<JsonObject>> {
    return this.send("GET", "/fine-tunes", { signal: options.signal });
  }

  /** POST /fine-tunes */
  createFineTune(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/fine-tunes", { body, signal: options.signal });
  }

  /** GET /fine-tunes/{fine_tune_id} */
  retrieveFineTune(fineTuneId: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("GET", "/fine-tunes/{fine_tune_id}", {
      pathParams: { fine_tune_id: fineTuneId },
      signal: options.signal,
    });
  }

  /** POST /fine-tunes/{fine_tune_id}/cancel */
  cancelFineTune(fineTuneId: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/fine-tunes/{fine_tune_id}/cancel", {
      pathParams: { fine_tune_id: fineTuneId },
      signal: options.signal,
    });
  }

  /** GET /fine-tunes/{fine_tune_id}/events */
  listFineTuneEvents(
    fineTuneId: string,
    stream?: boolean,
    options: CallOptions = {}
  ): Promise<ListEnvelope<JsonObject>> {
    return this.send("GET", "/fine-tunes/{fine_tune_id}/events", {
      pathParams: { fine_tune_id: fineTuneId },
      query: { stream },
      signal: options.signal,
    });
  }

  /** POST /images/edits */
  createImageEdit(form: FormFields, options: CallOptions = {}): Promise<ImagesResponse> {
    return this.send("POST", "/images/edits", { form, signal: options.signal });
  }

  /** POST /images/generations */
  createImage(body: JsonObject, options: CallOptions = {}): Promise<ImagesResponse> {
    return this.send("POST", "/images/generations", { body, signal: options.signal });
  }

  /** POST /images/variations */
  createImageVariation(form: FormFields, options: CallOptions = {}): Promise<ImagesResponse> {
    return this.send("POST", "/images/variations", { form, signal: options.signal });
  }

  /** GET /models */
  listModels(options: CallOptions = {}): Promise<ListEnvelope<JsonObject>> {
    return this.send("GET", "/models", { signal: options.signal });
  }

  /** DELETE /models/{model} */
  deleteModel(model: string, options: CallOptions = {}): Promise<DeletedResource> {
    return this.send("DELETE", "/models/{model}", {
      pathParams: { model },
      signal: options.signal,
    });
  }

  /** GET /models/{model} */
  retrieveModel(model: string, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("GET", "/models/{model}", {
      pathParams: { model },
      signal: options.signal,
    });
  }

  /** POST /moderations */
  createModeration(body: JsonObject, options: CallOptions = {}): Promise<JsonObject> {
    return this.send("POST", "/moderations", { body, signal: options.signal });
  }

  private buildHeaders(config: RequestConfig): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(key, sanitizeHeaderValue(value));
    }
    if (this.apiKey !== undefined) {
      headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.apiKey)}`);
    }
    if (this.organization !== undefined) {
      headers.set("OpenAI-Organization", sanitizeHeaderValue(this.organization));
    }
    headers.set("Accept", "application/json");
    if (config.body !== undefined) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private buildBody(config: RequestConfig): BodyInit | undefined {
    if (config.form !== undefined) {
      const form = new FormData();
      for (const [key, value] of Object.entries(config.form)) {
        form.append(key, typeof value === "boolean" || typeof value === "number" ? String(value) : value);
      }
      return form;
    }
    if (config.body !== undefined) {
      return JSON.stringify(config.body);
    }
    return undefined;
  }

  private async send<T>(method: string, path: string, config: RequestConfig): Promise<T> {
    const url = this.buildUrl(path, config.pathParams, config.query);
    const body = this.buildBody(config);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      config.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = this.buildHeaders(config);
        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const text = await response.text();

        if (response.ok) {
          if (config.raw) {
            return text as T;
          }
          if (text.length === 0) {
            return undefined as T;
          }
          try {
            return JSON.parse(text) as T;
          } catch {
            throw new ApiError("Malformed JSON response", response.status, text);
          }
        }

        let parsed: unknown = text;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = text;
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
        config.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new OpenAIClient(options)`. */
export function createClient(options: ClientOptions = {}): OpenAIClient {
  return new OpenAIClient(options);
}
