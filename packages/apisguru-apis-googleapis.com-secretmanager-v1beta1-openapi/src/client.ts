/**
 * Zero-dependency TypeScript SDK for the Google Secret Manager API
 * (`apisguru-apis-googleapis.com-secretmanager-v1beta1-openapi`).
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
  { method: "DELETE", path: "/v1beta1/{name}", operationId: "secretmanager.projects.secrets.delete" },
  { method: "GET", path: "/v1beta1/{name}", operationId: "secretmanager.projects.secrets.versions.get" },
  { method: "PATCH", path: "/v1beta1/{name}", operationId: "secretmanager.projects.secrets.patch" },
  { method: "GET", path: "/v1beta1/{name}/locations", operationId: "secretmanager.projects.locations.list" },
  { method: "GET", path: "/v1beta1/{name}:access", operationId: "secretmanager.projects.secrets.versions.access" },
  { method: "POST", path: "/v1beta1/{name}:destroy", operationId: "secretmanager.projects.secrets.versions.destroy" },
  { method: "POST", path: "/v1beta1/{name}:disable", operationId: "secretmanager.projects.secrets.versions.disable" },
  { method: "POST", path: "/v1beta1/{name}:enable", operationId: "secretmanager.projects.secrets.versions.enable" },
  { method: "GET", path: "/v1beta1/{parent}/secrets", operationId: "secretmanager.projects.secrets.list" },
  { method: "POST", path: "/v1beta1/{parent}/secrets", operationId: "secretmanager.projects.secrets.create" },
  { method: "GET", path: "/v1beta1/{parent}/versions", operationId: "secretmanager.projects.secrets.versions.list" },
  { method: "POST", path: "/v1beta1/{parent}:addVersion", operationId: "secretmanager.projects.secrets.addVersion" },
  { method: "GET", path: "/v1beta1/{resource}:getIamPolicy", operationId: "secretmanager.projects.secrets.getIamPolicy" },
  { method: "POST", path: "/v1beta1/{resource}:setIamPolicy", operationId: "secretmanager.projects.secrets.setIamPolicy" },
  {
    method: "POST",
    path: "/v1beta1/{resource}:testIamPermissions",
    operationId: "secretmanager.projects.secrets.testIamPermissions",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Arbitrary JSON request payload. */
export type JsonBody = Record<string, unknown>;

/** Generic JSON response object returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** A Secret Manager secret resource. */
export interface Secret {
  readonly name?: string;
  readonly createTime?: string;
  readonly labels?: Record<string, string>;
  readonly replication?: JsonObject;
  readonly [key: string]: unknown;
}

/** A Secret Manager secret version resource. */
export interface SecretVersion {
  readonly name?: string;
  readonly createTime?: string;
  readonly destroyTime?: string;
  readonly state?: string;
  readonly [key: string]: unknown;
}

/** Response of `GET /v1beta1/{name}:access`. */
export interface AccessSecretVersionResponse {
  readonly name?: string;
  readonly payload?: { readonly data?: string };
  readonly [key: string]: unknown;
}

/** Response of `GET /v1beta1/{parent}/secrets`. */
export interface ListSecretsResponse {
  readonly secrets?: readonly Secret[];
  readonly nextPageToken?: string;
  readonly totalSize?: number;
  readonly [key: string]: unknown;
}

/** Response of `GET /v1beta1/{parent}/versions`. */
export interface ListSecretVersionsResponse {
  readonly versions?: readonly SecretVersion[];
  readonly nextPageToken?: string;
  readonly totalSize?: number;
  readonly [key: string]: unknown;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional OAuth access token sent as `Authorization: Bearer`. */
  accessToken?: string;
  /** Optional API key sent as the `key` query parameter. */
  apiKey?: string;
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

/** Common Google API query parameters. */
export interface CommonParams {
  /** V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Partial response field selector. */
  fields?: string;
  /** API key. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota purposes string. */
  quotaUser?: string;
  /** Upload protocol. */
  uploadProtocol?: string;
  /** Legacy upload protocol. */
  uploadType?: string;
}

/** Pagination parameters shared by list operations. */
export interface PaginationParams {
  pageSize?: number;
  pageToken?: string;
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

const DEFAULT_BASE_URL = "https://secretmanager.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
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

/** Percent-encode a path parameter value, keeping `/` separators of resource names. */
function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

/** Expand `{param}` placeholders of a path template. */
export function expandPath(template: string, params: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodePathValue(value);
  });
}

/** Collect common query parameters into snake_case query keys. */
function commonQuery(params: CommonParams | undefined, accessToken: string | undefined, apiKey: string | undefined) {
  const query: Record<string, QueryValue> = {};
  if (!params && !accessToken && !apiKey) {
    return query;
  }
  query["$.xgafv"] = params?.xgafv;
  query.access_token = params?.accessToken ?? (params?.oauthToken ? undefined : accessToken);
  query.alt = params?.alt;
  query.callback = params?.callback;
  query.fields = params?.fields;
  query.key = params?.key ?? apiKey;
  query.oauth_token = params?.oauthToken;
  query.prettyPrint = params?.prettyPrint;
  query.quotaUser = params?.quotaUser;
  query.upload_protocol = params?.uploadProtocol;
  query.uploadType = params?.uploadType;
  return query;
}

