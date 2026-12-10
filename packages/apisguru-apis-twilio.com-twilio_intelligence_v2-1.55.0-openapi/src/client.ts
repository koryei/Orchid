/**
 * Zero-dependency TypeScript SDK for the Twilio Intelligence API (v2).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  CreateServiceParams,
  CreateTranscriptParams,
  FetchMediaParams,
  FetchOperatorResultParams,
  ListOperatorResultParams,
  ListSentenceParams,
  ListServiceParams,
  ListTranscriptParams,
  OperatorResult,
  OperatorResultList,
  SentenceList,
  Service,
  ServiceList,
  Transcript,
  TranscriptList,
  TranscriptMedia,
  UpdateServiceParams,
} from "./types";

/** Default API origin for the Twilio Intelligence service. */
export const DEFAULT_BASE_URL = "https://intelligence.twilio.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Credentials used for HTTP basic auth, or a provider for them. */
export type AuthToken =
  | { username: string; password: string }
  | (() => { username: string; password: string } | Promise<{ username: string; password: string }>);

/** Configuration for {@link IntelligenceClient}. */
export interface IntelligenceClientConfig {
  /** API origin, defaults to {@link DEFAULT_BASE_URL}. */
  baseUrl?: string;
  /** HTTP basic auth credentials (`AccountSid` / `AuthToken`) or a provider. */
  auth?: AuthToken;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx/network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

const EP_LIST_SERVICE: EndpointSpec = {
  method: "GET",
  path: "/v2/Services",
  operationId: "ListService",
};

const EP_CREATE_SERVICE: EndpointSpec = {
  method: "POST",
  path: "/v2/Services",
  operationId: "CreateService",
};

const EP_DELETE_SERVICE: EndpointSpec = {
  method: "DELETE",
  path: "/v2/Services/{Sid}",
  operationId: "DeleteService",
};

const EP_FETCH_SERVICE: EndpointSpec = {
  method: "GET",
  path: "/v2/Services/{Sid}",
  operationId: "FetchService",
};

const EP_UPDATE_SERVICE: EndpointSpec = {
  method: "POST",
  path: "/v2/Services/{Sid}",
  operationId: "UpdateService",
};

const EP_LIST_TRANSCRIPT: EndpointSpec = {
  method: "GET",
  path: "/v2/Transcripts",
  operationId: "ListTranscript",
};

const EP_CREATE_TRANSCRIPT: EndpointSpec = {
  method: "POST",
  path: "/v2/Transcripts",
  operationId: "CreateTranscript",
};

const EP_DELETE_TRANSCRIPT: EndpointSpec = {
  method: "DELETE",
  path: "/v2/Transcripts/{Sid}",
  operationId: "DeleteTranscript",
};

const EP_FETCH_TRANSCRIPT: EndpointSpec = {
  method: "GET",
  path: "/v2/Transcripts/{Sid}",
  operationId: "FetchTranscript",
};

const EP_FETCH_MEDIA: EndpointSpec = {
  method: "GET",
  path: "/v2/Transcripts/{Sid}/Media",
  operationId: "FetchMedia",
};

const EP_LIST_OPERATOR_RESULT: EndpointSpec = {
  method: "GET",
  path: "/v2/Transcripts/{TranscriptSid}/OperatorResults",
  operationId: "ListOperatorResult",
};

const EP_FETCH_OPERATOR_RESULT: EndpointSpec = {
  method: "GET",
  path: "/v2/Transcripts/{TranscriptSid}/OperatorResults/{OperatorSid}",
  operationId: "FetchOperatorResult",
};

const EP_LIST_SENTENCE: EndpointSpec = {
  method: "GET",
  path: "/v2/Transcripts/{TranscriptSid}/Sentences",
  operationId: "ListSentence",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_LIST_SERVICE,
  EP_CREATE_SERVICE,
  EP_DELETE_SERVICE,
  EP_FETCH_SERVICE,
  EP_UPDATE_SERVICE,
  EP_LIST_TRANSCRIPT,
  EP_CREATE_TRANSCRIPT,
  EP_DELETE_TRANSCRIPT,
  EP_FETCH_TRANSCRIPT,
  EP_FETCH_MEDIA,
  EP_LIST_OPERATOR_RESULT,
  EP_FETCH_OPERATOR_RESULT,
  EP_LIST_SENTENCE,
];

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

type PathParams = Record<string, string | number | boolean>;
type QueryParams = Record<string, string | number | boolean | undefined>;

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function encodePathSegment(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.includes("/") || raw.includes("\\") || raw.includes("..")) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

function toFormBody(input: Record<string, unknown>): string {
  const form = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    if (typeof value === "object") {
      form.set(key, JSON.stringify(value));
    } else {
      form.set(key, String(value));
    }
  }
  return form.toString();
}

function extractErrorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object" && "message" in body) {
    const message = (body as { message?: unknown }).message;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return undefined;
}

function base64(input: string): string {
  if (typeof btoa === "function") {
    return btoa(input);
  }
  const buffer = (globalThis as { Buffer?: { from(v: string): { toString(enc: string): string } } }).Buffer;
  if (buffer) {
    return buffer.from(input).toString("base64");
  }
  throw new Error("No base64 encoder available in this environment");
}

/** Client for the Twilio Intelligence API. */
export class IntelligenceClient {
  readonly baseUrl: string;
  private readonly config: IntelligenceClientConfig;

