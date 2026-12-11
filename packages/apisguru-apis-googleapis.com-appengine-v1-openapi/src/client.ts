/**
 * Zero-dependency TypeScript SDK for the App Engine Admin API
 * (`apisguru-apis-googleapis.com-appengine-v1-openapi`).
 *
 * Every operation is described once in `ROUTES` (see `./routes`); the exported
 * `SDK_ENDPOINTS` manifest, the typed client methods and the MCP catalogue are
 * all derived from that single compact table. Only Web Standards are used:
 * `fetch`, `URL`, `Headers` and `AbortController`.
 */

import { assertHeaderName, assertHeaderSafe, pathSegment, queryValue, serializeBody } from "./guards";
import { ROUTES, type Route } from "./routes";

export { ROUTES, SDK_ENDPOINTS, type EndpointSpec, type Route } from "./routes";

export {
  MAX_BODY_DEPTH,
  MAX_BODY_LENGTH,
  MAX_QUERY_LENGTH,
  MAX_SEGMENT_LENGTH,
  assertHeaderName,
  assertHeaderSafe,
  assertSafeJson,
  isDangerousKey,
  pathSegment,
  queryValue,
  serializeBody,
} from "./guards";

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a JSON request body. */
export type BodyValue = Record<string, unknown> | readonly unknown[];

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as `Authorization` (never echoed in errors). */
  token?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Query parameters shared by every App Engine operation. */
export interface GlobalParams {
  /** V1 error format (`1` or `2`). */
  dollarXgafv?: string;
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for the response (`json`, `media`, `proto`). */
  alt?: string;
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota quotaUser. */
  quotaUser?: string;
  /** Upload protocol (`raw`, `multipart`). */
  uploadProtocol?: string;
  /** Legacy upload protocol (`media`, `multipart`). */
  uploadType?: string;
}

/** Path parameters, per-operation query parameters and global query parameters. */
export type Params = Record<string, string | number | boolean | undefined> & GlobalParams;

/** One precise `method(args)` signature per route, keyed by client method name. */
export interface Signatures {
  appsCreate: (body?: BodyValue, global?: GlobalParams, options?: RequestOptions) => Promise<unknown>;
  appsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  appsPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  authorizedCertificatesPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  authorizedDomainsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  domainMappingsDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  domainMappingsPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  ingressRulesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  ingressRulesCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  ingressRulesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  ingressRulesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  ingressRulesPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  ingressRulesBatchUpdate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  locationsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  locationsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  operationsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  operationsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  servicesPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  versionsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  versionsCreate: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  versionsDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  versionsGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  versionsPatch: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  instancesList: (params: Params, options?: RequestOptions) => Promise<unknown>;
  instancesDelete: (params: Params, options?: RequestOptions) => Promise<unknown>;
  instancesGet: (params: Params, options?: RequestOptions) => Promise<unknown>;
  instancesDebug: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  appsListRuntimes: (params: Params, options?: RequestOptions) => Promise<unknown>;
  appsRepair: (params: Params, body?: BodyValue, options?: RequestOptions) => Promise<unknown>;
  projectsLocationsApplicationsAuthorizedDomainsList: (params: Params, options?: RequestOptions) => Promise<unknown>;
}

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

const DEFAULT_BASE_URL = "https://appengine.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const TEMPLATE = /\{(\w+)\}/g;
const ALLOWED_PROTOCOLS = new Set(["https:", "http:"]);

/** Global query parameters as `[wire name, params field]` pairs. */
const GLOBAL_QUERY: readonly (readonly [string, string])[] = [
  ["$.xgafv", "dollarXgafv"],
  ["access_token", "accessToken"],
  ["alt", "alt"],
  ["callback", "callback"],
  ["fields", "fields"],
  ["key", "key"],
  ["oauth_token", "oauthToken"],
  ["prettyPrint", "prettyPrint"],
  ["quotaUser", "quotaUser"],
  ["upload_protocol", "uploadProtocol"],
  ["uploadType", "uploadType"],
];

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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/** Project global plus operation-specific query parameters onto wire names. */
function mergeQuery(
  params: Record<string, QueryValue> | undefined,
  names: readonly string[] | undefined
): Record<string, QueryValue> {
  const query: Record<string, QueryValue> = {};
  for (const [wire, field] of GLOBAL_QUERY) {
    query[wire] = params?.[field];
  }
  for (const name of names ?? []) {
    query[name] = params?.[name];
  }
  return query;
}

