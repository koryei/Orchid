/**
 * Zero-dependency TypeScript SDK for the VA Forms API
 * (`apisguru-apis-va.gov-forms-0.0.0-openapi`).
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
  { method: "GET", path: "/forms", operationId: "findForms" },
  { method: "GET", path: "/forms/{form_name}", operationId: "findFormByFormName" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Benefit category attached to a form. */
export interface BenefitCategory {
  readonly description?: string | null;
  readonly name?: string | null;
}

/** A single revision recorded in a form's SHA256 history. */
export interface FormVersion {
  readonly revision_on?: string | null;
  readonly sha256?: string | null;
}

/** Attributes shared by index entries and show responses. */
export interface FormAttributesBase {
  readonly benefit_categories?: readonly BenefitCategory[] | null;
  readonly deleted_at?: string | null;
  readonly first_issued_on?: string | null;
  readonly form_details_url?: string | null;
  readonly form_name: string;
  readonly form_tool_intro?: string | null;
  readonly form_tool_url?: string | null;
  readonly form_type?: string | null;
  readonly form_usage?: string | null;
  readonly language?: string | null;
  readonly last_revision_on?: string | null;
  readonly pages?: number | null;
  readonly related_forms?: readonly string[] | null;
  readonly sha256?: string | null;
  readonly title: string;
  readonly url: string;
  readonly va_form_administration?: string | null;
  readonly valid_pdf?: boolean | null;
}

/** Attributes of an entry returned by `GET /forms`. */
export interface FormsIndexAttributes extends FormAttributesBase {
  readonly last_sha256_change?: string | null;
}

/** Attributes of an entry returned by `GET /forms/{form_name}`. */
export interface FormShowAttributes extends FormAttributesBase {
  readonly created_at?: string | null;
  readonly versions?: readonly FormVersion[] | null;
}

/** A listing of available VA forms and their location. */
export interface FormsIndex {
  readonly id: string;
  readonly type: string;
  readonly attributes: FormsIndexAttributes;
}

/** Data for a particular VA form, including form version history. */
export interface FormShow {
  readonly id: string;
  readonly type: string;
  readonly attributes: FormShowAttributes;
}

/** Envelope returned by `GET /forms`. */
export interface FormsIndexResponse {
  readonly data: readonly FormsIndex[];
}

/** Envelope returned by `GET /forms/{form_name}`. */
export interface FormShowResponse {
  readonly data: FormShow;
}

/** Parameters accepted by {@link OrchidClient.findForms}. */
export interface FindFormsParams {
  /** Returns form data based on entered form name or title keyword. */
  query?: string;
}

/** Parameters accepted by {@link OrchidClient.findFormByFormName}. */
export interface FindFormByFormNameParams {
  /** Exact VA form name, including prefixes and hyphens (e.g. `10-10EZ`). */
  form_name: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the production server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `apikey` header. */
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

/** API root taken from the first server of the OpenAPI document. */
export const DEFAULT_BASE_URL = "https://api.va.gov/services/va_forms/v0";

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the VA Forms API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.VA_API_KEY });
 * const forms = await client.findForms({ query: "10-10EZ" });
 */
export class OrchidClient {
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

  /** `GET /forms` — index of all VA forms, optionally filtered by query. */
  async findForms(params: FindFormsParams = {}, options: RequestOptions = {}): Promise<FormsIndexResponse> {
    return this.request<FormsIndexResponse>("GET", "/forms", { query: params.query }, options);
  }

  /** `GET /forms/{form_name}` — one form plus its full revision history. */
  async findFormByFormName(
    params: FindFormByFormNameParams,
    options: RequestOptions = {}
  ): Promise<FormShowResponse> {
    const formName = params.form_name;
    if (formName.length === 0) {
      throw new Error("form_name is required");
    }
    const path = `/forms/${encodeURIComponent(formName)}`;
    return this.request<FormShowResponse>("GET", path, {}, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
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
        if (this.apiKey !== undefined) {
          headers.set("apikey", sanitizeHeaderValue(this.apiKey));
        }

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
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
