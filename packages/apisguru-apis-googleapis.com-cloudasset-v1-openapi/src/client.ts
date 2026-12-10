/**
 * Zero-dependency TypeScript SDK for the Google Cloud Asset API (v1).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`) so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 *
 * Every `(METHOD, path)` pair declared in the upstream OpenAPI document is
 * implemented here and advertised through {@link SDK_ENDPOINTS}.
 */
import { toQueryParams } from "./query.js";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type JsonObject = { readonly [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null | readonly (string | number)[];

export type QueryParams = { readonly [key: string]: QueryValue };

/** Options shared by every SDK call. */
export interface CallOptions {
  /** Extra query string parameters (including Google's standard `key`, `fields`, `prettyPrint`, ...). */
  readonly query?: QueryParams;
  /** Per-call headers merged over the client defaults. */
  readonly headers?: { readonly [key: string]: string };
  /** Caller supplied cancellation signal combined with the client timeout. */
  readonly signal?: AbortSignal;
}

/** Options for calls that carry a JSON request body. */
export interface BodyOptions extends CallOptions {
  readonly body?: unknown;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly token?: string;
  readonly apiKey?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Query parameters of `effectiveIamPolicies.batchGet`. */
export interface BatchGetEffectiveIamPoliciesQuery {
  /** Required. Full resource names whose effective IAM policies are returned. */
  readonly names: readonly string[];
  readonly prettyPrint?: boolean;
  readonly quotaUser?: string;
  readonly fields?: string;
}

/** Query parameters of `analyzeOrgPolicies`. */
export interface AnalyzeOrgPoliciesQuery {
  /** Required. Constraint name, e.g. `constraints/compute.disableSerialPortAccess`. */
  readonly constraint: string;
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Query parameters of `analyzeOrgPolicyGovernedAssets`. */
export interface AnalyzeOrgPolicyGovernedAssetsQuery {
  /** Required. Constraint name used to analyze governed assets. */
  readonly constraint: string;
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Query parameters of `analyzeOrgPolicyGovernedContainers`. */
export interface AnalyzeOrgPolicyGovernedContainersQuery {
  /** Required. Constraint name used to analyze governed containers. */
  readonly constraint: string;
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

export type SavedQuery = JsonObject;
export type Feed = JsonObject;
export type Operation = JsonObject;
export type Asset = JsonObject;
export type Policy = JsonObject;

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

const DEFAULT_BASE_URL = "https://cloudasset.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 500, 502, 503, 504]);
const UNSAFE_CHARS = /[\u0000-\u001f\u007f]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

/**
 * Encodes one templated path parameter. Google resource names contain `/`
 * separators, so segments are encoded individually while `.` and `..`
 * traversal segments, backslashes and control characters are rejected.
 */
export function encodePathValue(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  if (value.includes("\\") || UNSAFE_CHARS.test(value)) throw new Error(`Unsafe path parameter: ${value}`);
  const segments = value.split("/");
  for (const segment of segments) {
    if (segment === "." || segment === "..") throw new Error(`Unsafe path parameter: ${value}`);
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
}

/** Builds a fully qualified `URL` for a templated path plus query parameters. */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathValue(value);
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url;
}

function parseBody(text: string): Json | undefined {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as Json;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "cloudasset.savedQueries.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "cloudasset.savedQueries.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "cloudasset.savedQueries.patch" },
  { method: "GET", path: "/v1/{parent}/assets", operationId: "cloudasset.assets.list" },
  { method: "GET", path: "/v1/{parent}/feeds", operationId: "cloudasset.feeds.list" },
  { method: "POST", path: "/v1/{parent}/feeds", operationId: "cloudasset.feeds.create" },
  { method: "GET", path: "/v1/{parent}/savedQueries", operationId: "cloudasset.savedQueries.list" },
  { method: "POST", path: "/v1/{parent}/savedQueries", operationId: "cloudasset.savedQueries.create" },
  { method: "GET", path: "/v1/{parent}:batchGetAssetsHistory", operationId: "cloudasset.batchGetAssetsHistory" },
  { method: "POST", path: "/v1/{parent}:exportAssets", operationId: "cloudasset.exportAssets" },
  { method: "POST", path: "/v1/{parent}:queryAssets", operationId: "cloudasset.queryAssets" },
  { method: "GET", path: "/v1/{resource}:analyzeMove", operationId: "cloudasset.analyzeMove" },
  {
    method: "GET",
    path: "/v1/{scope}/effectiveIamPolicies:batchGet",
    operationId: "cloudasset.effectiveIamPolicies.batchGet",
  },
  { method: "GET", path: "/v1/{scope}:analyzeIamPolicy", operationId: "cloudasset.analyzeIamPolicy" },
  {
    method: "POST",
    path: "/v1/{scope}:analyzeIamPolicyLongrunning",
    operationId: "cloudasset.analyzeIamPolicyLongrunning",
  },
  { method: "GET", path: "/v1/{scope}:analyzeOrgPolicies", operationId: "cloudasset.analyzeOrgPolicies" },
  {
    method: "GET",
    path: "/v1/{scope}:analyzeOrgPolicyGovernedAssets",
    operationId: "cloudasset.analyzeOrgPolicyGovernedAssets",
  },
  {
    method: "GET",
    path: "/v1/{scope}:analyzeOrgPolicyGovernedContainers",
    operationId: "cloudasset.analyzeOrgPolicyGovernedContainers",
  },
  { method: "GET", path: "/v1/{scope}:searchAllIamPolicies", operationId: "cloudasset.searchAllIamPolicies" },
  { method: "GET", path: "/v1/{scope}:searchAllResources", operationId: "cloudasset.searchAllResources" },
];

export class CloudAssetClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.token) headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.token)}`;
    if (config.apiKey) headers["X-Goog-Api-Key"] = assertSafeHeader("X-Goog-Api-Key", config.apiKey);
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: BodyOptions
  ): Promise<Json | undefined> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: string | undefined;
      if (options?.body !== undefined) {
        headers.set("Content-Type", "application/json");
        body = JSON.stringify(options.body);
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
        if (response.ok) return parseBody(text);
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(
          `Cloud Asset request ${method} ${pathTemplate} failed with status ${response.status}`,
          response.status,
          parseBody(text)
        );
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  private async request<T extends Json | undefined = Json>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: BodyOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  /** `cloudasset.savedQueries.delete` — DELETE /v1/{name}. */
  deleteSavedQuery(name: string, options?: CallOptions): Promise<Json | undefined> {
    return this.request("DELETE", "/v1/{name}", { name }, options);
  }

  /** `cloudasset.savedQueries.get` — GET /v1/{name}. */
  getSavedQuery(name: string, options?: CallOptions): Promise<SavedQuery> {
    return this.request<SavedQuery>("GET", "/v1/{name}", { name }, options);
  }

  /** `cloudasset.savedQueries.patch` — PATCH /v1/{name}. */
  patchSavedQuery(name: string, body: SavedQuery, options?: CallOptions): Promise<SavedQuery> {
    return this.request<SavedQuery>("PATCH", "/v1/{name}", { name }, { ...options, body });
  }

  /** `cloudasset.assets.list` — GET /v1/{parent}/assets. */
  listAssets(parent: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/assets", { parent }, options);
  }

  /** `cloudasset.feeds.list` — GET /v1/{parent}/feeds. */
  listFeeds(parent: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/feeds", { parent }, options);
  }

  /** `cloudasset.feeds.create` — POST /v1/{parent}/feeds. */
  createFeed(parent: string, body: JsonObject, options?: CallOptions): Promise<Feed> {
    return this.request<Feed>("POST", "/v1/{parent}/feeds", { parent }, { ...options, body });
  }

  /** `cloudasset.savedQueries.list` — GET /v1/{parent}/savedQueries. */
  listSavedQueries(parent: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/savedQueries", { parent }, options);
  }

  /** `cloudasset.savedQueries.create` — POST /v1/{parent}/savedQueries. */
  createSavedQuery(parent: string, body: SavedQuery, options?: CallOptions): Promise<SavedQuery> {
    return this.request<SavedQuery>("POST", "/v1/{parent}/savedQueries", { parent }, { ...options, body });
  }

  /** `cloudasset.batchGetAssetsHistory` — GET /v1/{parent}:batchGetAssetsHistory. */
  batchGetAssetsHistory(parent: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}:batchGetAssetsHistory", { parent }, options);
  }

  /** `cloudasset.exportAssets` — POST /v1/{parent}:exportAssets. */
  exportAssets(parent: string, body: JsonObject, options?: CallOptions): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{parent}:exportAssets", { parent }, { ...options, body });
  }

  /** `cloudasset.queryAssets` — POST /v1/{parent}:queryAssets. */
  queryAssets(parent: string, body: JsonObject, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}:queryAssets", { parent }, { ...options, body });
  }

  /** `cloudasset.analyzeMove` — GET /v1/{resource}:analyzeMove. */
  analyzeMove(resource: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{resource}:analyzeMove", { resource }, options);
  }

  /** `cloudasset.effectiveIamPolicies.batchGet` — GET /v1/{scope}/effectiveIamPolicies:batchGet. */
  batchGetEffectiveIamPolicies(scope: string, params: BatchGetEffectiveIamPoliciesQuery): Promise<JsonObject> {
    const { names, ...rest } = params;
    return this.request<JsonObject>("GET", "/v1/{scope}/effectiveIamPolicies:batchGet", { scope }, {
      query: toQueryParams({ ...rest, names }),
    });
  }

  /** `cloudasset.analyzeIamPolicy` — GET /v1/{scope}:analyzeIamPolicy. */
  analyzeIamPolicy(scope: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{scope}:analyzeIamPolicy", { scope }, options);
  }

  /** `cloudasset.analyzeIamPolicyLongrunning` — POST /v1/{scope}:analyzeIamPolicyLongrunning. */
  analyzeIamPolicyLongrunning(scope: string, body: JsonObject, options?: CallOptions): Promise<Operation> {
    return this.request<Operation>("POST", "/v1/{scope}:analyzeIamPolicyLongrunning", { scope }, { ...options, body });
  }

  /** `cloudasset.analyzeOrgPolicies` — GET /v1/{scope}:analyzeOrgPolicies. */
  analyzeOrgPolicies(scope: string, params: AnalyzeOrgPoliciesQuery): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{scope}:analyzeOrgPolicies", { scope }, {
      query: toQueryParams(params),
    });
  }

  /** `cloudasset.analyzeOrgPolicyGovernedAssets` — GET /v1/{scope}:analyzeOrgPolicyGovernedAssets. */
  analyzeOrgPolicyGovernedAssets(scope: string, params: AnalyzeOrgPolicyGovernedAssetsQuery): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{scope}:analyzeOrgPolicyGovernedAssets", { scope }, {
      query: toQueryParams(params),
    });
  }

  /** `cloudasset.analyzeOrgPolicyGovernedContainers` — GET /v1/{scope}:analyzeOrgPolicyGovernedContainers. */
  analyzeOrgPolicyGovernedContainers(
    scope: string,
    params: AnalyzeOrgPolicyGovernedContainersQuery
  ): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{scope}:analyzeOrgPolicyGovernedContainers", { scope }, {
      query: toQueryParams(params),
    });
  }

  /** `cloudasset.searchAllIamPolicies` — GET /v1/{scope}:searchAllIamPolicies. */
  searchAllIamPolicies(scope: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{scope}:searchAllIamPolicies", { scope }, options);
  }

  /** `cloudasset.searchAllResources` — GET /v1/{scope}:searchAllResources. */
  searchAllResources(scope: string, options?: CallOptions): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{scope}:searchAllResources", { scope }, options);
  }
}

export function createClient(config: ClientConfig = {}): CloudAssetClient {
  return new CloudAssetClient(config);
}