/** Normalise the polymorphic method arguments into params, body and options. */
function requestArgs(
  args: readonly unknown[],
  route: Route
): { params: Record<string, QueryValue>; body: BodyValue | undefined; options: RequestOptions } {
  if (route.f) {
    return {
      params: (args[1] as Record<string, QueryValue> | undefined) ?? {},
      body: args[0] as BodyValue | undefined,
      options: (args[2] as RequestOptions | undefined) ?? {},
    };
  }
  return {
    params: (args[0] as Record<string, QueryValue> | undefined) ?? {},
    body: route.b ? (args[1] as BodyValue | undefined) : undefined,
    options: (args[route.b ? 2 : 1] as RequestOptions | undefined) ?? {},
  };
}

/** Parse and validate the configured API root (origin pinning). */
function resolveBase(baseUrl: string): { base: string; origin: string } {
  const trimmed = baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error("Invalid base URL");
  }
  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    throw new Error(`Unsupported protocol: ${parsed.protocol}`);
  }
  if (parsed.username !== "" || parsed.password !== "") {
    throw new Error("Base URL must not contain credentials");
  }
  return { base: trimmed, origin: parsed.origin };
}

/**
 * Typed client for the App Engine Admin API.
 *
 * @example
 * const client = new OrchidClient();
 * const app = await client.appsGet({ appsId: "myapp" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly token: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    const install = this as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    for (const route of ROUTES) {
      install[route.c] = (...args: unknown[]): Promise<unknown> => {
        const { params, body, options: callOptions } = requestArgs(args, route);
        const pathParams: Record<string, string> = {};
        for (const token of route.p.match(TEMPLATE) ?? []) {
          const key = token.slice(1, -1);
          const value = params[key];
          if (value !== undefined) {
            pathParams[key] = String(value);
          }
        }
        return this.send(route.m, route.p, pathParams, mergeQuery(params, route.q), body, callOptions);
      };
    }
  }

  /** Build a same-origin URL for a template path plus query parameters. */
  buildUrl(
    template: string,
    pathParams: Record<string, string> = {},
    query?: Record<string, QueryValue>
  ): URL {
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(template) || template.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const { base, origin } = resolveBase(this.baseUrl);
    const resolved = template.replace(TEMPLATE, (_match, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return pathSegment(value);
    });
    if (resolved.includes("{") || resolved.includes("}")) {
      throw new Error(`Unresolved path template: ${template}`);
    }
    const url = new URL(`${base}${resolved.startsWith("/") ? resolved : `/${resolved}`}`);
    if (!ALLOWED_PROTOCOLS.has(url.protocol)) {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, queryValue(value));
      }
    }
    return url;
  }

  /** Build the request headers, rejecting CRLF/control-character injection. */
  private buildHeaders(method: string, hasBody: boolean): Headers {
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.headers)) {
      headers.set(assertHeaderName(key), assertHeaderSafe(value));
    }
    if (this.token !== undefined) {
      headers.set("Authorization", `Bearer ${assertHeaderSafe(this.token, "auth token")}`);
    }
    headers.set("Accept", "application/json");
    headers.set("X-Orchid-Method", assertHeaderSafe(method, "method"));
    if (hasBody) {
      headers.set("Content-Type", "application/json");
    }
    return headers;
  }

  private async send(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: BodyValue | undefined,
    options: RequestOptions
  ): Promise<unknown> {
    const url = this.buildUrl(template, pathParams, query);
    const hasBody = body !== undefined;
    const payload = hasBody ? serializeBody(body) : undefined;
    const headers = this.buildHeaders(method, hasBody);
    if (options.signal?.aborted) {
      throw new Error(`Request aborted: ${method} ${template}`);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      if (options.signal?.aborted) {
        throw new Error(`Request aborted: ${method} ${template}`);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (options.signal?.aborted || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(this.baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/**
 * Instance surface of {@link OrchidClient}: the constructor installs one typed
 * method per `ROUTES` entry, declared here for static type safety.
 */
export interface OrchidClient extends Signatures {}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
