/**
 * AWS JSON 1.1 transport kit for the IAM Identity Center (SSO Admin) SDK.
 *
 * Every operation of the service is a JSON `POST` to the service root whose
 * `X-Amz-Target` header selects the operation, so one generic request pipeline
 * serves the whole API. This module owns that pipeline (origin locking, header
 * validation, payload hardening, timeouts, abort signals, single-flight auth
 * refresh and retry with bounded backoff) plus the path/query helpers, so the
 * package keeps only its endpoint table and its MCP wiring.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers, AbortController.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint manifest. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration of an SSO Admin client. */
export interface ClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  refreshAuth?: () => Promise<Record<string, string>>;
}

/** Result of splitting a path template on its `#` fragment marker. */
export interface TemplateParts {
  readonly path: string;
  readonly queryKeys: string[];
  readonly headers: Record<string, string>;
}

/** In-flight state that collapses concurrent auth refreshes into one. */
export interface AuthRefreshState {
  current: Promise<Record<string, string>> | null;
}

/** Scalar query value types accepted by the query appender. */
export type QueryValue =
  | string
  | number
  | boolean
  | undefined
  | null
  | ReadonlyArray<string | number>;

/** Query parameter bag. */
export type QueryParams = Record<string, QueryValue>;

/** Defaults supplied by a concrete service client. */
export interface ServiceDefaults {
  baseUrl: string;
  targetPrefix: string;
  headers?: Record<string, string>;
  errorClass?: typeof SsoAdminApiError;
}

/** Region used when the configuration does not name one. */
export const DEFAULT_REGION = "us-east-1";
/** Default endpoint of the SSO Admin API. */
export const DEFAULT_BASE_URL = `https://sso.${DEFAULT_REGION}.amazonaws.com`;
/** Prefix of the `X-Amz-Target` selector of every operation. */
export const SERVICE_TARGET_PREFIX = "SWBExternalService";
/** Header that carries the operation selector. */
export const TARGET_HEADER = "X-Amz-Target";

/** Maximum nesting depth accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 20;
const MAX_PAYLOAD_NODES = 20_000;
const MAX_PAYLOAD_BYTES = 1_048_576;
const MAX_BACKOFF_MS = 2000;
const RETRYABLE: ReadonlySet<number> = new Set([429, 500, 502, 503, 504]);
const FOREIGN = "Refusing to send a request to a foreign origin";
const CRLF = /[\r\n\0]/;
const FORBIDDEN_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS: ReadonlySet<string> = new Set(
  "host origin referer forwarded x-forwarded-host x-forwarded-for x-real-ip x-host x-original-url x-rewrite-url content-length transfer-encoding".split(
    " "
  )
);
const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/;

/** Error thrown for every non-2xx response. */
export class SsoAdminApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "SsoAdminApiError";
    this.status = status;
    this.body = body;
  }
}

/**
 * Splits a path template such as `/#X-Amz-Target=SWBExternalService.ListInstances`
 * into its HTTP path, header pairs and query keys.
 */
export function splitTemplate(template: string): TemplateParts {
  const hashAt = template.indexOf("#");
  if (hashAt < 0) {
    return { path: template, queryKeys: [], headers: {} };
  }
  const headers: Record<string, string> = {};
  const queryKeys: string[] = [];
  for (const part of template.slice(hashAt + 1).split("&")) {
    const eq = part.indexOf("=");
    if (eq > 0) {
      headers[part.slice(0, eq)] = part.slice(eq + 1);
    } else if (part.length > 0) {
      queryKeys.push(part);
    }
  }
  return { path: template.slice(0, hashAt), queryKeys, headers };
}

const TRAVERSAL = /(^|[/\\])\.\.?([/\\]|$)/;
const CONTROL_CHARS = /[\r\n\t\\\0]/;

function hasTraversal(raw: string): boolean {
  if (TRAVERSAL.test(raw)) {
    return true;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return true;
  }
  return decoded !== raw && (TRAVERSAL.test(decoded) || CONTROL_CHARS.test(decoded));
}

/**
 * Percent-encodes one path parameter, rejecting traversal and
 * control-character payloads (including percent-encoded ones).
 */
export function encodePathParam(value: string | number | boolean): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (CONTROL_CHARS.test(raw) || hasTraversal(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
}

/**
 * Substitutes `{name}` placeholders in a path template with encoded values.
 *
 * @throws Error when a placeholder has no value or a value is unsafe.
 */
export function fillPath(
  path: string,
  params: Record<string, string | number | boolean | undefined>
): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodePathParam(value);
  });
}

