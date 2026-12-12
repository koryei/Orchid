/**
 * Table-driven HTTP transport for the Opto 22 PAC Control SDK: URL building,
 * Basic auth, retry/backoff, response parsing and one generic request path
 * shared by every operation of the endpoint table.
 */
import { ENDPOINT_INDEX } from "./endpoints";
import { methodName, pathNames } from "./helpers";
import {
  MAX_RESPONSE_BYTES,
  assertSafeCredential,
  assertSafeHeaderName,
  assertSafeHeaderValue,
  assertSafePathSegment,
  assertSafeQueryKey,
  assertSameOrigin,
  redactSecrets,
  sanitizeJson,
} from "./security";
import type { ClientOptions, EndpointSpec, FetchLike, QueryValue, RequestOptions } from "./types";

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

const DEFAULT_BASE_URL = "https://localhost/api/v1";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
  return sanitizeJson(parsed);
}

function fillPath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match: string, key: string): string => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    const raw = String(value);
    assertSafePathSegment(key, raw);
    return encodeURIComponent(raw);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Maps positional method arguments onto one flat input object: path
 * parameters first (template order), then a table range, a body or per-call
 * options, each recognized by its shape.
 */
export function argsToInput(
  template: string,
  args: readonly unknown[]
): { input: Record<string, unknown>; options: RequestOptions } {
  const input: Record<string, unknown> = {};
  let options: RequestOptions = {};
  let cursor = 0;
  for (const name of pathNames(template)) {
    input[name] = args[cursor];
    cursor += 1;
  }
  let body: unknown;
  for (; cursor < args.length; cursor += 1) {
    const arg = args[cursor];
    if (arg === undefined) {
      continue;
    }
    if (isRecord(arg) && "signal" in arg) {
      options = arg as RequestOptions;
    } else if (isRecord(arg) && ("startIndex" in arg || "numElements" in arg)) {
      Object.assign(input, arg);
    } else {
      body = arg;
    }
  }
  if (Array.isArray(body)) {
    input.values = body;
  } else if (isRecord(body)) {
    Object.assign(input, body);
  }
  return { input, options };
}

/** Splits a flat input object into path parameters, query and JSON body. */
function splitInput(
  endpoint: EndpointSpec,
  input: Record<string, unknown>
): { pathParams: Record<string, string | number>; query: Record<string, QueryValue>; body: Record<string, unknown> } {
  const names = pathNames(endpoint.path);
  const pathParams: Record<string, string | number> = {};
  const query: Record<string, QueryValue> = {};
  const body: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined) {
      continue;
    }
    if (names.includes(key)) {
      pathParams[key] = value as string | number;
    } else if (key === "startIndex" || (key === "numElements" && endpoint.method === "GET")) {
      query[key] = value as QueryValue;
    } else {
      body[key] = value;
    }
  }
  return { pathParams, query, body };
}

/** The JSON payload of one operation, or `undefined` when it takes no body. */
function bodyPayload(body: Record<string, unknown>): unknown {
  if ("values" in body) {
    return body.values;
  }
  if ("value" in body) {
    return { value: body.value };
  }
  return Object.keys(body).length > 0 ? body : undefined;
}

/**
 * Base client for the PAC Control REST API. Operation methods are installed on
 * the prototype from the endpoint table, so the table stays the single source
 * of truth for the whole surface.
 */
export class PacClient {
  readonly baseUrl: string;
  private readonly keyId: string | undefined;
  private readonly keyValue: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.keyId = options.keyId;
    this.keyValue = options.keyValue;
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
    assertSameOrigin(url, new URL(base));
    for (const [key, value] of Object.entries(query ?? {})) {
      assertSafeQueryKey(key);
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Dispatch one operation by id with a flat input object. */
  call(operationId: string, input: Record<string, unknown> = {}, options: RequestOptions = {}): Promise<unknown> {
    const endpoint: EndpointSpec | undefined = ENDPOINT_INDEX.get(operationId);
    if (endpoint === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const { pathParams, query, body } = splitInput(endpoint, input);
    return this.request(endpoint.method, fillPath(endpoint.path, pathParams), query, bodyPayload(body), options);
  }

  private authHeader(): string | undefined {
    if (this.keyId === undefined || this.keyValue === undefined) {
      return undefined;
    }
    const id = assertSafeCredential("key id", this.keyId);
    const secret = assertSafeCredential("key value", this.keyValue);
    return `Basic ${btoa(`${id}:${secret}`)}`;
  }

  private redacted(message: string): string {
    return redactSecrets(message, [this.keyId, this.keyValue, this.authHeader()]);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  private async attempt(
    method: string,
    path: string,
    url: URL,
    payload: string | undefined,
    options: RequestOptions
  ): Promise<{ response: Response; parsed: unknown }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    const forwardAbort = (): void => controller.abort();
    options.signal?.addEventListener("abort", forwardAbort, { once: true });
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(assertSafeHeaderName(key), assertSafeHeaderValue(key, value));
      }
      headers.set("Accept", "application/json");
      const auth = this.authHeader();
      if (auth !== undefined) {
        headers.set("Authorization", auth);
      }
      const init: RequestInit = { method, headers, signal: controller.signal };
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        init.body = payload;
      }
      const response = await this.fetchFn(url, init);
      const text = await response.text();
      if (text.length > MAX_RESPONSE_BYTES) {
        throw new ApiError("Response body exceeds the maximum allowed size", response.status, undefined);
      }
      return { response, parsed: parseBody(text, response.ok) };
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", forwardAbort);
    }
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      try {
        const { response, parsed } = await this.attempt(method, path, url, payload, options);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(this.redacted(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redacted(error.message));
        }
        throw error;
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }
}

for (const [operationId, endpoint] of ENDPOINT_INDEX) {
  const name = methodName(operationId);
  if (name in PacClient.prototype) {
    continue;
  }
  Object.defineProperty(PacClient.prototype, name, {
    value: function (this: PacClient, ...args: unknown[]): Promise<unknown> {
      const { input, options } = argsToInput(endpoint.path, args);
      return this.call(operationId, input, options);
    },
    writable: true,
    configurable: true,
    enumerable: false,
  });
}
