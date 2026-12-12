/**
 * Zero-dependency TypeScript SDK for the Azure Migrate V2 API
 * (`apisguru-apis-azure.com-migrate-2019-10-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every operation is one short row of the operation table; the typed methods,
 * `SDK_ENDPOINTS` and the request pipeline are all driven by that table, so no
 * endpoint is written out twice.
 */
import { isAborted } from "./abort";
import {
  ApiError,
  isUnsafeKey,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathParam,
  stripUnsafeKeys,
} from "./security";
import { OPTIONS_ONLY, PARAMS_AND_BODY, PARAMS_ONLY, ROWS } from "./table";
import type { ClientOptions, FetchLike, PathValue, QueryValue, RequestOptions } from "./options";

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2019-10-01";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", status, redactSecrets(text));
    }
    return redactSecrets(text);
  }
}

/** One in-flight token refresh, shared by every concurrent request. */
interface TokenFlight {
  readonly promise: Promise<string | undefined>;
}

/**
 * Typed client for the Azure Migrate V2 API.
 *
 * Every operation is reachable both as a named method (`client.getProject`,
 * `client.listMachines`, ...) and generically through `client.call(operationId)`.
 *
 * @example
 * const client = new OrchidClient({ accessToken: token, subscriptionId });
 * const projects = await client.listProjects({ resourceGroupName: "rg" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly subscriptionId: string;
  private readonly apiVersion: string;
  private readonly accessToken: ClientOptions["accessToken"];
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenFlight: TokenFlight | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.subscriptionId = options.subscriptionId ?? "";
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path template. */
  buildUrl(
    pathTemplate: string,
    pathParams: Record<string, PathValue> = {},
    query: Record<string, QueryValue> = {}
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    if (!pathTemplate.startsWith("/") || pathTemplate.includes("://") || /^\/\//.test(pathTemplate)) {
      throw new Error("Path template must be a same-origin absolute path");
    }
    if (/\.\.(\/|$)/.test(pathTemplate)) {
      throw new Error("Path template must not contain traversal segments");
    }
    const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = key === "subscriptionId" && pathParams[key] === undefined ? this.subscriptionId : pathParams[key];
      if (value === undefined || value === "") {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin || url.host !== base.host) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (isUnsafeKey(key)) {
        throw new Error(`Unsafe query parameter name: ${key}`);
      }
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Invoke any operation of the document by its `operationId`. */
  call(
    operationId: string,
    params: Record<string, PathValue> = {},
    body?: unknown,
    options: RequestOptions = {}
  ): Promise<unknown> {
    const row = ROWS.find((entry) => entry[2] === operationId);
    if (!row) {
      return Promise.reject(new Error(`Unknown operation: ${operationId}`));
    }
    return this.request(row[0], row[1], params, body, options);
  }

  /**
   * Resolve the bearer token. Concurrent callers share a single in-flight
   * refresh so a token endpoint is never hit twice in parallel and a rotated
   * token can never be overwritten by a stale response.
   */
  private async resolveToken(): Promise<string | undefined> {
    if (typeof this.accessToken !== "function") {
      return this.accessToken;
    }
    if (this.tokenFlight === null) {
      const provider = this.accessToken;
      const flight: TokenFlight = {
        promise: Promise.resolve()
          .then(() => provider())
          .then((token) => {
            this.tokenFlight = null;
            return token;
          })
          .catch((error: unknown) => {
            this.tokenFlight = null;
            throw error;
          }),
      };
      this.tokenFlight = flight;
    }
    return this.tokenFlight.promise;
  }

  private async request<T>(
    method: string,
    pathTemplate: string,
    pathParams: Record<string, PathValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(pathTemplate, pathParams, {
      "api-version": options.apiVersion ?? this.apiVersion,
    });
    const payload = body === undefined ? undefined : JSON.stringify(stripUnsafeKeys(body));
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (isAborted(options)) {
        throw lastError ?? new Error(`Request aborted: ${method} ${pathTemplate}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (options.acceptLanguage) {
          headers.set("Accept-Language", sanitizeHeaderValue(options.acceptLanguage));
        }
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", sanitizeHeaderValue(`Bearer ${token}`));
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok, response.status);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${pathTemplate}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries && !isAborted(options)) {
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
    throw new Error(`Request failed: ${method} ${pathTemplate}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

const CLIENT_PROTO = OrchidClient.prototype as unknown as Record<string, unknown>;
for (const [, , operationId, name, kind] of ROWS) {
  CLIENT_PROTO[name] = function generated(this: OrchidClient, a?: unknown, b?: unknown, c?: unknown): Promise<unknown> {
    const options = (kind === PARAMS_AND_BODY ? c : kind === PARAMS_ONLY ? b : a) as RequestOptions | undefined;
    return this.call(
      operationId,
      (kind === OPTIONS_ONLY ? {} : a) as Record<string, PathValue>,
      kind === PARAMS_AND_BODY ? b : undefined,
      options ?? {}
    );
  };
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