function isForbiddenKey(key: string): boolean {
  return FORBIDDEN_KEYS.has(key.toLowerCase());
}

function assertSafeKey(key: string): void {
  if (isForbiddenKey(key)) {
    throw new Error(`Refusing unsafe key: ${key}`);
  }
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or credentialed paths that would escape the base origin.
 *
 * @throws Error when the path is not a plain same-origin path.
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "http:" && base.protocol !== "https:") {
    throw new Error(FOREIGN);
  }
  const relative = path.startsWith("/") ? path : `/${path}`;
  let decoded: string;
  try {
    decoded = decodeURIComponent(relative);
  } catch {
    throw new Error(FOREIGN);
  }
  if (
    relative.startsWith("//") ||
    decoded.startsWith("//") ||
    relative.includes("\\") ||
    decoded.includes("\\") ||
    relative.includes("://") ||
    CRLF.test(relative)
  ) {
    throw new Error(FOREIGN);
  }
  const url = new URL(base.origin + relative);
  if (url.origin !== base.origin) {
    throw new Error(FOREIGN);
  }
  return url.toString();
}

/**
 * Appends query parameters to `path`, preserving any existing query and
 * fragment. `undefined`, `null` and empty string values are dropped; array
 * values are appended once per element.
 *
 * @throws Error for prototype-polluting keys or CRLF-bearing values.
 */
export function appendQuery(path: string, params: QueryParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    assertSafeKey(key);
    if (CRLF.test(key)) {
      throw new Error(`Unsafe query parameter name: ${key}`);
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    for (const item of Array.isArray(value) ? value : [value]) {
      const text = String(item);
      if (CRLF.test(text)) {
        throw new Error(`Unsafe query parameter value for ${key}`);
      }
      search.append(key, text);
    }
  }
  const qs = search.toString();
  if (qs.length === 0) {
    return path;
  }
  const hashAt = path.indexOf("#");
  const head = hashAt < 0 ? path : path.slice(0, hashAt);
  const tail = hashAt < 0 ? "" : path.slice(hashAt);
  return `${head}${head.includes("?") ? "&" : "?"}${qs}${tail}`;
}

/**
 * Validates one header pair before it reaches `Headers`.
 *
 * @throws Error for CRLF/NUL injection, invalid names or origin-override names.
 */
export function assertSafeHeader(name: string, value: string): void {
  if (!HEADER_NAME.test(name)) {
    throw new Error(`Unsafe header name: ${name}`);
  }
  if (CRLF.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to override protected header: ${name}`);
  }
}

/** Validates every pair of a header bag. */
export function assertSafeHeaders(headers: Record<string, string>): void {
  for (const [name, value] of Object.entries(headers)) {
    assertSafeHeader(name, String(value));
  }
}

const SECRET_RE = new RegExp(
  `("?[\\w-]*(?:token|key|secret|password|authorization)"?\\s*[:=]\\s*)("[^"]*"|[^\\s"',;}]+)|\\bBearer\\s+[\\w.~+/=-]+|\\b(?:AKIA|ASIA|ABIA|ACCA)[A-Z0-9]{12,}\\b|\\beyJ[\\w-]{5,}\\.[\\w-]{5,}\\.[\\w-]{5,}\\b`,
  "gi"
);

/**
 * Removes credential material from free text so it can never reach a log or
 * an error message. Known secrets are redacted literally first, then any
 * key/value, bearer, access-key or JWT shaped fragment is redacted.
 */
export function scrubSecret(text: string, literals: readonly string[] = []): string {
  let out = text;
  for (const literal of literals) {
    if (literal.length >= 6) {
      out = out.split(literal).join("[REDACTED]");
    }
  }
  return out.replace(SECRET_RE, (_match: string, prefix: unknown) =>
    typeof prefix === "string" ? `${prefix}[REDACTED]` : "[REDACTED]"
  );
}

function sanitizeInner(value: unknown, literals: readonly string[], depth: number): unknown {
  if (depth > 12) {
    return "[TRUNCATED]";
  }
  if (typeof value === "string") {
    return scrubSecret(value, literals);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInner(item, literals, depth + 1));
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (!isForbiddenKey(key)) {
        out[scrubSecret(key, literals)] = sanitizeInner(item, literals, depth + 1);
      }
    }
    return out;
  }
  return value;
}

/** Deep-copies `value`, redacting secrets and dropping polluting keys. */
export function sanitizeValue(value: unknown, literals: readonly string[] = []): unknown {
  return sanitizeInner(value, literals, 0);
}

