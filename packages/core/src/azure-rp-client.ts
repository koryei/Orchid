/**
 * Generic, table-driven client for Azure resource-provider SDKs.
 *
 * A package declares one row per OpenAPI operation (`[method, path,
 * operationId]`); this client installs a camelCase method per row, expands
 * `{placeholders}` through the hardening guards, applies the default
 * `api-version` query parameter, adds bearer auth, and retries throttled or
 * transient responses with `Retry-After`-aware backoff.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { DATASHARE_DEFAULT_API_VERSION, DATASHARE_RETRYABLE_STATUS } from "./datashare-kit";
import {
  assertCleanHeaderValue,
  assertRequestHeaderName,
  assertSafeApiBaseUrl,
  assertSafeJsonPayload,
  assertSafePathSegment,
  redactWithSecrets,
  type RpQueryValue,
} from "./azure-rp-guards";
import { splitRpInput } from "./azure-rp-dispatch";

export type { RpQueryValue } from "./azure-rp-guards";

/** One table row: `[method, path, operationId]` for an OpenAPI operation. */
export type RpRow = readonly [method: string, path: string, operationId: string];

/** One OpenAPI operation of the manifest. */
export interface RpEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the client depends on (Web Standard subset). */
export type RpFetch = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Constructor options accepted by {@link RpClient}. */
export interface RpClientOptions {
  baseUrl?: string;
  apiVersion?: string;
  accessToken?: string;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetch?: RpFetch;
}

/** Per-call options. */
export interface RpRequestOptions {
  signal?: AbortSignal;
}

/** Path, query and body bag accepted by the generic operation runner. */
export interface RpOperationInput {
  path?: Readonly<Record<string, string>>;
  query?: Readonly<Record<string, RpQueryValue>>;
  body?: unknown;
}

/** Runtime shape of one table-driven method. */
export type RpDispatch = (input?: Record<string, unknown>, options?: RpRequestOptions) => Promise<unknown>;

/** Error thrown for non-2xx responses or malformed payloads. */
export class RpApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const PATH_PARAM = /\{([^}]+)\}/g;
const RETRYABLE_STATUS: ReadonlySet<number> = new Set(DATASHARE_RETRYABLE_STATUS);

/** Semantic role of an operation, for example `accounts.get`. */
export function rpRoleOf(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  const lower = (value: string): string => `${value.charAt(0).toLowerCase()}${value.slice(1)}`;
  return `${lower(group)}.${lower(action)}`;
}

/** camelCase SDK method name derived from an operation id. */
export function rpMethodName(operationId: string): string {
  const [group = "", action = ""] = operationId.split("_");
  return `${group.charAt(0).toLowerCase()}${group.slice(1)}${action.charAt(0).toUpperCase()}${action.slice(1)}`;
}

/** Expands `{name}` placeholders with hardened, URL-encoded values. */
export function expandRpPath(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(PATH_PARAM, (_match, rawName: string) => {
    const value = values[rawName];
    if (value === undefined) {
      throw new Error(`Missing required path parameter: ${rawName}`);
    }
    return assertSafePathSegment(value, rawName);
  });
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
    return JSON.parse(text) as unknown;
  } catch {
    if (ok) {
      throw new RpApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function queryText(value: RpQueryValue): string | undefined {
  if (value === undefined || value === null || value === "") {
    return undefined;
  }
  return String(value);
}

/** Table-driven client for an Azure resource provider. */
export class RpClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: RpFetch;
  private readonly byOperation: ReadonlyMap<string, RpEndpoint>;
  private readonly byRole: ReadonlyMap<string, string>;

  constructor(options: RpClientOptions, endpoints: readonly RpEndpoint[]) {
    this.baseUrl = assertSafeApiBaseUrl(options.baseUrl ?? "https://management.azure.com")
      .toString()
      .replace(/\/$/, "");
    this.apiVersion = options.apiVersion ?? DATASHARE_DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    for (const [name, value] of Object.entries(this.headers)) {
      assertRequestHeaderName(name);
      assertCleanHeaderValue(value);
    }
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.byOperation = new Map(endpoints.map((endpoint) => [endpoint.operationId, endpoint]));
    this.byRole = new Map(endpoints.map((endpoint) => [rpRoleOf(endpoint.operationId), endpoint.operationId]));
    const self = this as unknown as Record<string, RpDispatch>;
    for (const endpoint of endpoints) {
      self[rpMethodName(endpoint.operationId)] = (input, callOptions) =>
        this.invoke(endpoint.operationId, splitRpInput(endpoint, input), callOptions);
    }
  }

  /** Builds a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, RpQueryValue>): URL {
    const base = assertSafeApiBaseUrl(this.baseUrl);
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base.toString().replace(/\/$/, "")}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    if (url.username !== "" || url.password !== "") {
      throw new Error("URL must not embed credentials (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      const text = queryText(value);
      if (text !== undefined) {
        url.searchParams.set(key, text);
      }
    }
    return url;
  }

  /** Resolves the endpoint of an `operationId`. */
  operation(operationId: string): RpEndpoint {
    const found = this.byOperation.get(operationId);
    if (!found) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return found;
  }

  /** Resolves the endpoint of a semantic role such as `accounts.get`. */
  operationByRole(role: string): RpEndpoint {
    const operationId = this.byRole.get(role);
    if (operationId === undefined) {
      throw new Error(`Unknown operation role: ${role}`);
    }
    return this.operation(operationId);
  }

  /** Executes an OpenAPI operation by `operationId`. */
  async invoke<T = unknown>(
    operationId: string,
    input: RpOperationInput = {},
    options: RpRequestOptions = {}
  ): Promise<T> {
    const endpoint = this.operation(operationId);
    const path = expandRpPath(endpoint.path, input.path ?? {});
    const query: Record<string, RpQueryValue> = { ...(input.query ?? {}) };
    if (query["api-version"] === undefined) {
      query["api-version"] = this.apiVersion;
    }
    return this.request<T>(endpoint.method, path, query, input.body, options);
  }

  /** Executes an operation by semantic role with path and query values. */
  async call<T = unknown>(role: string, input: RpOperationInput = {}, options: RpRequestOptions = {}): Promise<T> {
    const endpoint = this.operationByRole(role);
    return this.invoke<T>(endpoint.operationId, input, options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, RpQueryValue>,
    body: unknown,
    options: RpRequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    if (body !== undefined) {
      assertSafeJsonPayload(body, "request body");
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          assertRequestHeaderName(key);
          headers.set(key, assertCleanHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${assertCleanHeaderValue(this.accessToken)}`);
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new RpApiError(
          redactWithSecrets(`HTTP ${response.status} for ${method} ${path}`, [this.accessToken]),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof RpApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        if (error instanceof Error) {
          throw new Error(redactWithSecrets(error.message, [this.accessToken]));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(redactWithSecrets(lastError.message, [this.accessToken]));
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
