/**
 * Zero-dependency TypeScript SDK for the math.tools Numbers API
 * (`apisguru-apis-math.tools-1.5-openapi`).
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
  { method: "GET", path: "/numbers/base", operationId: "convertBase" },
  { method: "GET", path: "/numbers/base/binary", operationId: "toBinary" },
  { method: "GET", path: "/numbers/base/hex", operationId: "toHex" },
  { method: "GET", path: "/numbers/base/octal", operationId: "toOctal" },
  { method: "GET", path: "/numbers/cardinal", operationId: "cardinal" },
  { method: "GET", path: "/numbers/currency", operationId: "currency" },
  { method: "GET", path: "/numbers/fact", operationId: "fact" },
  { method: "GET", path: "/numbers/is-cube", operationId: "isCube" },
  { method: "GET", path: "/numbers/is-palindrome", operationId: "isPalindrome" },
  { method: "GET", path: "/numbers/is-square", operationId: "isSquare" },
  { method: "GET", path: "/numbers/is-triangle", operationId: "isTriangle" },
  { method: "GET", path: "/numbers/nod", operationId: "numberOfTheDay" },
  { method: "GET", path: "/numbers/numeral/chinese", operationId: "numeralChinese" },
  { method: "GET", path: "/numbers/numeral/egyptian", operationId: "numeralEgyptian" },
  { method: "GET", path: "/numbers/numeral/roman", operationId: "numeralRoman" },
  { method: "GET", path: "/numbers/ordinal", operationId: "ordinal" },
  { method: "GET", path: "/numbers/pi", operationId: "piDigits" },
  { method: "GET", path: "/numbers/prime/factors", operationId: "primeFactors" },
  { method: "GET", path: "/numbers/prime/is-fermat-prime", operationId: "isFermatPrime" },
  { method: "GET", path: "/numbers/prime/is-fibonacci-prime", operationId: "isFibonacciPrime" },
  { method: "GET", path: "/numbers/prime/is-mersenne-prime", operationId: "isMersennePrime" },
  { method: "GET", path: "/numbers/prime/is-partition-prime", operationId: "isPartitionPrime" },
  { method: "GET", path: "/numbers/prime/is-pell-prime", operationId: "isPellPrime" },
  { method: "GET", path: "/numbers/prime/is-perfect", operationId: "isPerfect" },
  { method: "GET", path: "/numbers/prime/is-prime", operationId: "isPrime" },
  { method: "GET", path: "/numbers/random", operationId: "random" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/** Standard math.tools response envelope. */
export interface MathToolsResponse {
  readonly success?: { readonly total?: number };
  readonly copyright?: { readonly copyright?: string };
  readonly error?: { readonly code?: number; readonly message?: string };
  readonly contents?: { readonly [key: string]: JsonValue };
}

/** Parameters accepted by operations that only take an optional number. */
export interface NumberParams {
  number?: number;
}

/** Parameters accepted by operations that require a number. */
export interface RequiredNumberParams {
  number: number;
}

/** Parameters accepted by operations taking a number and its source base. */
export interface BaseNumberParams {
  number: number;
  from?: number;
}

/** Parameters accepted by `GET /numbers/base`. */
export interface BaseConvertParams {
  number: number;
  from?: number;
  to: number;
}

/** Parameters accepted by spelling operations that take a language. */
export interface LanguageNumberParams {
  number?: number;
  language?: string;
}

/** Parameters accepted by `GET /numbers/pi`. */
export interface PiParams {
  from?: number;
  to?: number;
}