/**
 * Typed client for the Google Secret Manager API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.TOKEN });
 * const secrets = await client.listSecrets("projects/demo");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    const origin = new URL(base).origin;
    if (url.origin !== origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1beta1/{name}` — deletes a Secret. */
  async deleteSecret(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v1beta1/{name}", { name }, commonQuery(params, this.accessToken, this.apiKey), undefined, options);
  }

  /** `GET /v1beta1/{name}` — gets metadata for a SecretVersion. */
  async getSecretVersion(name: string, params: CommonParams = {}, options: RequestOptions = {}): Promise<SecretVersion> {
    return this.request<SecretVersion>("GET", "/v1beta1/{name}", { name }, commonQuery(params, this.accessToken, this.apiKey), undefined, options);
  }

  /** `PATCH /v1beta1/{name}` — updates metadata of an existing Secret. */
  async patchSecret(
    name: string,
    body: Secret,
    updateMask?: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Secret> {
    const query = { ...commonQuery(params, this.accessToken, this.apiKey), updateMask };
    return this.request<Secret>("PATCH", "/v1beta1/{name}", { name }, query, body, options);
  }

  /** `GET /v1beta1/{name}/locations` — lists supported locations. */
  async listLocations(
    name: string,
    params: CommonParams & PaginationParams & { filter?: string } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const query = {
      ...commonQuery(params, this.accessToken, this.apiKey),
      filter: params.filter,
      pageSize: params.pageSize,
      pageToken: params.pageToken,
    };
    return this.request<JsonObject>("GET", "/v1beta1/{name}/locations", { name }, query, undefined, options);
  }

  /** `GET /v1beta1/{name}:access` — accesses a SecretVersion, returning the secret data. */
  async accessSecretVersion(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<AccessSecretVersionResponse> {
    return this.request<AccessSecretVersionResponse>(
      "GET",
      "/v1beta1/{name}:access",
      { name },
      commonQuery(params, this.accessToken, this.apiKey),
      undefined,
      options
    );
  }

  /** `POST /v1beta1/{name}:destroy` — destroys a SecretVersion. */
  async destroySecretVersion(
    name: string,
    body: JsonBody = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion>(
      "POST",
      "/v1beta1/{name}:destroy",
      { name },
      commonQuery(params, this.accessToken, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1beta1/{name}:disable` — disables a SecretVersion. */
  async disableSecretVersion(
    name: string,
    body: JsonBody = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion>(
      "POST",
      "/v1beta1/{name}:disable",
      { name },
      commonQuery(params, this.accessToken, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1beta1/{name}:enable` — enables a SecretVersion. */
  async enableSecretVersion(
    name: string,
    body: JsonBody = {},
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion>(
      "POST",
      "/v1beta1/{name}:enable",
      { name },
      commonQuery(params, this.accessToken, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1beta1/{parent}/secrets` — lists Secrets. */
  async listSecrets(
    parent: string,
    params: CommonParams & PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecretsResponse> {
    const query = { ...commonQuery(params, this.accessToken, this.apiKey), pageSize: params.pageSize, pageToken: params.pageToken };
    return this.request<ListSecretsResponse>("GET", "/v1beta1/{parent}/secrets", { parent }, query, undefined, options);
  }

  /** `POST /v1beta1/{parent}/secrets` — creates a new Secret containing no SecretVersions. */
  async createSecret(
    parent: string,
    body: Secret,
    secretId?: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Secret> {
    const query = { ...commonQuery(params, this.accessToken, this.apiKey), secretId };
    return this.request<Secret>("POST", "/v1beta1/{parent}/secrets", { parent }, query, body, options);
  }

  /** `GET /v1beta1/{parent}/versions` — lists SecretVersions without secret data. */
  async listSecretVersions(
    parent: string,
    params: CommonParams & PaginationParams = {},
    options: RequestOptions = {}
  ): Promise<ListSecretVersionsResponse> {
    const query = { ...commonQuery(params, this.accessToken, this.apiKey), pageSize: params.pageSize, pageToken: params.pageToken };
    return this.request<ListSecretVersionsResponse>("GET", "/v1beta1/{parent}/versions", { parent }, query, undefined, options);
  }

  /** `POST /v1beta1/{parent}:addVersion` — creates a SecretVersion and attaches it to a Secret. */
  async addSecretVersion(
    parent: string,
    body: JsonBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SecretVersion> {
    return this.request<SecretVersion>(
      "POST",
      "/v1beta1/{parent}:addVersion",
      { parent },
      commonQuery(params, this.accessToken, this.apiKey),
      body,
      options
    );
  }

  /** `GET /v1beta1/{resource}:getIamPolicy` — gets the access control policy for a secret. */
  async getIamPolicy(
    resource: string,
    requestedPolicyVersion?: number,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    const query = {
      ...commonQuery(params, this.accessToken, this.apiKey),
      "options.requestedPolicyVersion": requestedPolicyVersion,
    };
    return this.request<JsonObject>("GET", "/v1beta1/{resource}:getIamPolicy", { resource }, query, undefined, options);
  }

  /** `POST /v1beta1/{resource}:setIamPolicy` — sets the access control policy on a secret. */
  async setIamPolicy(
    resource: string,
    body: JsonBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{resource}:setIamPolicy",
      { resource },
      commonQuery(params, this.accessToken, this.apiKey),
      body,
      options
    );
  }

  /** `POST /v1beta1/{resource}:testIamPermissions` — returns permissions held for a secret. */
  async testIamPermissions(
    resource: string,
    body: JsonBody,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      "/v1beta1/{resource}:testIamPermissions",
      { resource },
      commonQuery(params, this.accessToken, this.apiKey),
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = expandPath(template, pathParams);
    const url = this.buildUrl(path, query);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
        }

        const response = await this.fetchFn(url, { method, headers, body: payload, signal: controller.signal });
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
