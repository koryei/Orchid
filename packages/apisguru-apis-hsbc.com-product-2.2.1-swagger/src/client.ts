/**
 * Zero-dependency TypeScript SDK for the HSBC Product Finder API
 * (`apisguru-apis-hsbc.com-product-2.2.1-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const BCA_PATH = "/open-banking/v2.2/business-current-accounts";
const CCC_PATH = "/open-banking/v2.2/commercial-credit-cards";
const PCA_PATH = "/open-banking/v2.2/personal-current-accounts";
const SME_PATH = "/open-banking/v2.2/unsecured-sme-loans";
const EXTENDED_PREFIX = "/x-open-banking/v2.2";
const SEGMENT_PARAM = "/segment/{segment}";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: BCA_PATH, operationId: "listBusinessCurrentAccounts" },
  { method: "GET", path: CCC_PATH, operationId: "listCommercialCreditCards" },
  { method: "GET", path: PCA_PATH, operationId: "listPersonalCurrentAccounts" },
  { method: "GET", path: SME_PATH, operationId: "listUnsecuredSmeLoans" },
  {
    method: "GET",
    path: `${EXTENDED_PREFIX}${BCA_PATH.slice("/open-banking/v2.2".length)}${SEGMENT_PARAM}`,
    operationId: "listBusinessCurrentAccountsBySegment",
  },
  {
    method: "GET",
    path: `${EXTENDED_PREFIX}${CCC_PATH.slice("/open-banking/v2.2".length)}${SEGMENT_PARAM}`,
    operationId: "listCommercialCreditCardsBySegment",
  },
  {
    method: "GET",
    path: `${EXTENDED_PREFIX}${PCA_PATH.slice("/open-banking/v2.2".length)}${SEGMENT_PARAM}`,
    operationId: "listPersonalCurrentAccountsBySegment",
  },
  {
    method: "GET",
    path: `${EXTENDED_PREFIX}${SME_PATH.slice("/open-banking/v2.2".length)}${SEGMENT_PARAM}`,
    operationId: "listUnsecuredSmeLoansBySegment",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Metadata block returned alongside every product payload. */
export interface MetaDefinition {
  readonly LastUpdated: string;
  readonly TotalResults: number;
  readonly Agreement: string;
  readonly License: string;
  readonly TermsOfUse: string;
}

/** A product entry: the OpenAPI schema is deeply nested, so fields stay open. */
export interface ProductRecord {
  readonly [field: string]: unknown;
}

/** Standard Open Banking error payload (400, 408, 429, 500, 503). */
export interface ErrorDefinition {
  readonly status: string;
  readonly title: string;
  readonly description: string;
}

/** Envelope returned by every product endpoint. */
export interface ProductDefinition<T extends ProductRecord = ProductRecord> {
  readonly meta: MetaDefinition;
  readonly data: readonly T[];
}

/** Business Current Account definition payload. */
export type BCADefinitionMeta = ProductDefinition;
/** Commercial Credit Card definition payload. */
export type CCCDefinitionMeta = ProductDefinition;
/** Personal Current Account definition payload. */
export type PCADefinitionMeta = ProductDefinition;
/** SME Lending definition payload. */
export type SMELendingDefinitionMeta = ProductDefinition;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://dikpeqbnwi3kx.cloudfront.net";
const ACCEPT = "application/prs.openbanking.opendata.v2.2+json";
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

/** Encode a single path parameter, rejecting traversal attempts. */
export function encodePathParam(value: string): string {
  const decoded = value;
  if (decoded.length === 0) {
    throw new Error("Path parameter must not be empty");
  }
  if (/[/\\]/.test(decoded) || decoded.includes("..") || /[\r\n]/.test(decoded)) {
    throw new Error(`Invalid path parameter: ${value}`);
  }
  return encodeURIComponent(decoded);
}

/**
 * Typed client for the HSBC Product Finder API.
 *
 * @example
 * const client = new OrchidClient();
 * const accounts = await client.listBusinessCurrentAccounts();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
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

  /** `GET /open-banking/v2.2/business-current-accounts` */
  async listBusinessCurrentAccounts(
    options: RequestOptions = {}
  ): Promise<BCADefinitionMeta> {
    return this.request<BCADefinitionMeta>(BCA_PATH, options);
  }

  /** `GET /open-banking/v2.2/commercial-credit-cards` */
  async listCommercialCreditCards(
    options: RequestOptions = {}
  ): Promise<CCCDefinitionMeta> {
    return this.request<CCCDefinitionMeta>(CCC_PATH, options);
  }

  /** `GET /open-banking/v2.2/personal-current-accounts` */
  async listPersonalCurrentAccounts(
    options: RequestOptions = {}
  ): Promise<PCADefinitionMeta> {
    return this.request<PCADefinitionMeta>(PCA_PATH, options);
  }

  /** `GET /open-banking/v2.2/unsecured-sme-loans` */
  async listUnsecuredSmeLoans(
    options: RequestOptions = {}
  ): Promise<SMELendingDefinitionMeta> {
    return this.request<SMELendingDefinitionMeta>(SME_PATH, options);
  }

  /** `GET /x-open-banking/v2.2/business-current-accounts/segment/{segment}` */
  async listBusinessCurrentAccountsBySegment(
    segment: string,
    options: RequestOptions = {}
  ): Promise<BCADefinitionMeta> {
    return this.request<BCADefinitionMeta>(`${EXTENDED_PREFIX}/${bcaSegmentsPath(segment)}`, options);
  }

  /** `GET /x-open-banking/v2.2/commercial-credit-cards/segment/{segment}` */
  async listCommercialCreditCardsBySegment(
    segment: string,
    options: RequestOptions = {}
  ): Promise<CCCDefinitionMeta> {
    return this.request<CCCDefinitionMeta>(
      `${EXTENDED_PREFIX}/commercial-credit-cards/segment/${encodePathParam(segment)}`,
      options
    );
  }

  /** `GET /x-open-banking/v2.2/personal-current-accounts/segment/{segment}` */
  async listPersonalCurrentAccountsBySegment(
    segment: string,
    options: RequestOptions = {}
  ): Promise<PCADefinitionMeta> {
    return this.request<PCADefinitionMeta>(
      `${EXTENDED_PREFIX}/personal-current-accounts/segment/${encodePathParam(segment)}`,
      options
    );
  }

  /** `GET /x-open-banking/v2.2/unsecured-sme-loans/segment/{segment}` */
  async listUnsecuredSmeLoansBySegment(
    segment: string,
    options: RequestOptions = {}
  ): Promise<SMELendingDefinitionMeta> {
    return this.request<SMELendingDefinitionMeta>(
      `${EXTENDED_PREFIX}/unsecured-sme-loans/segment/${encodePathParam(segment)}`,
      options
    );
  }

  private async request<T>(path: string, options: RequestOptions): Promise<T> {
    const url = this.buildUrl(path);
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
        headers.set("Accept", ACCEPT);

        const response = await this.fetchFn(url, {
          method: "GET",
          headers,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text(), response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for GET ${path}`, response.status, parsed);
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
    throw new Error(`Request failed: GET ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

function bcaSegmentsPath(segment: string): string {
  return `business-current-accounts/segment/${encodePathParam(segment)}`;
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
