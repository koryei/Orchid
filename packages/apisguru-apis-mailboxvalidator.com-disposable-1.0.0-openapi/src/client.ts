/**
 * Zero-dependency TypeScript SDK for the MailboxValidator Disposable Email
 * Checker API.
 *
 * The only operation in the OpenAPI document is GET /v1/email/disposable,
 * which checks a single email address for disposable-provider origin and
 * answers in either JSON or XML.
 *
 * Only Web Standards are used: fetch, URL, Headers and AbortController.
 */

/** One operation of the OpenAPI document implemented by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Response format accepted by the disposable email checker. */
export type DisposableEmailFormat = "json" | "xml";

/** Query parameters of GET /v1/email/disposable. */
export interface DisposableEmailParams {
  /** The email address to check. */
  readonly email: string;
  /** API key; falls back to the client `apiKey` option when omitted. */
  readonly key?: string;
  /** Return the result as json (default) or xml. */
  readonly format?: DisposableEmailFormat;
}

/** Normalized disposable email checker payload. */
export interface DisposableEmailResult {
  readonly email_address?: string;
  readonly is_disposable?: string;
  readonly credits_available?: string;
  readonly error_code?: string;
  readonly error_message?: string;
  /** Format of the decoded payload. */
  readonly format: DisposableEmailFormat;
  /** Unmodified response body. */
  readonly raw: string;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Retry, backoff and timeout tuning. */
export interface RetryOptions {
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly timeoutMs?: number;
}

/** Construction options for {@link MailboxValidatorClient}. */
export interface ClientOptions extends RetryOptions {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly fetch?: typeof globalThis.fetch;
  readonly headers?: Readonly<Record<string, string>>;
}

/** Error raised for non-2xx responses. */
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

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v1/email/disposable", operationId: "checkDisposableEmail" },
];

/** Path of the disposable email checker operation. */
export const DISPOSABLE_EMAIL_PATH = "/v1/email/disposable";

/** Default API host from the OpenAPI `servers` list. */
export const DEFAULT_BASE_URL = "https://api.mailboxvalidator.com";

type QueryValue = string | number | boolean | undefined;
type QueryParams = Record<string, QueryValue>;

interface ParsedFields {
  email_address?: string;
  is_disposable?: string;
  credits_available?: string;
  error_code?: string;
  error_message?: string;
}

const FIELD_ALIASES: Readonly<Record<string, keyof ParsedFields>> = {
  emailaddress: "email_address",
  email: "email_address",
  isdisposable: "is_disposable",
  disposable: "is_disposable",
  creditsavailable: "credits_available",
  credits: "credits_available",
  errorcode: "error_code",
  errormessage: "error_message",
};

const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Builds a request URL and blocks origin changes (SSRF). */
function buildUrl(baseUrl: string, path: string, query: QueryParams): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(name, String(value));
    }
  }
  return url.toString();
}

/** Rejects header values carrying CRLF sequences (header injection). */
function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function retryDelay(headerValue: string | null, attempt: number, baseDelayMs: number): number {
  const seconds = Number(headerValue ?? "");
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

function parseErrorBody(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(trimmed);
  } catch {
    return trimmed;
  }
}

function normalizeKey(key: string): string {
  return key.replace(/[^a-z0-9]/gi, "").toLowerCase();
}

function toFieldValue(value: unknown): string | undefined {
  if (value === null || value === undefined) {
    return undefined;
  }
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  return JSON.stringify(value);
}

function applyFields(source: Record<string, unknown>, target: ParsedFields): void {
  for (const [rawKey, rawValue] of Object.entries(source)) {
    const field = FIELD_ALIASES[normalizeKey(rawKey)];
    if (!field) {
      continue;
    }
    const value = toFieldValue(rawValue);
    if (value !== undefined) {
      target[field] = value;
    }
  }
}

