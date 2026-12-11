/**
 * Zero-dependency TypeScript SDK for the AWS IAM Identity Center (SSO Admin)
 * API, version 2020-07-20.
 *
 * Every operation is a JSON `POST` to the service root whose `X-Amz-Target`
 * header selects the operation. Only Web Standards are used: `fetch`, `URL`,
 * `URLSearchParams`, `Headers` and `AbortController`.
 *
 * Hardening: outgoing URLs are pinned to the configured origin, path
 * parameters refuse traversal and control characters, header bags refuse CRLF
 * injection and origin-override names, payloads refuse prototype-pollution
 * keys plus oversized or deeply nested values, and error messages are scrubbed
 * of credential material. Concurrent 401/403 responses share a single
 * in-flight auth refresh so a token is never refreshed twice at once.
 */
import { OPERATION_IDS, type OperationId, type SsoAdminMethods } from "./operations";
import type {
  AuthRefreshState,
  EndpointSpec,
  JsonObject,
  QueryParams,
  QueryValue,
  RequestOptions,
  SsoAdminClientConfig,
} from "./reexports";

export { OPERATION_IDS } from "./operations";
export type { OperationId } from "./operations";
export type * from "./reexports";
export { encodePathParam, fillPath, splitTemplate } from "./guards";

/** Region used when the configuration does not name one. */
export const DEFAULT_REGION = "us-east-1";
/** Default endpoint of the SSO Admin API. */
export const DEFAULT_BASE_URL = `https://sso.${DEFAULT_REGION}.amazonaws.com`;

const TARGET_HEADER = "X-Amz-Target";
const TARGET_PREFIX = "SWBExternalService.";
const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const FOREIGN = "Refusing to send a request to a foreign origin";
const CRLF = /[\r\n\0]/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const FORBIDDEN_HEADERS = new Set(
  "host origin referer forwarded x-forwarded-host x-forwarded-for x-real-ip x-host x-original-url x-rewrite-url content-length transfer-encoding".split(
    " "
  )
);

/** Maximum nesting depth accepted in a request payload. */
export const MAX_PAYLOAD_DEPTH = 20;
const MAX_PAYLOAD_NODES = 20_000;
const MAX_PAYLOAD_BYTES = 1_048_576;

/**
 * Returns the OpenAPI path of an operation. The API multiplexes every
 * operation onto the service root and selects it with `X-Amz-Target`.
 */
export function endpointPath(operationId: OperationId): string {
  return `/#${TARGET_HEADER}=${TARGET_PREFIX}${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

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
  if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) {
    throw new Error(`Unsafe header name: ${name}`);
  }
  if (CRLF.test(value)) {
    throw new Error(`Unsafe header value for ${name}`);
  }
  if (FORBIDDEN_HEADERS.has(name.toLowerCase())) {
    throw new Error(`Refusing to override protected header: ${name}`);
  }
}

function assertSafeHeaders(headers: Record<string, string>): void {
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
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

// The typed method surface is declared by the merged interface below; the
// implementations are installed once per operation in the constructor.
export interface SsoAdminClient extends SsoAdminMethods {}

/**
 * Client for the AWS IAM Identity Center (SSO Admin) API.
 *
 * Transport concerns (origin locking, header sanitising, payload validation,
 * timeouts, abort signals, single-flight auth refresh and retry with backoff)
 * live in one place; every endpoint method is a thin typed wrapper installed
 * from the operation table.
 */
export class SsoAdminClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly refreshAuth: (() => Promise<Record<string, string>>) | undefined;
  private readonly authState: AuthRefreshState = { current: null };
  private readonly secrets: string[];
  private authHeaders: Record<string, string> = {};

  constructor(config: SsoAdminClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://sso.${region}.amazonaws.com`).replace(/\/+$/, "");
    const configured: Record<string, string> = { Accept: "application/json", ...config.headers };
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
    const methods = this as unknown as Record<string, unknown>;
    for (const operationId of OPERATION_IDS) {
      methods[operationId.charAt(0).toLowerCase() + operationId.slice(1)] = (
        input: JsonObject = {},
        options?: RequestOptions
      ): Promise<unknown> => {
        const { MaxResults, NextToken, ...body } = input;
        return this.call(
          operationId,
          body,
          { MaxResults: MaxResults as QueryValue, NextToken: NextToken as QueryValue },
          options
        );
      };
    }
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async call(
    operationId: OperationId,
    body: unknown,
    query: QueryParams = {},
    options: RequestOptions = {}
  ): Promise<unknown> {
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
          [TARGET_HEADER]: TARGET_PREFIX + operationId,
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
          return parsed;
        }
        if ((response.status === 401 || response.status === 403) && this.refreshAuth !== undefined) {
          this.authHeaders = await startAuthRefresh(this.authState, this.refreshAuth);
          throw new Error(scrubSecret(`Auth refresh after HTTP ${response.status}`, this.secrets));
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new SsoAdminApiError(
          scrubSecret(`HTTP ${response.status} for ${operationId}`, this.secrets),
          response.status,
          sanitizeValue(parsed, this.secrets)
        );
      } catch (error) {
        lastError = error;
        if (error instanceof SsoAdminApiError) {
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

/** Creates a client with the given configuration. */
export function createClient(config: SsoAdminClientConfig = {}): SsoAdminClient {
  return new SsoAdminClient(config);
}
