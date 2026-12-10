/**
 * Zero-dependency TypeScript SDK for the Google Security Command Center API (v1beta1).
 *
 * Uses only Web Standards (`fetch`, `URL`, `Headers`, `AbortController`), so the
 * same code runs in browsers, Bun, Deno and Node 18+ without polyfills.
 */

/** JSON-compatible value accepted by request/response payloads. */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

/** HTTP verbs used by the Security Command Center API. */
export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

/** Query-string value accepted by {@link QueryParams}. */
export type QueryValue = string | number | boolean | undefined | null;

/** Query-string map; `undefined` and `null` entries are dropped. */
export type QueryParams = { readonly [key: string]: QueryValue };

/** Injectable fetch implementation, defaulting to `globalThis.fetch`. */
export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options shared by every generated method. */
export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

/** Client construction options. */
export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

/** Query parameters for `organizations.sources.get`. */
export interface SourcesGetQuery {
  readonly filter?: string;
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Query parameters for `organizations.sources.list` and similar list calls. */
export interface ListQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Query parameters for `organizations.assets.list`. */
export interface AssetsListQuery extends ListQuery {
  readonly compareDuration?: string;
  readonly fieldMask?: string;
  readonly filter?: string;
  readonly orderBy?: string;
  readonly readTime?: string;
}

/** Query parameters for `organizations.sources.findings.list`. */
export interface FindingsListQuery extends ListQuery {
  readonly fieldMask?: string;
  readonly filter?: string;
  readonly orderBy?: string;
  readonly readTime?: string;
}

/** Query parameters for `organizations.sources.findings.updateSecurityMarks`. */
export interface UpdateSecurityMarksQuery {
  readonly startTime?: string;
  readonly updateMask?: string;
}

/** Query parameters for `organizations.sources.findings.create`. */
export interface CreateFindingQuery {
  readonly findingId?: string;
}

/** Error thrown for non-2xx responses once retries are exhausted. */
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

const DEFAULT_BASE_URL = "https://securitycenter.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) {
    throw new Error(`Unsafe characters in header ${name}`);
  }
  return value;
}

/**
 * Encodes a path parameter. Google resource names such as
 * `organizations/123/sources/456` keep their `/` separators, while every
 * individual segment is percent-encoded and traversal segments are rejected.
 */
export function encodePathValue(value: string): string {
  if (value.length === 0) throw new Error("Empty path parameter");
  if (UNSAFE_CHARS.test(value) || value.includes("\\")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return value
    .split("/")
    .map((segment) => {
      if (segment === "" || segment === "." || segment === "..") {
        throw new Error(`Unsafe path parameter segment in: ${value}`);
      }
      return encodeURIComponent(segment);
    })
    .join("/");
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

/** Builds the absolute request URL for a path template and parameters. */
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
  if (url.origin !== base.origin) {
    throw new Error("Resolved URL escaped the configured origin");
  }
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
    }
  }
  return url;
}