function parseJsonFields(text: string): ParsedFields | null {
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return null;
  }
  let value: unknown;
  try {
    value = JSON.parse(trimmed);
  } catch {
    return null;
  }
  if (typeof value === "string") {
    return parseJsonFields(value);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  const fields: ParsedFields = {};
  applyFields(value as Record<string, unknown>, fields);
  return fields;
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function parseXmlFields(text: string): ParsedFields | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("<")) {
    return null;
  }
  const tagPattern = /<([A-Za-z_][\w.-]*)(?:\s[^>]*)?>([^<]*)<\/\1>/g;
  const source: Record<string, unknown> = {};
  for (const match of trimmed.matchAll(tagPattern)) {
    const tag = match[1];
    const value = match[2];
    if (tag && value !== undefined) {
      source[tag] = decodeXmlEntities(value.trim());
    }
  }
  const fields: ParsedFields = {};
  applyFields(source, fields);
  return fields;
}

/** Decodes a JSON or XML checker response into normalized fields. */
export function parseDisposableResponse(
  text: string,
  format: DisposableEmailFormat = "json"
): DisposableEmailResult {
  const detected: DisposableEmailFormat = text.trim().startsWith("<") ? "xml" : format;
  const fields = parseJsonFields(text) ?? parseXmlFields(text) ?? {};
  return { ...fields, format: detected, raw: text };
}

/** True when the checker flagged the address as disposable. */
export function isDisposableEmail(result: DisposableEmailResult): boolean {
  const value = (result.is_disposable ?? "").trim().toLowerCase();
  return value === "true" || value === "1" || value === "yes";
}

type AttemptOutcome =
  | { readonly ok: true; readonly text: string; readonly contentType: string }
  | {
      readonly ok: false;
      readonly error: unknown;
      readonly retryable: boolean;
      readonly retryAfterMs: number;
    };

/**
 * Client for the MailboxValidator Disposable Email Checker API.
 *
 * The API key can be supplied per call (`params.key`) or once via the
 * `apiKey` client option.
 */
export class MailboxValidatorClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly apiKey: string | undefined;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async send(url: string, signal: AbortSignal | undefined, attempt: number): Promise<AttemptOutcome> {
    const headers = new Headers();
    for (const [name, value] of Object.entries(this.headers)) {
      headers.set(name, sanitizeHeaderValue(value));
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const onAbort = (): void => controller.abort();
    signal?.addEventListener("abort", onAbort, { once: true });
    try {
      const response = await this.fetchFn(url, { method: "GET", headers, signal: controller.signal });
      const text = await response.text();
      if (response.ok) {
        return { ok: true, text, contentType: response.headers.get("Content-Type") ?? "" };
      }
      return {
        ok: false,
        error: new ApiError(`HTTP ${response.status}`, response.status, parseErrorBody(text)),
        retryable: RETRYABLE_STATUS.has(response.status),
        retryAfterMs: retryDelay(response.headers.get("Retry-After"), attempt, this.baseDelayMs),
      };
    } catch (error) {
      return {
        ok: false,
        error,
        retryable: !(signal?.aborted ?? false),
        retryAfterMs: this.baseDelayMs * (attempt + 1),
      };
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  private async request(
    path: string,
    query: QueryParams,
    options: RequestOptions
  ): Promise<{ text: string; contentType: string }> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const outcome = await this.send(url, options.signal, attempt);
      if (outcome.ok) {
        return { text: outcome.text, contentType: outcome.contentType };
      }
      lastError = outcome.error;
      if (!outcome.retryable || attempt >= this.maxRetries) {
        throw outcome.error;
      }
      await delay(outcome.retryAfterMs);
    }
    throw lastError;
  }

  /** Check a single email address for disposable-provider origin (GET /v1/email/disposable). */
  async checkDisposableEmail(
    params: DisposableEmailParams,
    options: RequestOptions = {}
  ): Promise<DisposableEmailResult> {
    const key = params.key ?? this.apiKey;
    if (!key) {
      throw new Error("Missing API key: pass params.key or the client apiKey option");
    }
    const email = params.email.trim();
    if (email.length === 0) {
      throw new Error("Missing required email parameter");
    }
    const format = params.format ?? "json";
    const response = await this.request(
      DISPOSABLE_EMAIL_PATH,
      { email, key, format },
      options
    );
    const isXml = response.contentType.toLowerCase().includes("xml");
    return parseDisposableResponse(response.text, isXml ? "xml" : format);
  }
}

/** Create a client for the disposable email checker API. */
export function createClient(options: ClientOptions = {}): MailboxValidatorClient {
  return new MailboxValidatorClient(options);
}
