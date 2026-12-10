/**
 * Zero-dependency TypeScript SDK for the Google API Keys API (v2).
 * Built exclusively on Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryParams = Record<string, unknown>;

export interface JsonObject {
  [key: string]: unknown;
}

export interface GoogleQueryParams {
  "$.xgafv"?: "1" | "2";
  access_token?: string;
  alt?: "json" | "media" | "proto";
  callback?: string;
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  upload_protocol?: string;
  uploadType?: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  token?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
}

export interface Status {
  code?: number;
  message?: string;
  details?: JsonObject[];
}

export interface Operation {
  name?: string;
  metadata?: JsonObject;
  done?: boolean;
  error?: Status;
  response?: JsonObject;
}

export interface V2AndroidApplication {
  packageName?: string;
  sha1Fingerprint?: string;
}

export interface V2AndroidKeyRestrictions {
  allowedApplications?: V2AndroidApplication[];
}

export interface V2ApiTarget {
  methods?: string[];
  service?: string;
}

export interface V2BrowserKeyRestrictions {
  allowedReferrers?: string[];
}

export interface V2IosKeyRestrictions {
  allowedBundleIds?: string[];
}

export interface V2ServerKeyRestrictions {
  allowedIps?: string[];
}

export interface V2Restrictions {
  androidKeyRestrictions?: V2AndroidKeyRestrictions;
  apiTargets?: V2ApiTarget[];
  browserKeyRestrictions?: V2BrowserKeyRestrictions;
  iosKeyRestrictions?: V2IosKeyRestrictions;
  serverKeyRestrictions?: V2ServerKeyRestrictions;
}

export interface V2Key {
  name?: string;
  uid?: string;
  displayName?: string;
  keyString?: string;
  createTime?: string;
  updateTime?: string;
  deleteTime?: string;
  etag?: string;
  annotations?: Record<string, string>;
  restrictions?: V2Restrictions;
}

export interface V2GetKeyStringResponse {
  keyString?: string;
}

export interface V2ListKeysResponse {
  keys?: V2Key[];
  nextPageToken?: string;
}

export interface V2LookupKeyResponse {
  name?: string;
  parent?: string;
}

export interface V2UndeleteKeyRequest {
  [key: string]: never;
}

export interface ListKeysOptions extends GoogleQueryParams {
  pageSize?: number;
  pageToken?: string;
  showDeleted?: boolean;
}

export interface CreateKeyOptions extends GoogleQueryParams {
  keyId?: string;
}

export interface PatchKeyOptions extends GoogleQueryParams {
  updateMask?: string;
}

export interface DeleteKeyOptions extends GoogleQueryParams {
  etag?: string;
}

export interface LookupKeyOptions extends GoogleQueryParams {
  keyString?: string;
}

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/v2/keys:lookupKey", operationId: "apikeys.keys.lookupKey" },
  { method: "DELETE", path: "/v2/{name}", operationId: "apikeys.projects.locations.keys.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "apikeys.projects.locations.keys.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "apikeys.projects.locations.keys.patch" },
  {
    method: "GET",
    path: "/v2/{name}/keyString",
    operationId: "apikeys.projects.locations.keys.getKeyString",
  },
  {
    method: "POST",
    path: "/v2/{name}:undelete",
    operationId: "apikeys.projects.locations.keys.undelete",
  },
  { method: "GET", path: "/v2/{parent}/keys", operationId: "apikeys.projects.locations.keys.list" },
  { method: "POST", path: "/v2/{parent}/keys", operationId: "apikeys.projects.locations.keys.create" },
];

export const DEFAULT_BASE_URL = "https://apikeys.googleapis.com";

interface RequestOptions {
  query?: object;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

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

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/**
 * Google resource names are hierarchical ("projects/1/locations/global/keys/x"),
 * so slashes stay structural: each segment is percent-encoded individually and
 * dot segments are rejected to block path traversal.
 */
function encodeResourceName(value: string): string {
  const segments = value.split("/");
  return segments
    .map((segment) => {
      if (segment === "." || segment === "..") {
        throw new Error("Path parameter contains a traversal segment");
      }
      return encodeURIComponent(segment);
    })
    .join("/");
}

function fillPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^{}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeResourceName(value);
  });
}

function buildUrl(baseUrl: string, path: string, query: object): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
      continue;
    }
    url.searchParams.set(key, String(value));
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ApiKeysClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;
  private readonly apiKey: string | undefined;
  private token: string | undefined;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.token = options.token;
    this.apiKey = options.apiKey;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  /** Stores a bearer token used for subsequent requests. */
  setToken(token: string | undefined): void {
    this.token = token;
  }

  private async request<T>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const query: QueryParams = { ...(options.query ?? {}) };
    if (this.apiKey && query.key === undefined) query.key = this.apiKey;
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      headers.set("Accept", "application/json");
      if (this.token) headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
      for (const [key, value] of Object.entries({ ...this.headers, ...options.headers })) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: BodyInit | undefined;
      if (options.body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(options.body);
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        const retryable =
          response.status === 429 ||
          response.status === 502 ||
          response.status === 503 ||
          response.status === 504;
        if (retryable && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** GET /v2/keys:lookupKey */
  lookupKey(options: LookupKeyOptions = {}): Promise<V2LookupKeyResponse> {
    return this.request<V2LookupKeyResponse>("GET", "/v2/keys:lookupKey", { query: options });
  }

  /** DELETE /v2/{name} */
  deleteKey(name: string, options: DeleteKeyOptions = {}): Promise<Operation> {
    return this.request<Operation>("DELETE", fillPath("/v2/{name}", { name }), { query: options });
  }

  /** GET /v2/{name} */
  getKey(name: string, options: GoogleQueryParams = {}): Promise<V2Key> {
    return this.request<V2Key>("GET", fillPath("/v2/{name}", { name }), { query: options });
  }

  /** PATCH /v2/{name} */
  patchKey(name: string, body: V2Key, options: PatchKeyOptions = {}): Promise<Operation> {
    return this.request<Operation>("PATCH", fillPath("/v2/{name}", { name }), {
      body,
      query: options,
    });
  }

  /** GET /v2/{name}/keyString */
  getKeyString(name: string, options: GoogleQueryParams = {}): Promise<V2GetKeyStringResponse> {
    return this.request<V2GetKeyStringResponse>(
      "GET",
      fillPath("/v2/{name}/keyString", { name }),
      { query: options }
    );
  }

  /** POST /v2/{name}:undelete */
  undeleteKey(
    name: string,
    body: V2UndeleteKeyRequest = {},
    options: GoogleQueryParams = {}
  ): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v2/{name}:undelete", { name }), {
      body,
      query: options,
    });
  }

  /** GET /v2/{parent}/keys */
  listKeys(parent: string, options: ListKeysOptions = {}): Promise<V2ListKeysResponse> {
    return this.request<V2ListKeysResponse>("GET", fillPath("/v2/{parent}/keys", { parent }), {
      query: options,
    });
  }

  /** POST /v2/{parent}/keys */
  createKey(parent: string, body: V2Key, options: CreateKeyOptions = {}): Promise<Operation> {
    return this.request<Operation>("POST", fillPath("/v2/{parent}/keys", { parent }), {
      body,
      query: options,
    });
  }
}

export function createClient(options: ClientOptions = {}): ApiKeysClient {
  return new ApiKeysClient(options);
}