/** Every operation of the Security Command Center v1beta1 API. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v1beta1/{name}", operationId: "securitycenter.organizations.sources.get" },
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "securitycenter.organizations.operations.delete" },
  {
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "securitycenter.organizations.sources.findings.updateSecurityMarks",
  },
  { method: "POST", path: "/v1beta1/{name}:cancel", operationId: "securitycenter.organizations.operations.cancel" },
  {
    method: "POST",
    path: "/v1beta1/{name}:setState",
    operationId: "securitycenter.organizations.sources.findings.setState",
  },
  { method: "GET", path: "/v1beta1/{parent}/assets", operationId: "securitycenter.organizations.assets.list" },
  { method: "POST", path: "/v1beta1/{parent}/assets:group", operationId: "securitycenter.organizations.assets.group" },
  {
    method: "POST",
    path: "/v1beta1/{parent}/assets:runDiscovery",
    operationId: "securitycenter.organizations.assets.runDiscovery",
  },
  {
    method: "GET",
    path: "/v1beta1/{parent}/findings",
    operationId: "securitycenter.organizations.sources.findings.list",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/findings",
    operationId: "securitycenter.organizations.sources.findings.create",
  },
  {
    method: "POST",
    path: "/v1beta1/{parent}/findings:group",
    operationId: "securitycenter.organizations.sources.findings.group",
  },
  { method: "GET", path: "/v1beta1/{parent}/sources", operationId: "securitycenter.organizations.sources.list" },
  { method: "POST", path: "/v1beta1/{parent}/sources", operationId: "securitycenter.organizations.sources.create" },
  {
    method: "POST",
    path: "/v1beta1/{resource}:getIamPolicy",
    operationId: "securitycenter.organizations.sources.getIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:setIamPolicy",
    operationId: "securitycenter.organizations.sources.setIamPolicy",
  },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "securitycenter.organizations.sources.testIamPermissions",
  },
];

/** Security Command Center v1beta1 client. */
export class SecurityCenterClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly apiKey: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.apiKey = config.apiKey;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.accessToken) {
      headers.Authorization = `Bearer ${assertSafeHeader("Authorization", config.accessToken)}`;
    }
    this.defaultHeaders = headers;
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<unknown> {
    const query: QueryParams | undefined = this.apiKey
      ? { key: this.apiKey, ...options?.query }
      : options?.query;
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, query);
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
        const response = await this.fetchImpl(url.toString(), {
          method,
          headers,
          body,
          signal: controller.signal,
        });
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
          `Security Command Center request failed with status ${response.status}`,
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

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: { readonly [key: string]: string },
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  /** `securitycenter.organizations.sources.get` */
  organizationsSourcesGet(name: string, params?: SourcesGetQuery): Promise<Json> {
    return this.request<Json>("GET", "/v1beta1/{name}", { name }, {
      query: { filter: params?.filter, pageSize: params?.pageSize, pageToken: params?.pageToken },
    });
  }

  /** `securitycenter.organizations.operations.delete` */
  organizationsOperationsDelete(name: string): Promise<Json> {
    return this.request<Json>("DELETE", "/v1beta1/{name}", { name });
  }

  /** `securitycenter.organizations.sources.findings.updateSecurityMarks` */
  organizationsSourcesFindingsUpdateSecurityMarks(
    name: string,
    body: Json,
    params?: UpdateSecurityMarksQuery
  ): Promise<Json> {
    return this.request<Json>("PATCH", "/v1beta1/{name}", { name }, {
      query: { startTime: params?.startTime, updateMask: params?.updateMask },
      body,
    });
  }

  /** `securitycenter.organizations.operations.cancel` */
  organizationsOperationsCancel(name: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{name}:cancel", { name }, { body });
  }

  /** `securitycenter.organizations.sources.findings.setState` */
  organizationsSourcesFindingsSetState(name: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{name}:setState", { name }, { body });
  }

  /** `securitycenter.organizations.assets.list` */
  organizationsAssetsList(parent: string, params?: AssetsListQuery): Promise<Json> {
    return this.request<Json>("GET", "/v1beta1/{parent}/assets", { parent }, {
      query: {
        compareDuration: params?.compareDuration,
        fieldMask: params?.fieldMask,
        filter: params?.filter,
        orderBy: params?.orderBy,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
        readTime: params?.readTime,
      },
    });
  }

  /** `securitycenter.organizations.assets.group` */
  organizationsAssetsGroup(parent: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{parent}/assets:group", { parent }, { body });
  }

  /** `securitycenter.organizations.assets.runDiscovery` */
  organizationsAssetsRunDiscovery(parent: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{parent}/assets:runDiscovery", { parent }, { body });
  }

  /** `securitycenter.organizations.sources.findings.list` */
  organizationsSourcesFindingsList(parent: string, params?: FindingsListQuery): Promise<Json> {
    return this.request<Json>("GET", "/v1beta1/{parent}/findings", { parent }, {
      query: {
        fieldMask: params?.fieldMask,
        filter: params?.filter,
        orderBy: params?.orderBy,
        pageSize: params?.pageSize,
        pageToken: params?.pageToken,
        readTime: params?.readTime,
      },
    });
  }

  /** `securitycenter.organizations.sources.findings.create` */
  organizationsSourcesFindingsCreate(parent: string, body: Json, params?: CreateFindingQuery): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{parent}/findings", { parent }, {
      query: { findingId: params?.findingId },
      body,
    });
  }

  /** `securitycenter.organizations.sources.findings.group` */
  organizationsSourcesFindingsGroup(parent: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{parent}/findings:group", { parent }, { body });
  }

  /** `securitycenter.organizations.sources.list` */
  organizationsSourcesList(parent: string, params?: ListQuery): Promise<Json> {
    return this.request<Json>("GET", "/v1beta1/{parent}/sources", { parent }, {
      query: { pageSize: params?.pageSize, pageToken: params?.pageToken },
    });
  }

  /** `securitycenter.organizations.sources.create` */
  organizationsSourcesCreate(parent: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{parent}/sources", { parent }, { body });
  }

  /** `securitycenter.organizations.sources.getIamPolicy` */
  organizationsSourcesGetIamPolicy(resource: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{resource}:getIamPolicy", { resource }, { body });
  }

  /** `securitycenter.organizations.sources.setIamPolicy` */
  organizationsSourcesSetIamPolicy(resource: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{resource}:setIamPolicy", { resource }, { body });
  }

  /** `securitycenter.organizations.sources.testIamPermissions` */
  organizationsSourcesTestIamPermissions(resource: string, body: Json): Promise<Json> {
    return this.request<Json>("POST", "/v1beta1/{resource}:testIamPermissions", { resource }, { body });
  }
}

/** Creates a {@link SecurityCenterClient}. */
export function createClient(config: ClientConfig = {}): SecurityCenterClient {
  return new SecurityCenterClient(config);
}
