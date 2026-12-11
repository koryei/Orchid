/**
 * Zero-dependency TypeScript SDK for AWS IoT TwinMaker (2021-11-29).
 *
 * Every operation lives in one table (`./endpoints`) and one shared request
 * function performs the HTTP work using Web Standards only: fetch, URL,
 * URLSearchParams, Headers and AbortController.
 */
import { OPS } from "./endpoints";
import {
  UnsafeRequestError,
  assertSafeHeader,
  assertSafeHeaders,
  assertSafePath,
  assertSafeToken,
  redactToken,
} from "./security";

export { UnsafeRequestError } from "./security";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** A query string value; arrays expand to repeated parameters. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/**
 * Credential source used by the client.
 *
 * `refreshToken` may be called concurrently by many in-flight requests; the
 * client guarantees at most one refresh call is running at any time
 * (single-flight) and hands the fresh token to every waiter.
 */
export interface TokenProvider {
  getToken(): string | null | Promise<string | null>;
  refreshToken(): Promise<string>;
}

/** Configuration for the client. */
export interface TwinMakerClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxRetryDelayMs?: number;
  auth?: TokenProvider;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class TwinMakerApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly body: unknown
  ) {
    super(message);
    this.name = "TwinMakerApiError";
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://iottwinmaker.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const MAX_RETRY_DELAY_MS = 2000;

type Row = (typeof OPS)[number];
type Lower<S extends string> = S extends `${infer A}${infer B}` ? `${Lowercase<A>}${B}` : S;

/** Every SDK method, keyed by the lower-cased operation id. */
export type ClientApi = {
  [R in Row as Lower<R[0]>]-?: (...args: unknown[]) => Promise<JsonObject>;
};

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPS.map(([operationId, method, path]) => ({
  method,
  path,
  operationId,
}));

/**
 * Percent-encodes one path parameter so it can never traverse the path.
 * Dot segments are refused because `encodeURIComponent` leaves them intact.
 */
export function segment(value: string): string {
  if (value.length === 0) {
    throw new UnsafeRequestError("path parameter must not be empty");
  }
  if (value === "." || value === ".." || /^(?:\.|%2e){1,2}$/i.test(value)) {
    throw new UnsafeRequestError("path parameter must not be a dot segment");
  }
  return encodeURIComponent(value);
}

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute,
 * backslash-smuggled or traversal paths that would escape the base origin
 * (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const origin = new URL(baseUrl).origin;
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new UnsafeRequestError("Refusing to send a request to a foreign origin");
  }
  assertSafePath(relative);
  return origin + relative;
}

/** Appends query parameters to `path`, keeping any fragment at the end. */
export function appendQuery(path: string, params: Record<string, QueryValue>): string {
  const entries: Array<[string, string]> = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        entries.push([key, String(item)]);
      }
      continue;
    }
    entries.push([key, String(value)]);
  }
  if (entries.length === 0) {
    return path;
  }
  const hash = path.indexOf("#");
  const head = hash < 0 ? path : path.slice(0, hash);
  const tail = hash < 0 ? "" : path.slice(hash);
  return `${head}${head.includes("?") ? "&" : "?"}${new URLSearchParams(entries).toString()}${tail}`;
}

/**
 * Parses an HTTP `Retry-After` header (delta-seconds or an HTTP date) into a
 * delay in milliseconds. Returns `null` when the header is absent or invalid.
 */
export function parseRetryAfter(value: string | null): number | null {
  const text = value === null ? "" : value.trim();
  if (text.length === 0) {
    return null;
  }
  const seconds = Number(text);
  if (Number.isFinite(seconds)) {
    return seconds >= 0 ? seconds * 1000 : null;
  }
  const at = Date.parse(text);
  return Number.isNaN(at) ? null : Math.max(0, at - Date.now());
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
  return ms <= 0 ? Promise.resolve() : new Promise((resolve) => setTimeout(resolve, ms));
}

function backoff(attempt: number, retryAfterMs: number | null, capMs: number): number {
  return Math.min(retryAfterMs ?? 50 * 2 ** attempt, capMs);
}

/**
 * Builds one TwinMaker client: transport (timeouts, abort signals, retries,
 * single-flight token refresh) plus one method per OpenAPI operation.
 */
