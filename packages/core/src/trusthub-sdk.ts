/**
 * Generic, table-driven Trusthub-style SDK engine.
 *
 * A package declares only its endpoint table and its domain types; the request
 * pipeline, the parameter mapping, the retry policy, the generated method
 * surface and the Web-Standards transport all live here, so a generated SDK
 * stays a thin declaration instead of a hand-written client.
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers, AbortController.
 */
import {
  assertBaseUrl,
  assertHeaderName,
  assertHeaderValue,
  assertSafeKey,
  encodeSegment,
  redact,
} from "./trusthub-security";

/** JSON document values used for free-form resource attributes. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };

/** Values accepted by form encoded request bodies. */
export type FormValue = string | number | boolean | null | undefined | JsonValue;
/** Form encoded request body. */
export type FormBody = { readonly [key: string]: FormValue };
/** Query string parameters. */
export type QueryParams = { readonly [key: string]: string | number | boolean | undefined | null };

/** HTTP methods used by the Trusthub API. */
export type HttpMethod = "GET" | "POST" | "DELETE";

/** A single OpenAPI operation exposed by an SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Signature of a `fetch` compatible implementation. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A resource returned by the API. */
export type Resource = { readonly [key: string]: JsonValue };

/** Decoded payload returned by an API call. */
export interface ResourceResult {
  readonly [key: string]: unknown;
  readonly results?: readonly ResourceResult[];
}

/** A single page of a list resource. */
export interface Page<T = Resource> {
  readonly meta?: {
    readonly first_page_url?: string;
    readonly key?: string;
    readonly next_page_url?: string | null;
    readonly page?: number;
    readonly page_size?: number;
    readonly previous_page_url?: string | null;
    readonly url?: string;
  };
  readonly results?: readonly T[];
}

/** Standard list paging parameters. */
export interface PageOptions {
  /** How many resources to return in each list page. */
  readonly pageSize?: number;
  /** The page index. This value is simply for client state. */
  readonly page?: number;
  /** The page token, provided by the API. */
  readonly pageToken?: string;
}

/** Per request options. */
export interface RequestOptions {
  readonly query?: QueryParams;
  readonly form?: FormBody;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

/** SDK client configuration. */
export interface ClientConfig {
  readonly baseUrl?: string;
  readonly accountSid?: string;
  readonly authToken?: string;
  readonly bearerToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Error raised for non 2xx API responses. */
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

/** How a table row maps the trailing method argument onto the request. */
export type ParamKind = "list" | "body";

/** One row of an endpoint table: `[method, path template, operationId, kind]`. */
export type EndpointRowShape = readonly [string, string, string, ParamKind?];

/** One generated client method: path parameters first, then the payload. */
export type ClientMethod = (...args: readonly unknown[]) => Promise<ResourceResult>;

/** Base request pipeline shared by every generated client method. */
export interface ClientCore {
  readonly baseUrl: string;
  request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T>;
}

/** Camel case SDK method name of an operation id. */
export type MethodName<K extends string> = K extends `${infer Head}${infer Rest}` ? `${Lowercase<Head>}${Rest}` : K;

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);

function encodeBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Resolve a path template against a base URL, percent-encoding every path
 * parameter and refusing values that could escape the configured origin.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = assertBaseUrl(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodeSegment(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(assertSafeKey(key), String(value));
    }
  }
  return url;
}

function formItem(value: JsonValue): string {
  return typeof value === "object" && value !== null ? JSON.stringify(value) : String(value);
}

/**
 * Serialize a form body, dropping `undefined` values and expanding arrays.
 * Prototype-polluting keys are refused instead of being written to the wire.
 */
export function encodeForm(form: FormBody): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(form)) {
    assertSafeKey(key);
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) params.append(key, formItem(item));
    } else if (typeof value === "object") {
      params.append(key, JSON.stringify(value));
    } else {
      params.append(key, String(value));
    }
  }
  return params.toString();
}

