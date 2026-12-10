/**
 * Zero-dependency TypeScript SDK for the Google API Discovery Service
 * (`apisguru-apis-googleapis.com-discovery-v1-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/apis", operationId: "discovery.apis.list" },
  { method: "GET", path: "/apis/{api}/{version}/rest", operationId: "discovery.apis.getRest" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Data format selector shared by every operation. */
export type AltFormat = "json";

/** Common Google API query parameters accepted by every operation. */
export interface CommonParams {
  /** Data format for the response. */
  alt?: AltFormat;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying your project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauth_token?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Opaque string representing a user for quota purposes (max 40 chars). */
  quotaUser?: string;
  /** Deprecated. Use quotaUser instead. */
  userIp?: string;
}

/** Parameters of `GET /apis`. */
export interface ListApisParams extends CommonParams {
  /** Only include APIs with the given name. */
  name?: string;
  /** Return only the preferred version of an API. */
  preferred?: boolean;
}

/** Parameters of `GET /apis/{api}/{version}/rest`. */
export interface GetRestParams extends CommonParams {
  /** The name of the API. */
  api: string;
  /** The version of the API. */
  version: string;
}

/** Links to 16x16 and 32x32 icons representing an API. */
export interface DirectoryIcons {
  readonly x16?: string;
  readonly x32?: string;
}

/** A single directory entry, one per api/version pair. */
export interface DirectoryItem {
  readonly description?: string;
  readonly discoveryLink?: string;
  readonly discoveryRestUrl?: string;
  readonly documentationLink?: string;
  readonly icons?: DirectoryIcons;
  readonly id?: string;
  readonly kind?: string;
  readonly labels?: readonly string[];
  readonly name?: string;
  readonly preferred?: boolean;
  readonly title?: string;
  readonly version?: string;
}

/** Response of `GET /apis`. */
export interface DirectoryList {
  readonly discoveryVersion?: string;
  readonly items?: readonly DirectoryItem[];
  readonly kind?: string;
}

/** A JSON-schema fragment as described by the Discovery document. */
export interface JsonSchema {
  readonly $ref?: string;
  readonly additionalProperties?: JsonSchema;
  readonly annotations?: { readonly required?: readonly string[] };
  readonly deprecated?: boolean;
  readonly description?: string;
  readonly enum?: readonly string[];
  readonly enumDeprecated?: readonly boolean[];
  readonly enumDescriptions?: readonly string[];
  readonly format?: string;
  readonly id?: string;
  readonly items?: JsonSchema;
  readonly location?: string;
  readonly maximum?: string;
  readonly minimum?: string;
  readonly pattern?: string;
  readonly properties?: Readonly<Record<string, JsonSchema>>;
  readonly readOnly?: boolean;
  readonly repeated?: boolean;
  readonly required?: boolean;
  readonly type?: string;
  readonly variant?: {
    readonly discriminant?: string;
    readonly map?: readonly { readonly $ref?: string; readonly type_value?: string }[];
  };
}

/** An individual REST method description. */
export interface RestMethod {
  readonly deprecated?: boolean;
  readonly description?: string;
  readonly etagRequired?: boolean;
  readonly flatPath?: string;
  readonly httpMethod?: string;
  readonly id?: string;
  readonly mediaUpload?: {
    readonly accept?: readonly string[];
    readonly maxSize?: string;
    readonly protocols?: {
      readonly resumable?: { readonly multipart?: boolean; readonly path?: string };
      readonly simple?: { readonly multipart?: boolean; readonly path?: string };
    };
  };
  readonly parameterOrder?: readonly string[];
  readonly parameters?: Readonly<Record<string, JsonSchema>>;
  readonly path?: string;
  readonly request?: { readonly $ref?: string; readonly parameterName?: string };
  readonly response?: { readonly $ref?: string };
  readonly scopes?: readonly string[];
  readonly supportsMediaDownload?: boolean;
  readonly supportsMediaUpload?: boolean;
  readonly supportsSubscription?: boolean;
  readonly useMediaDownloadService?: boolean;
}

/** An individual resource description. */
export interface RestResource {
  readonly deprecated?: boolean;
  readonly methods?: Readonly<Record<string, RestMethod>>;
  readonly resources?: Readonly<Record<string, RestResource>>;
}

/** A location-based endpoint object for an API. */
export interface RestEndpoint {
  readonly deprecated?: boolean;
  readonly description?: string;
  readonly endpointUrl?: string;
  readonly location?: string;
}

/** Response of `GET /apis/{api}/{version}/rest`. */
export interface RestDescription {
  readonly auth?: {
    readonly oauth2?: {
      readonly scopes?: Readonly<Record<string, { readonly description?: string }>>;
    };
  };
  readonly basePath?: string;
  readonly baseUrl?: string;
  readonly batchPath?: string;
  readonly canonicalName?: string;
  readonly description?: string;
  readonly discoveryVersion?: string;
  readonly documentationLink?: string;
  readonly endpoints?: readonly RestEndpoint[];
  readonly etag?: string;
  readonly exponentialBackoffDefault?: boolean;
  readonly features?: readonly string[];
  readonly icons?: DirectoryIcons;
  readonly id?: string;
  readonly kind?: string;
  readonly labels?: readonly string[];
  readonly methods?: Readonly<Record<string, RestMethod>>;
  readonly name?: string;
  readonly ownerDomain?: string;
  readonly ownerName?: string;
  readonly packagePath?: string;
  readonly parameters?: Readonly<Record<string, JsonSchema>>;
  readonly protocol?: string;
  readonly resources?: Readonly<Record<string, RestResource>>;
  readonly revision?: string;
  readonly rootUrl?: string;
  readonly schemas?: Readonly<Record<string, JsonSchema>>;
  readonly servicePath?: string;
  readonly title?: string;
  readonly version?: string;
  readonly version_module?: boolean;
}

/** Constructor options for {@link DiscoveryClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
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

const DEFAULT_BASE_URL = "https://www.googleapis.com/discovery/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function toQuery(params: Record<string, QueryValue>): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      out[key] = value;
    }
  }
  return out;
}

/**
 * Typed client for the Google API Discovery Service.
 *
 * @example
 * const client = new DiscoveryClient({ key: "..." });
 * const directory = await client.listApis({ preferred: true });
 */
export class DiscoveryClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly apiKey: string | undefined;

  constructor(options: ClientOptions & { apiKey?: string } = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.apiKey = options.apiKey;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const merged = toQuery(query ?? {});
    if (this.apiKey !== undefined && merged.key === undefined) {
      merged.key = this.apiKey;
    }
    for (const [key, value] of Object.entries(merged)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /apis` — retrieve the list of APIs supported at this endpoint. */
  async listApis(
    params: ListApisParams = {},
    options: RequestOptions = {}
  ): Promise<DirectoryList> {
    const { name, preferred, ...common } = params;
    return this.request<DirectoryList>(
      "GET",
      "/apis",
      {},
      toQuery({ ...common, name, preferred }),
      options
    );
  }

  /** `GET /apis/{api}/{version}/rest` — retrieve the description of one API version. */
  async getRest(
    params: GetRestParams,
    options: RequestOptions = {}
  ): Promise<RestDescription> {
    const { api, version, ...common } = params;
    return this.request<RestDescription>(
      "GET",
      "/apis/{api}/{version}/rest",
      { api, version },
      toQuery(common),
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");

        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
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

/** Convenience factory mirroring `new DiscoveryClient(options)`. */
export function createClient(options: ClientOptions & { apiKey?: string } = {}): DiscoveryClient {
  return new DiscoveryClient(options);
}