function makeClient(config: TwinMakerClientConfig = {}): TwinMakerClient {
  const base = (
    config.baseUrl ?? `https://iottwinmaker.${config.region ?? DEFAULT_REGION}.amazonaws.com`
  ).replace(/\/+$/, "");
  const maxRetries = config.maxRetries ?? 2;
  const capMs = config.maxRetryDelayMs ?? MAX_RETRY_DELAY_MS;
  const timeoutMs = config.timeoutMs ?? 15_000;
  const fetchImpl = config.fetch ?? globalThis.fetch;
  assertSafeHeaders(config.headers);
  let pendingRefresh: Promise<string> | null = null;

  const buildUrl = (path: string): string => resolveSameOrigin(base, path);

  /**
   * Single-flight refresh: concurrent 401s share one refresh call instead of
   * stampeding the identity provider.
   */
  const refresh = (): Promise<string> => {
    const auth = config.auth;
    if (auth === undefined) {
      return Promise.reject(new Error("no token provider configured"));
    }
    if (pendingRefresh === null) {
      const running = auth.refreshToken().finally(() => {
        if (pendingRefresh === running) {
          pendingRefresh = null;
        }
      });
      pendingRefresh = running;
    }
    return pendingRefresh;
  };

  /** Performs one endpoint call with retries, timeouts and token refresh. */
  const request = async (
    method: string,
    operationId: string,
    path: string,
    body?: JsonObject,
    query?: Record<string, QueryValue>,
    options?: RequestOptions
  ): Promise<JsonObject> => {
    const url = buildUrl(query === undefined ? path : appendQuery(path, query));
    const payload = body === undefined ? undefined : JSON.stringify(body);
    const external = options?.signal ?? config.signal;
    assertSafeHeaders(options?.headers);
    let attempt = 0;
    let refreshed = false;
    let token: string | null = null;

    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers({
          "Content-Type": "application/json",
          Accept: "application/json",
          ...config.headers,
          ...options?.headers,
        });
        token = config.auth === undefined ? null : await config.auth.getToken();
        if (token !== null && !headers.has("Authorization")) {
          headers.set("Authorization", `Bearer ${assertSafeToken(token)}`);
        }
        for (const [name, value] of headers) {
          assertSafeHeader(name, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await fetchImpl(url, init);
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as JsonObject;
        }
        if (response.status === 401 && config.auth !== undefined && !refreshed) {
          refreshed = true;
          await refresh();
          continue;
        }
        if (
          RETRYABLE.has(response.status) &&
          attempt < maxRetries &&
          external?.aborted !== true
        ) {
          await sleep(
            backoff(attempt++, parseRetryAfter(response.headers.get("Retry-After")), capMs)
          );
          continue;
        }
        throw new TwinMakerApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof TwinMakerApiError || external?.aborted === true) {
          throw error;
        }
        if (attempt >= maxRetries) {
          const message = error instanceof Error ? error.message : String(error);
          const safe = redactToken(message, token);
          if (safe === message) {
            throw error;
          }
          throw new Error(safe);
        }
        await sleep(backoff(attempt++, null, capMs));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  };

  const methods: Record<string, (...args: unknown[]) => Promise<JsonObject>> = {};
  for (const [id, method, path, pathParams, bodyMode, queryKeys] of OPS) {
    methods[id.charAt(0).toLowerCase() + id.slice(1)] = async (...args) => {
      let at = 0;
      let slot = 0;
      const values: string[] = [];
      for (let i = 0; i < pathParams; i += 1) {
        values.push(String(args[at++]));
      }
      const payload = bodyMode === 0 ? undefined : ((args[at++] ?? {}) as JsonObject);
      const query =
        queryKeys.length === 0 ? undefined : (args[at++] as Record<string, QueryValue> | undefined);
      const filled = path.replace(/\{[^}]+\}/g, () => segment(values[slot++] ?? ""));
      return request(
        method,
        id,
        filled,
        payload,
        query,
        args[at] as RequestOptions | undefined
      );
    };
  }

  return { buildUrl, ...methods } as unknown as TwinMakerClient;
}

/** The TwinMaker client: transport plus one method per OpenAPI operation. */
export type TwinMakerClient = { buildUrl(path: string): string } & ClientApi;

/** Constructs a TwinMaker client with the given configuration. */
export const TwinMakerClient: new (config?: TwinMakerClientConfig) => TwinMakerClient =
  makeClient as unknown as new (config?: TwinMakerClientConfig) => TwinMakerClient;

/** Creates a client with the given configuration. */
export function createClient(config: TwinMakerClientConfig = {}): TwinMakerClient {
  return new TwinMakerClient(config);
}
