/**
 * Generic Azure Resource Manager client: path expansion, URL building, retry,
 * timeout, auth and body hardening, driven entirely by an operation table.
 */
import type {
  CallOptions,
  ClientOptions,
  FetchLike,
  HttpMethod,
  JsonValue,
  OperationRow,
  QueryValue,
  RequestOptions,
} from "./types";
import {
  assertSafeKey,
  assertSafeQuery,
  pathParam,
  presentQuery,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJsonValue,
} from "./guards";

/** Default Azure Resource Manager endpoint. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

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

const RETRYABLE = new Set<number>([429, 502, 503, 504]);
const PLACEHOLDER = /\{([^}]+)\}/g;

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

const isOptions = (value: unknown): value is RequestOptions =>
  value !== null &&
  typeof value === "object" &&
  Object.keys(value).every((key) => key === "signal");

/** Dispatch one table row onto a client method. */
export function makeDispatch(method: string, path: string): (this: ArmClient, ...args: unknown[]) => Promise<unknown> {
  const keys = [...path.matchAll(PLACEHOLDER)]
    .map((match) => match[1] ?? "")
    .filter((key) => key.length > 0 && key !== "subscriptionId");
  return function dispatch(this: ArmClient, ...args: unknown[]): Promise<unknown> {
    const pathParams: Record<string, string | number> = {};
    keys.forEach((key, index) => {
      const value = args[index];
      if (value !== undefined && value !== null) {
        pathParams[key] = value as string | number;
      }
    });
    const rest = args.slice(keys.length);
    let query: Record<string, QueryValue> | undefined;
    let body: unknown;
    let signal: AbortSignal | undefined;
    rest.forEach((arg, index) => {
      if (arg === undefined || arg === null) {
        return;
      }
      if (index === rest.length - 1 && isOptions(arg)) {
        signal = arg.signal;
        return;
      }
      if (method === "GET" || method === "DELETE") {
        if (typeof arg === "string") {
          query = { ...query, $expand: arg };
        } else if (typeof arg === "object") {
          for (const [key, value] of Object.entries(arg as Record<string, QueryValue>)) {
            query = { ...query, [`$${key}`]: value };
          }
        }
      } else {
        body = arg;
      }
    });
    return this.send(method as HttpMethod, path, { pathParams, query, body, signal });
  };
}

/** Typed client for an ARM control plane, driven by a table of operations. */
export class ArmClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  readonly subscriptionId: string | undefined;
  private readonly rows: readonly OperationRow[];
  private readonly token: string | (() => string | Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly origin: string;
  private inflightToken: Promise<string | undefined> | null = null;

  constructor(rows: readonly OperationRow[], apiVersion: string, options: ClientOptions = {}) {
    const base = new URL(options.baseUrl ?? DEFAULT_BASE_URL);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (base.username || base.password) {
      throw new Error("Credentials in base URL are not allowed");
    }
    this.rows = rows;
    this.baseUrl = `${base.origin}${base.pathname.replace(/\/+$/, "")}`;
    this.origin = base.origin;
    this.apiVersion = options.apiVersion ?? apiVersion;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Expand `{name}` placeholders of a path template, validating each segment. */
  resolvePath(template: string, params: Record<string, string | number> = {}): string {
    for (const key of Object.keys(params)) {
      assertSafeKey(key, "path parameters");
    }
    return template.replace(PLACEHOLDER, (_match: string, name: string) => {
      const raw = name === "subscriptionId" ? (params[name] ?? this.subscriptionId) : params[name];
      return pathParam(name, raw);
    });
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query: Record<string, QueryValue> = {}): URL {
    const url = new URL(`${this.baseUrl}${path.startsWith("/") ? path : `/${path}`}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(presentQuery(query))) {
      const text = String(value);
      assertSafeQuery(key, text);
      url.searchParams.set(key, text);
    }
    return url;
  }

  /** Execute any operation of the table by its `operationId`. */
  invoke<T = JsonValue>(operationId: string, options: CallOptions = {}): Promise<T> {
    const row = this.rows.find((entry) => entry[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.send<T>(row[0] as HttpMethod, row[1], options);
  }

  /**
   * Resolve the bearer token, sharing one in-flight refresh between concurrent
   * callers so a racing OAuth refresh can never be executed twice.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.token !== "function") {
      return this.token;
    }
    if (this.inflightToken) {
      return this.inflightToken;
    }
    const provider = this.token;
    const pending = Promise.resolve()
      .then(() => provider())
      .then((value) => (value.length > 0 ? value : undefined))
      .finally(() => {
        this.inflightToken = null;
      });
    this.inflightToken = pending;
    return pending;
  }

  /** Sleep that wakes up immediately when the caller aborts. */
  private async pause(ms: number, signal?: AbortSignal): Promise<void> {
    if (!signal) {
      await new Promise<void>((resolve) => setTimeout(resolve, ms));
      return;
    }
    await new Promise<void>((resolve) => {
      const timer = setTimeout(finish, ms);
      function finish(): void {
        clearTimeout(timer);
        signal?.removeEventListener("abort", finish);
        resolve();
      }
      signal.addEventListener("abort", finish, { once: true });
    });
  }

  /** Low-level request executor shared by every operation. */
  async send<T>(method: HttpMethod, template: string, options: CallOptions = {}): Promise<T> {
    const path = this.resolvePath(template, options.pathParams ?? {});
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...(options.query ?? {}) });
    const body = options.body === undefined ? undefined : sanitizeJsonValue(options.body);
    const caller = options.signal;
    if (caller?.aborted) {
      throw new Error(`Request aborted: ${method} ${path}`);
    }
    const token = await this.resolveToken();
    let attempt = 0;
    let lastError: unknown = null;
    const fail = (error: unknown): Error =>
      new Error(
        redactSecrets(
          error instanceof Error && error.message.length > 0 ? error.message : `Request failed: ${method} ${path}`,
          [token]
        )
      );

    while (attempt <= this.maxRetries) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      caller?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(body);
        }
        const response = await this.fetchFn(url, init);
        const parsed = parseBody(await response.text(), response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < this.maxRetries) {
          attempt += 1;
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await this.pause(retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * attempt, caller);
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        // A caller abort is final: never retry or wait on behalf of a cancelled request.
        if (caller?.aborted || attempt >= this.maxRetries) {
          throw fail(error);
        }
        attempt += 1;
        await this.pause(this.baseDelayMs * attempt, caller);
      } finally {
        clearTimeout(timer);
        caller?.removeEventListener("abort", forwardAbort);
      }
    }

    throw fail(lastError);
  }
}

/** Build the SDK endpoint manifest from the operation table. */
export function endpointSpecs(rows: readonly OperationRow[]): readonly { method: string; path: string; operationId: string }[] {
  return rows.map(([method, path, operationId]) => ({ method, path, operationId }));
}

/** Expand compact table rows against shared path prefixes. */
export function expandRows(parts: readonly (readonly OperationRow[])[], bases: Record<string, string>): readonly OperationRow[] {
  return parts.flat().map(
    ([method, path, operationId, name]) =>
      [method, bases[path[0] ?? ""] + path.slice(1), operationId, name] as const
  );
}
