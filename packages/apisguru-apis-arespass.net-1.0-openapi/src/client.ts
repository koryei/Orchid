/**
 * Zero-dependency TypeScript SDK for the Arespass password entropy API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type OutputFormat = "json" | "xml" | "yaml";

export interface ApiVersion {
  majorNumber?: number;
  minorNumber?: number;
}

export interface About {
  apiVersion?: ApiVersion;
  apiReleaseDateIso8601?: string;
  availableLanguagesIso639_1?: string;
}

export interface CharPenalty {
  char?: string;
  l33tchar?: string;
  penalty?: number;
}

export interface CharPercentage {
  char?: string;
  l33tchar?: string;
  percentage?: number;
}

export interface EcAnalysis {
  apiVersion?: string;
  requestId?: string;
  requestTimestamp?: number;
  password?: string;
  passwordLength?: number;
  l33tPassword?: string;
  detectedKeyboard?: string;
  entropy?: number;
  idealEntropy?: number;
  efficiency?: number;
  penalty?: number;
  nonUniformEntropyDistributionPenalty?: number;
  summary?: string[];
  words?: CharPenalty[];
  numberSequence?: CharPenalty[];
  alphabetSequence?: CharPenalty[];
  keyboardSequence?: CharPenalty[];
  repeatedChars?: CharPenalty[];
  total?: CharPenalty[];
  entropyDistribution?: CharPercentage[];
}

export interface AboutParams {
  outputFormat?: OutputFormat;
}

export interface EcParams {
  password: string;
  outputFormat?: OutputFormat;
  penalty?: number;
  reqId?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/about", operationId: "getAbout" },
  { method: "GET", path: "/ec", operationId: "getEntropyCalculator" },
];

const DEFAULT_BASE_URL = "https://arespass.net/v1.0";
const MAX_PASSWORD_LENGTH = 128;
const MIN_PASSWORD_LENGTH = 4;
const REQ_ID_PATTERN = /^[a-z0-9]{8,16}$/i;

function parseBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = parseBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateFormat(format: string | undefined): string | undefined {
  if (format === undefined) return undefined;
  if (format !== "json" && format !== "xml" && format !== "yaml") {
    throw new Error(`Invalid outputFormat "${format}" (allowed: json, xml, yaml)`);
  }
  return format;
}

function validatePassword(password: string): string {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`password must be at least ${MIN_PASSWORD_LENGTH} characters`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`password must be at most ${MAX_PASSWORD_LENGTH} characters`);
  }
  return password;
}

function validatePenalty(penalty: number | undefined): string | undefined {
  if (penalty === undefined) return undefined;
  if (!Number.isFinite(penalty) || penalty < 0 || penalty > 1) {
    throw new Error("penalty must be a number in the range [0, 1]");
  }
  return String(penalty);
}

function validateReqId(reqId: string | undefined): string | undefined {
  if (reqId === undefined) return undefined;
  if (!REQ_ID_PATTERN.test(reqId)) {
    throw new Error("reqId must match ^[a-z0-9]{8,16}$ (case insensitive)");
  }
  return reqId;
}

export class ArespassClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(method: string, path: string, query: Record<string, string | undefined>): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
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
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Metadata about this API: version number, release date and available languages (GET /about). */
  async getAbout(params: AboutParams = {}): Promise<About> {
    return this.request<About>("GET", "/about", {
      outputFormat: validateFormat(params.outputFormat),
    });
  }

  /** Analyze a password and calculate its entropy (GET /ec). */
  async getEntropyCalculator(params: EcParams): Promise<EcAnalysis> {
    const password = validatePassword(params.password);
    const penalty = validatePenalty(params.penalty);
    return this.request<EcAnalysis>("GET", "/ec", {
      password,
      outputFormat: validateFormat(params.outputFormat),
      penalty,
      reqId: validateReqId(params.reqId),
    });
  }
}

export function createClient(options: ClientOptions = {}): ArespassClient {
  return new ArespassClient(options);
}