/**
 * Validates a payload before serialization: no polluting keys, bounded depth
 * and a bounded node count, so a hostile body cannot exhaust the stack.
 *
 * @throws Error when the payload is unsafe or too large.
 */
export function assertSafePayload(
  value: unknown,
  depth = 0,
  budget: { nodes: number } = { nodes: MAX_PAYLOAD_NODES }
): void {
  if (depth > MAX_PAYLOAD_DEPTH) {
    throw new Error("Payload exceeds the maximum nesting depth");
  }
  budget.nodes -= 1;
  if (budget.nodes < 0) {
    throw new Error("Payload exceeds the maximum node budget");
  }
  if (value === null || typeof value !== "object") {
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1, budget);
    }
    return;
  }
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    assertSafeKey(key);
    assertSafePayload(item, depth + 1, budget);
  }
}

/** Serializes a payload after validating it, enforcing the byte ceiling. */
export function serializePayload(value: unknown): string | undefined {
  if (value === undefined) {
    return undefined;
  }
  assertSafePayload(value);
  const text = JSON.stringify(value);
  if (text === undefined) {
    return undefined;
  }
  if (new TextEncoder().encode(text).length > MAX_PAYLOAD_BYTES) {
    throw new Error("Payload exceeds the maximum serialized size");
  }
  return text;
}

/**
 * Starts (or joins) the single in-flight auth refresh. Concurrent callers get
 * the same promise, so a rotating token is never refreshed twice at once.
 */
export function startAuthRefresh(
  state: AuthRefreshState,
  refresh: () => Promise<Record<string, string>>
): Promise<Record<string, string>> {
  if (state.current === null) {
    state.current = refresh().finally(() => {
      state.current = null;
    });
  }
  return state.current;
}

/** camelCase SDK method name derived from an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** OpenAPI path of one operation of a target-multiplexed AWS JSON service. */
export function endpointPath(operationId: string, targetPrefix = SERVICE_TARGET_PREFIX): string {
  return `/#${TARGET_HEADER}=${targetPrefix}.${operationId}`;
}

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, MAX_BACKOFF_MS);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for an AWS JSON 1.1 service that multiplexes every operation onto one
 * URL and selects it with `X-Amz-Target`.
 *
 * Transport concerns (origin locking, header sanitising, payload validation,
 * timeouts, abort signals, single-flight auth refresh and retry with backoff)
 * live here; a concrete package installs one thin method per operation.
 */
export class AwsJsonTargetClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly refreshAuth: (() => Promise<Record<string, string>>) | undefined;
  private readonly errorClass: typeof SsoAdminApiError;
  private readonly targetPrefix: string;
  private readonly authState: AuthRefreshState = { current: null };
  private readonly secrets: string[];
  private authHeaders: Record<string, string> = {};

  constructor(config: ClientConfig, defaults: ServiceDefaults) {
    this.baseUrl = (config.baseUrl ?? defaults.baseUrl).replace(/\/+$/, "");
    const configured: Record<string, string> = {
      Accept: "application/json",
      ...defaults.headers,
      ...config.headers,
    };
    assertSafeHeaders(configured);
    this.defaultHeaders = configured;
    this.secrets = Object.entries(configured)
      .filter(([name]) => /token|key|secret|authorization|password/i.test(name))
      .map(([, value]) => value)
      .filter((value) => value.length >= 6);
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.refreshAuth = config.refreshAuth;
    this.errorClass = defaults.errorClass ?? SsoAdminApiError;
    this.targetPrefix = defaults.targetPrefix;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  /** Executes one operation and returns its parsed JSON response. */
  async invoke<T>(
    operationId: string,
    body: unknown,
    options: RequestOptions = {},
    query: QueryParams = {}
  ): Promise<T> {
    const url = this.buildUrl("/", query);
    const payload = serializePayload(body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const merged: Record<string, string> = {
          ...this.defaultHeaders,
          ...this.authHeaders,
          [TARGET_HEADER]: `${this.targetPrefix}.${operationId}`,
          ...(options.headers ?? {}),
        };
        assertSafeHeaders(merged);
        const headers = new Headers(merged);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if ((response.status === 401 || response.status === 403) && this.refreshAuth !== undefined) {
          this.authHeaders = await startAuthRefresh(this.authState, this.refreshAuth);
          throw new Error(scrubSecret(`Auth refresh after HTTP ${response.status}`, this.secrets));
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new this.errorClass(
          scrubSecret(`HTTP ${response.status} for ${operationId}`, this.secrets),
          response.status,
          sanitizeValue(parsed, this.secrets)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof this.errorClass) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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
}