/** Parameters accepted by `GET /numbers/random`. */
export interface RandomParams {
  min?: number;
  max?: number;
  total?: number;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API secret sent as the `X-Mathtools-Api-Secret` header. */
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

const DEFAULT_BASE_URL = "https://api.math.tools";
const SECRET_HEADER = "X-Mathtools-Api-Secret";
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

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the math.tools Numbers API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.MATHTOOLS_KEY });
 * const binary = await client.toBinary({ number: 32 });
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

  /** `GET /numbers/base` — convert a number from one base to another. */
  convertBase(params: BaseConvertParams, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/base", toQuery({ number: params.number, from: params.from, to: params.to }), options);
  }

  /** `GET /numbers/base/binary` — convert a number to binary. */
  toBinary(params: BaseNumberParams, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/base/binary", toQuery({ number: params.number, from: params.from }), options);
  }

  /** `GET /numbers/base/hex` — convert a number to hexadecimal. */
  toHex(params: BaseNumberParams, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/base/hex", toQuery({ number: params.number, from: params.from }), options);
  }

  /** `GET /numbers/base/octal` — convert a number to octal. */
  toOctal(params: BaseNumberParams, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/base/octal", toQuery({ number: params.number, from: params.from }), options);
  }

  /** `GET /numbers/cardinal` — spell a number as a cardinal. */
  cardinal(params: LanguageNumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/cardinal", toQuery({ number: params.number, language: params.language }), options);
  }

  /** `GET /numbers/currency` — spell a number as currency. */
  currency(params: LanguageNumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/currency", toQuery({ number: params.number, language: params.language }), options);
  }

  /** `GET /numbers/fact` — random interesting fact about a number. */
  fact(params: RequiredNumberParams, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/fact", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/is-cube` — is the number a cube number. */
  isCube(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/is-cube", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/is-palindrome` — is the number a palindrome. */
  isPalindrome(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/is-palindrome", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/is-square` — is the number a square number. */
  isSquare(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/is-square", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/is-triangle` — is the number a triangle number. */
  isTriangle(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/is-triangle", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/nod` — number of the day. */
  numberOfTheDay(options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/nod", {}, options);
  }

  /** `GET /numbers/numeral/chinese` — convert to a Chinese numeral. */
  numeralChinese(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/numeral/chinese", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/numeral/egyptian` — convert to an Egyptian numeral. */
  numeralEgyptian(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/numeral/egyptian", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/numeral/roman` — convert to a Roman numeral. */
  numeralRoman(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/numeral/roman", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/ordinal` — spell a number as an ordinal. */
  ordinal(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/ordinal", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/pi` — digits of pi between two positions. */
  piDigits(params: PiParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/pi", toQuery({ from: params.from, to: params.to }), options);
  }

  /** `GET /numbers/prime/factors` — prime factors of a number. */
  primeFactors(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/factors", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/prime/is-fermat-prime` — is the number a Fermat prime. */
  isFermatPrime(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/is-fermat-prime", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/prime/is-fibonacci-prime` — is the number a Fibonacci prime. */
  isFibonacciPrime(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/is-fibonacci-prime", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/prime/is-mersenne-prime` — is the number a Mersenne prime. */
  isMersennePrime(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/is-mersenne-prime", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/prime/is-partition-prime` — is the number a partition prime. */
  isPartitionPrime(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/is-partition-prime", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/prime/is-pell-prime` — is the number a Pell prime. */
  isPellPrime(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/is-pell-prime", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/prime/is-perfect` — is the number a perfect number. */
  isPerfect(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/is-perfect", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/prime/is-prime` — is the number a prime number. */
  isPrime(params: NumberParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/prime/is-prime", toQuery({ number: params.number }), options);
  }

  /** `GET /numbers/random` — generate random numbers. */
  random(params: RandomParams = {}, options: RequestOptions = {}): Promise<MathToolsResponse> {
    return this.get("/numbers/random", toQuery({ min: params.min, max: params.max, total: params.total }), options);
  }

  private async get(
    path: string,
    query: Record<string, QueryValue>,
    options: RequestOptions
  ): Promise<MathToolsResponse> {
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
        if (this.apiKey !== undefined && this.apiKey !== "") {
          headers.set(SECRET_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as MathToolsResponse;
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
