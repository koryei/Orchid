/**
 * Zero-dependency TypeScript SDK for the Certificate Authority Service API (v1).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { SDK_ENDPOINTS, type EndpointSpec } from "./endpoints";

export { SDK_ENDPOINTS, type EndpointSpec };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A loose JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link PrivateCaClient}. */
export interface ClientOptions {
  /** API root; defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Bearer token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 100). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  /** Query parameters appended to the request URL. */
  query?: Record<string, QueryValue>;
  /** JSON request body. */
  body?: unknown;
  /** Caller cancellation signal. */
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

const DEFAULT_BASE_URL = "https://privateca.googleapis.com";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const UNSAFE_PATH = /(\.\.|\\|%2e|%2f|[\u0000-\u001f\u007f])/i;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Validate and encode one path parameter.
 *
 * Google resource names legitimately contain `/` (e.g. `projects/p/locations/l`),
 * so each segment is encoded separately while traversal, encoded separators,
 * backslashes and control characters are rejected outright.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  if (UNSAFE_PATH.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return raw.split("/").map((segment) => encodeURIComponent(segment)).join("/");
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, status: number): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (status >= 200 && status < 300) {
      throw new ApiError("Malformed JSON response", status, text);
    }
    return text;
  }
}

/**
 * Typed client for the Certificate Authority Service API.
 *
 * @example
 * const client = new PrivateCaClient({ accessToken });
 * const pool = await client.call("privateca.projects.locations.caPools.list", {
 *   path: { parent: "projects/demo/locations/us-central1" },
 * });
 */
export class PrivateCaClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 100;
    this.fetchFn = options.fetch ?? globalThis.fetch;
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
      return sanitizePathParam(key, value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Look up the manifest entry for an operation id. */
  endpoint(operationId: string): EndpointSpec {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return found;
  }

  /** Execute any operation of the API by id with path, query and body inputs. */
  async call<T = JsonObject>(
    operationId: string,
    params: {
      path?: Record<string, PathValue>;
      query?: Record<string, QueryValue>;
      body?: unknown;
      signal?: AbortSignal;
    } = {}
  ): Promise<T> {
    const endpoint = this.endpoint(operationId);
    return this.request<T>(endpoint.method, endpoint.path, params.path ?? {}, {
      query: params.query,
      body: params.body,
      signal: params.signal,
    });
  }

  /** `POST /v1/{caPool}:fetchCaCerts` (`privateca.projects.locations.caPools.fetchCaCerts`). */
  fetchCaCerts(caPool: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{caPool}:fetchCaCerts", { caPool }, options);
  }

  /** `GET /v1/{name}` (`privateca.projects.locations.operations.get`). */
  getOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}", { name }, options);
  }

  /** `DELETE /v1/{name}` (`privateca.projects.locations.operations.delete`). */
  deleteOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1/{name}", { name }, options);
  }

  /** `PATCH /v1/{name}` (`privateca.projects.locations.certificateTemplates.patch`). */
  patchCertificateTemplate(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("PATCH", "/v1/{name}", { name }, options);
  }

  /** `GET /v1/{name}/locations` (`privateca.projects.locations.list`). */
  listLocations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/locations", { name }, options);
  }

  /** `GET /v1/{name}/operations` (`privateca.projects.locations.operations.list`). */
  listOperations(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}/operations", { name }, options);
  }

  /** `POST /v1/{name}:activate` (`privateca.projects.locations.caPools.certificateAuthorities.activate`). */
  activateCertificateAuthority(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:activate", { name }, options);
  }

  /** `POST /v1/{name}:cancel` (`privateca.projects.locations.operations.cancel`). */
  cancelOperation(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:cancel", { name }, options);
  }

  /** `POST /v1/{name}:disable` (`privateca.projects.locations.caPools.certificateAuthorities.disable`). */
  disableCertificateAuthority(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:disable", { name }, options);
  }

  /** `POST /v1/{name}:enable` (`privateca.projects.locations.caPools.certificateAuthorities.enable`). */
  enableCertificateAuthority(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:enable", { name }, options);
  }

  /** `GET /v1/{name}:fetch` (`privateca.projects.locations.caPools.certificateAuthorities.fetch`). */
  fetchCertificateAuthorityCsr(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{name}:fetch", { name }, options);
  }

  /** `POST /v1/{name}:revoke` (`privateca.projects.locations.caPools.certificates.revoke`). */
  revokeCertificate(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:revoke", { name }, options);
  }

  /** `POST /v1/{name}:undelete` (`privateca.projects.locations.caPools.certificateAuthorities.undelete`). */
  undeleteCertificateAuthority(name: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{name}:undelete", { name }, options);
  }

  /** `GET /v1/{parent}/caPools` (`privateca.projects.locations.caPools.list`). */
  listCaPools(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/caPools", { parent }, options);
  }

  /** `POST /v1/{parent}/caPools` (`privateca.projects.locations.caPools.create`). */
  createCaPool(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/caPools", { parent }, options);
  }

  /** `GET /v1/{parent}/certificateAuthorities` (`privateca.projects.locations.caPools.certificateAuthorities.list`). */
  listCertificateAuthorities(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/certificateAuthorities", { parent }, options);
  }

  /** `POST /v1/{parent}/certificateAuthorities` (`privateca.projects.locations.caPools.certificateAuthorities.create`). */
  createCertificateAuthority(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/certificateAuthorities", { parent }, options);
  }

  /** `GET /v1/{parent}/certificateRevocationLists` (`privateca.projects.locations.caPools.certificateAuthorities.certificateRevocationLists.list`). */
  listCertificateRevocationLists(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/certificateRevocationLists", { parent }, options);
  }

  /** `GET /v1/{parent}/certificateTemplates` (`privateca.projects.locations.certificateTemplates.list`). */
  listCertificateTemplates(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/certificateTemplates", { parent }, options);
  }

  /** `POST /v1/{parent}/certificateTemplates` (`privateca.projects.locations.certificateTemplates.create`). */
  createCertificateTemplate(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/certificateTemplates", { parent }, options);
  }

  /** `GET /v1/{parent}/certificates` (`privateca.projects.locations.caPools.certificates.list`). */
  listCertificates(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{parent}/certificates", { parent }, options);
  }

  /** `POST /v1/{parent}/certificates` (`privateca.projects.locations.caPools.certificates.create`). */
  createCertificate(parent: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{parent}/certificates", { parent }, options);
  }

  /** `GET /v1/{resource}:getIamPolicy` (`privateca.projects.locations.certificateTemplates.getIamPolicy`). */
  getCertificateTemplateIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/v1/{resource}:getIamPolicy", { resource }, options);
  }

  /** `POST /v1/{resource}:setIamPolicy` (`privateca.projects.locations.certificateTemplates.setIamPolicy`). */
  setCertificateTemplateIamPolicy(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{resource}:setIamPolicy", { resource }, options);
  }

  /** `POST /v1/{resource}:testIamPermissions` (`privateca.projects.locations.certificateTemplates.testIamPermissions`). */
  testCertificateTemplateIamPermissions(resource: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v1/{resource}:testIamPermissions", { resource }, options);
  }

  /** Low-level request helper used by {@link call} and typed methods. */
  async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, options.query);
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
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.status);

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

/** Convenience factory mirroring `new PrivateCaClient(options)`. */
export function createClient(options: ClientOptions = {}): PrivateCaClient {
  return new PrivateCaClient(options);
}