  constructor(config: IntelligenceClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private async authHeader(): Promise<string | undefined> {
    const auth = this.config.auth;
    if (!auth) return undefined;
    const credentials = typeof auth === "function" ? await auth() : auth;
    return `Basic ${base64(`${credentials.username}:${credentials.password}`)}`;
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams?: PathParams,
    query?: QueryParams,
  ): string {
    const origin = new URL(this.baseUrl);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const url = new URL(`${this.baseUrl}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
    return url.toString();
  }

  /** Execute a single OpenAPI operation with retry, timeout and JSON handling. */
  async request<T>(
    endpoint: EndpointSpec,
    options: RequestOptions & {
      form?: Record<string, unknown>;
      pathParams?: PathParams;
      query?: QueryParams;
    } = {},
  ): Promise<T> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const url = this.buildUrl(endpoint, options.pathParams, options.query);
    const payload = options.form === undefined ? undefined : toFormBody(options.form);

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const auth = await this.authHeader();
      if (auth) headers.set("Authorization", sanitizeHeaderValue(auth));
      if (payload !== undefined) headers.set("Content-Type", "application/x-www-form-urlencoded");

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = extractErrorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Retrieves a list of all Services for an account. */
  listService(params: ListServiceParams = {}, options?: RequestOptions): Promise<ServiceList> {
    return this.request<ServiceList>(EP_LIST_SERVICE, { ...options, query: { ...params } });
  }

  /** Create a new Service for the given Account. */
  createService(params: CreateServiceParams, options?: RequestOptions): Promise<Service> {
    return this.request<Service>(EP_CREATE_SERVICE, { ...options, form: { ...params } });
  }

  /** Delete a specific Service. */
  deleteService(sid: string, options?: RequestOptions): Promise<void> {
    return this.request<void>(EP_DELETE_SERVICE, { ...options, pathParams: { Sid: sid } });
  }

  /** Fetch a specific Service. */
  fetchService(sid: string, options?: RequestOptions): Promise<Service> {
    return this.request<Service>(EP_FETCH_SERVICE, { ...options, pathParams: { Sid: sid } });
  }

  /** Update a specific Service. */
  updateService(
    sid: string,
    params: UpdateServiceParams = {},
    options?: RequestOptions,
  ): Promise<Service> {
    return this.request<Service>(EP_UPDATE_SERVICE, {
      ...options,
      pathParams: { Sid: sid },
      form: { ...params },
    });
  }

  /** Retrieve a list of Transcripts for a given service. */
  listTranscript(
    params: ListTranscriptParams = {},
    options?: RequestOptions,
  ): Promise<TranscriptList> {
    return this.request<TranscriptList>(EP_LIST_TRANSCRIPT, { ...options, query: { ...params } });
  }

  /** Create a new Transcript for the service. */
  createTranscript(params: CreateTranscriptParams, options?: RequestOptions): Promise<Transcript> {
    return this.request<Transcript>(EP_CREATE_TRANSCRIPT, { ...options, form: { ...params } });
  }

  /** Delete a specific Transcript. */
  deleteTranscript(sid: string, options?: RequestOptions): Promise<void> {
    return this.request<void>(EP_DELETE_TRANSCRIPT, { ...options, pathParams: { Sid: sid } });
  }

  /** Fetch a specific Transcript. */
  fetchTranscript(sid: string, options?: RequestOptions): Promise<Transcript> {
    return this.request<Transcript>(EP_FETCH_TRANSCRIPT, { ...options, pathParams: { Sid: sid } });
  }

  /** Get download URLs for media if possible. */
  fetchMedia(
    sid: string,
    params: FetchMediaParams = {},
    options?: RequestOptions,
  ): Promise<TranscriptMedia> {
    return this.request<TranscriptMedia>(EP_FETCH_MEDIA, {
      ...options,
      pathParams: { Sid: sid },
      query: { ...params },
    });
  }

  /** Retrieve a list of Operator Results for the given Transcript. */
  listOperatorResult(
    transcriptSid: string,
    params: ListOperatorResultParams = {},
    options?: RequestOptions,
  ): Promise<OperatorResultList> {
    return this.request<OperatorResultList>(EP_LIST_OPERATOR_RESULT, {
      ...options,
      pathParams: { TranscriptSid: transcriptSid },
      query: { ...params },
    });
  }

  /** Fetch a specific Operator Result for the given Transcript. */
  fetchOperatorResult(
    transcriptSid: string,
    operatorSid: string,
    params: FetchOperatorResultParams = {},
    options?: RequestOptions,
  ): Promise<OperatorResult> {
    return this.request<OperatorResult>(EP_FETCH_OPERATOR_RESULT, {
      ...options,
      pathParams: { TranscriptSid: transcriptSid, OperatorSid: operatorSid },
      query: { ...params },
    });
  }

  /** Get all Transcript Sentences by TranscriptSid. */
  listSentence(
    transcriptSid: string,
    params: ListSentenceParams = {},
    options?: RequestOptions,
  ): Promise<SentenceList> {
    return this.request<SentenceList>(EP_LIST_SENTENCE, {
      ...options,
      pathParams: { TranscriptSid: transcriptSid },
      query: { ...params },
    });
  }
}

/** Create an {@link IntelligenceClient}. */
export function createClient(config: IntelligenceClientConfig = {}): IntelligenceClient {
  return new IntelligenceClient(config);
}
