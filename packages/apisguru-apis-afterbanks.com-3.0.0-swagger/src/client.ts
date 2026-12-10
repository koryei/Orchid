/**
 * Zero-dependency TypeScript SDK for the Afterbanks API
 * (`apisguru-apis-afterbanks.com-3.0.0-swagger`).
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
  { method: "GET", path: "/forms", operationId: "get_forms" },
  { method: "POST", path: "/me", operationId: "post_me" },
  { method: "POST", path: "/serviceV3", operationId: "post_serviceV3" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Login form description of one supported bank. */
export interface Form {
  readonly business?: boolean;
  readonly country_code?: string;
  readonly documentType?: string;
  readonly fullname?: string;
  readonly image?: string;
  readonly pass?: string;
  readonly pass2?: string;
  readonly pass2desc?: string;
  readonly pass2type?: string;
  readonly passdesc?: string;
  readonly passtype?: string;
  readonly service?: string;
  readonly swift?: string;
  readonly user?: string;
  readonly userdesc?: string;
  readonly usertype?: string;
}

/** Licence usage information. */
export interface LicenseInfo {
  readonly date_renewal?: string;
  readonly remaining_calls?: number;
}

/** One bank movement. */
export interface Transaction {
  readonly amount?: number;
  readonly balance?: number;
  readonly categoryId?: number;
  readonly date?: string;
  readonly date2?: string;
  readonly description?: string;
  readonly transactionId?: string;
}

/** One bank product with its movements. */
export interface BankProduct {
  readonly arranged_balance?: number;
  readonly balance?: number;
  readonly balance_credit_granted?: number;
  readonly balance_value?: number;
  readonly countable_balance?: number;
  readonly currency?: string;
  readonly description?: string;
  readonly product?: string;
  readonly transactions?: readonly Transaction[];
  readonly type?: string;
}

/** Query parameters of `GET /forms`. */
export interface FormsParams {
  /** ISO 3166-1 alpha-2 country code, e.g. `ES`. */
  countryCode?: string;
}

/** Query parameters of `POST /me`. */
export interface MeParams {
  /** Licence identifying the client; falls back to the client-level key. */
  servicekey?: string;
}

/** Query parameters of `POST /serviceV3`. */
export interface ServiceV3Params {
  /** Licence identifying the client; falls back to the client-level key. */
  servicekey?: string;
  /** Unique bank identifier (required by the API). */
  service: string;
  /** Document type index of the bank login form (0 to 4). */
  documentType?: number;
  /** Bank user name (required by the API). */
  user: string;
  /** Bank password (required by the API). */
  pass: string;
  /** Second bank password when the bank requires it. */
  pass2?: string;
  /** Comma separated product names; empty on the first call. */
  products?: string;
  /** Start date of the movements in `dd-mm-aaaa` format (required by the API). */
  startdate: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional licence key sent as the `servicekey` query parameter. */
  servicekey?: string;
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

const DEFAULT_BASE_URL = "https://www.afterbanks.com";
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

/**
 * Typed client for the Afterbanks API.
 *
 * @example
 * const client = new OrchidClient({ servicekey: process.env.AFTERBANKS_KEY });
 * const banks = await client.getForms({ countryCode: "ES" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly servicekey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.servicekey = options.servicekey;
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
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /forms` — supported banks and the fields needed to draw their login form. */
  async getForms(params: FormsParams = {}, options: RequestOptions = {}): Promise<Form[]> {
    return this.request<Form[]>("GET", "/forms", { country_code: params.countryCode }, options);
  }

  /** `POST /me` — licence usage information. */
  async postMe(params: MeParams = {}, options: RequestOptions = {}): Promise<LicenseInfo> {
    return this.request<LicenseInfo>(
      "POST",
      "/me",
      { servicekey: params.servicekey ?? this.servicekey },
      options
    );
  }

  /** `POST /serviceV3` — global position and movements up to a given date. */
  async postServiceV3(params: ServiceV3Params, options: RequestOptions = {}): Promise<BankProduct[]> {
    return this.request<BankProduct[]>(
      "POST",
      "/serviceV3",
      {
        servicekey: params.servicekey ?? this.servicekey,
        service: params.service,
        documentType: params.documentType,
        user: params.user,
        pass: params.pass,
        pass2: params.pass2,
        products: params.products,
        startdate: params.startdate,
      },
      options
    );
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