/** Camel case SDK parameter name to the wire name used by the API. */
export function wireName(key: string): string {
  return key.charAt(0).toUpperCase() + key.slice(1);
}

/** OpenAPI operation id to its camel case SDK method name. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Path parameter names, in template order. */
export function pathParamNames(path: string): string[] {
  return [...path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/** Build the request options of one table row from its trailing argument. */
export function optionsFor(
  kind: ParamKind | undefined,
  params: Record<string, FormValue> | undefined
): RequestOptions | undefined {
  if (!params || !kind) return undefined;
  if (kind === "body") return { form: params };
  const query: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) query[wireName(key)] = String(value);
  }
  return { query };
}

/** Constructor shape of a generated client. */
export type TrusthubClientConstructor = new (config?: ClientConfig) => TrusthubClientBase;

/**
 * Client for a Trusthub-style REST API.
 *
 * Every endpoint row becomes one method named after the camel case of its
 * `operationId`, all backed by the single {@link TrusthubClientBase.request}
 * request pipeline.
 */
export class TrusthubClientBase {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly secrets: readonly string[];
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}, rows: readonly EndpointRowShape[] = [], defaultBaseUrl = "") {
    this.baseUrl = assertBaseUrl(config.baseUrl ?? defaultBaseUrl).toString().replace(/\/+$/, "");
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const secrets: string[] = [];
    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[assertHeaderName(key)] = assertHeaderValue(key, value);
    }
    if (config.bearerToken) {
      headers.Authorization = `Bearer ${assertHeaderValue("Authorization", config.bearerToken)}`;
      secrets.push(config.bearerToken);
    } else if (config.accountSid && config.authToken) {
      headers.Authorization = `Basic ${encodeBase64(`${config.accountSid}:${config.authToken}`)}`;
      secrets.push(config.authToken);
    }
    if (config.authToken) secrets.push(config.authToken);
    this.secrets = secrets;
    this.defaultHeaders = headers;

    const self = this as unknown as Record<string, ClientMethod>;
    for (const [method, path, operationId, kind] of rows) {
      const names = pathParamNames(path);
      self[methodName(operationId)] = async (...args: readonly unknown[]): Promise<ResourceResult> => {
        const pathParams: Record<string, string> = {};
        for (const [index, name] of names.entries()) pathParams[name] = String(args[index]);
        const params = args[names.length] as Record<string, FormValue> | undefined;
        return this.request<ResourceResult>(method as HttpMethod, path, pathParams, optionsFor(kind, params));
      };
    }
  }

  /** Scrub every configured secret from a message or payload. */
  private scrub(text: string): string {
    return redact(text, this.secrets);
  }

  /**
   * Perform one API request, retrying 429/502/503/504 with `Retry-After`
   * aware exponential backoff and decoding a JSON payload.
   */
  async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(assertHeaderName(key), assertHeaderValue(key, value));
      }
      let body: string | undefined;
      if (options?.form !== undefined) {
        headers.set("Content-Type", "application/x-www-form-urlencoded");
        body = encodeForm(options.form);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        const text = await response.text();
        if (response.ok) return parseBody(text) as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        const redacted = this.scrub(text);
        throw new ApiError(`Trusthub request failed with status ${response.status}`, response.status, parseBody(redacted));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) {
          if (error instanceof Error) throw new Error(this.scrub(error.message));
          throw error;
        }
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }
}

/** Build a client class that installs one method per endpoint row. */
export function defineTrusthubClient(
  rows: readonly EndpointRowShape[],
  defaultBaseUrl: string
): TrusthubClientConstructor {
  return class extends TrusthubClientBase {
    constructor(config: ClientConfig = {}) {
      super(config, rows, defaultBaseUrl);
    }
  };
}

/** Create a client instance from a generated client class. */
export function createClientFrom<T>(ctor: new (config?: ClientConfig) => T, config: ClientConfig = {}): T {
  return new ctor(config);
}
