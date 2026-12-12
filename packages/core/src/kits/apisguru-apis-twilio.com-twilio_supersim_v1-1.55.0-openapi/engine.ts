/**
 * Generic request pipeline for the Twilio Super SIM SDK.
 *
 * One dispatch loop serves every operation: it resolves `{slot}` path
 * parameters, encodes GET query strings and POST form bodies, attaches HTTP
 * Basic authentication, enforces a per-attempt timeout and retries throttling
 * and transient server errors with a bounded `Retry-After` backoff.
 */
import { TokenStore } from "./auth";
import {
  CONTROL,
  HEADER_NAME,
  assertSafeKey,
  base64,
  headerValue,
  redactSecrets,
  redactValue,
  retryAfterMs,
} from "./guards";
import type { AuthCredentials, FetchLike, FormValue, QueryValue, RequestOptions } from "./types";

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

/** Path parameters keyed by the `{placeholder}` name of the OpenAPI path. */
export type PathParams = Readonly<Record<string, string>>;

/** Everything one request needs, normalised once per client. */
export interface EngineConfig {
  readonly baseUrl: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly timeoutMs: number;
  readonly maxRetries: number;
  readonly baseDelayMs: number;
  readonly fetch: FetchLike;
  readonly accountSid?: string;
  readonly authToken?: string;
  readonly tokenStore?: TokenStore;
}

const SLOT = /\{(\w+)\}/g;
const RETRYABLE: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const TRAVERSAL = /(?:\.\.|[\\/]|%2e|%2f|%5c|%00)/i;

const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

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

/** Percent-encode a single path segment, rejecting traversal sequences. */
function encodeSegment(name: string, value: string): string {
  if (value.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (TRAVERSAL.test(value) || CONTROL.test(value)) {
    throw new Error(`Invalid path parameter ${name}`);
  }
  return encodeURIComponent(value);
}

/** Serialize form fields, expanding arrays into repeated keys. */
export function toFormBody(fields: Record<string, FormValue>): URLSearchParams {
  const body = new URLSearchParams();
  for (const [key, value] of Object.entries(fields)) {
    assertSafeKey(key);
    if (value === undefined || value === null) {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        body.append(key, String(item));
      }
    } else {
      body.set(key, String(value));
    }
  }
  return body;
}

/**
 * Build a same-origin URL for a known endpoint path, blocking SSRF,
 * credential smuggling and path traversal.
 */
export function buildEndpointUrl(
  baseUrl: string,
  path: string,
  pathParams: PathParams = {},
  query: Record<string, QueryValue> = {}
): URL {
  const base = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  const relative = path.startsWith("/") ? path : `/${path}`;
  const resolved = relative.replace(SLOT, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeSegment(name, value);
  });
  if (resolved.includes("{") || resolved.includes("}")) {
    throw new Error(`Unresolved path parameter in ${path}`);
  }
  const url = new URL(`${base}${resolved}`);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error("Credentials in base URL are not allowed");
  }
  if (url.origin !== new URL(base).origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  if (url.pathname.includes("..") || url.pathname.includes("//")) {
    throw new Error("Path traversal blocked");
  }
  for (const [key, value] of Object.entries(query)) {
    assertSafeKey(key);
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Resolve credentials for one request (static Basic auth or provider). */
async function credentials(cfg: EngineConfig): Promise<AuthCredentials | null> {
  if (cfg.tokenStore !== undefined) {
    return cfg.tokenStore.get();
  }
  if (cfg.accountSid === undefined || cfg.authToken === undefined) {
    return null;
  }
  return { accountSid: cfg.accountSid, authToken: cfg.authToken };
}

/** Build request headers, including Basic auth when credentials exist. */
async function headers(
  cfg: EngineConfig,
  form: Record<string, FormValue> | undefined
): Promise<Headers> {
  const out = new Headers();
  for (const [key, value] of Object.entries(cfg.headers)) {
    if (!HEADER_NAME.test(key)) {
      throw new Error("Invalid header name");
    }
    out.set(key, headerValue(value));
  }
  out.set("Accept", "application/json");
  if (form !== undefined) {
    out.set("Content-Type", "application/x-www-form-urlencoded");
  }
  const resolved = await credentials(cfg);
  if (resolved !== null) {
    const pair = `${headerValue(resolved.accountSid)}:${headerValue(resolved.authToken)}`;
    out.set("Authorization", `Basic ${base64(pair)}`);
  }
  return out;
}

/** Replace leaked credentials with a marker before an error escapes. */
function redact(cfg: EngineConfig, error: unknown): unknown {
  const secrets = [cfg.authToken, cfg.accountSid, cfg.tokenStore?.cached?.authToken];
  if (error instanceof ApiError) {
    const message = redactSecrets(error.message, secrets);
    const body =
      typeof error.body === "string"
        ? redactSecrets(error.body, secrets)
        : redactValue(error.body, secrets);
    return new ApiError(message, error.status, body);
  }
  if (error instanceof Error) {
    error.message = redactSecrets(error.message, secrets);
  }
  return error;
}

/** Execute one operation with timeout, retries and redaction. */
export async function send(
  cfg: EngineConfig,
  method: string,
  path: string,
  pathParams: PathParams,
  query: Record<string, QueryValue>,
  form: Record<string, FormValue> | undefined,
  options: RequestOptions
): Promise<unknown> {
  const url = buildEndpointUrl(cfg.baseUrl, path, pathParams, query);
  const body = form === undefined ? undefined : toFormBody(form).toString();
  for (let index = 0; ; index += 1) {
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, cfg.timeoutMs);
    const forward = (): void => controller.abort();
    options.signal?.addEventListener("abort", forward, { once: true });
    let wait: number | null = null;
    try {
      const requestHeaders = await headers(cfg, form);
      const response = await cfg.fetch(url, {
        method,
        headers: requestHeaders,
        body,
        signal: controller.signal,
      });
      const parsed = parseBody(await response.text(), response.ok);
      if (response.ok) {
        return parsed;
      }
      if (response.status === 401) {
        cfg.tokenStore?.invalidate();
      }
      if (RETRYABLE.has(response.status) && index < cfg.maxRetries) {
        wait = retryAfterMs(response) || cfg.baseDelayMs * (index + 1);
      } else {
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      }
    } catch (error) {
      if (error instanceof ApiError || index >= cfg.maxRetries) {
        const reason = timedOut ? `request timed out after ${cfg.timeoutMs}ms` : "";
        const failure = reason.length > 0 && error instanceof Error ? new Error(reason) : error;
        throw redact(cfg, failure);
      }
      wait = cfg.baseDelayMs * (index + 1);
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forward);
    }
    if (wait !== null) {
      await delay(wait);
    }
  }
}
