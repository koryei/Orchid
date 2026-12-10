/**
 * Zero-dependency TypeScript SDK for the Google Cloud OS Login API (v1)
 * (`apisguru-apis-googleapis.com-oslogin-v1-openapi`).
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
  { method: "DELETE", path: "/v1/{name}", operationId: "oslogin.users.sshPublicKeys.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "oslogin.users.sshPublicKeys.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "oslogin.users.sshPublicKeys.patch" },
  { method: "GET", path: "/v1/{name}/loginProfile", operationId: "oslogin.users.getLoginProfile" },
  {
    method: "POST",
    path: "/v1/{parent}/sshPublicKeys",
    operationId: "oslogin.users.sshPublicKeys.create",
  },
  {
    method: "POST",
    path: "/v1/{parent}:importSshPublicKey",
    operationId: "oslogin.users.importSshPublicKey",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | readonly (string | number | boolean)[];

/** Open bag of query parameters. */
export type QueryParams = Readonly<Record<string, QueryValue>>;

/** Value accepted as a path parameter (a resource name, possibly multi-segment). */
export type PathValue = string | number;

/** A generic empty message returned by the delete operation. */
export type Empty = Record<string, never>;

/** The SSH public key information associated with a Google account. */
export interface SshPublicKey {
  /** An expiration time in microseconds since epoch. */
  readonly expirationTimeUsec?: string;
  /** Output only. The SHA-256 fingerprint of the SSH public key. */
  readonly fingerprint?: string;
  /** Public key text in SSH format, defined by RFC4253 section 6.6. */
  readonly key?: string;
  /** Output only. The canonical resource name. */
  readonly name?: string;
}

/** The POSIX account information associated with a Google account. */
export interface PosixAccount {
  /** Output only. A POSIX account identifier. */
  readonly accountId?: string;
  /** The GECOS (user information) entry for this account. */
  readonly gecos?: string;
  /** The default group ID. */
  readonly gid?: string;
  /** The path to the home directory for this account. */
  readonly homeDirectory?: string;
  /** Output only. The canonical resource name. */
  readonly name?: string;
  /** The operating system type where this account applies. */
  readonly operatingSystemType?: "OPERATING_SYSTEM_TYPE_UNSPECIFIED" | "LINUX" | "WINDOWS";
  /** Only one POSIX account can be marked as primary. */
  readonly primary?: boolean;
  /** The path to the logic shell for this account. */
  readonly shell?: string;
  /** System identifier for which account the username or uid applies to. */
  readonly systemId?: string;
  /** The user ID. */
  readonly uid?: string;
  /** The username of the POSIX account. */
  readonly username?: string;
}

/** The user profile information used for logging in to a VM on Compute Engine. */
export interface LoginProfile {
  /** Required. A unique user ID. */
  readonly name?: string;
  /** The list of POSIX accounts associated with the user. */
  readonly posixAccounts?: readonly PosixAccount[];
  /** A map from SSH public key fingerprint to the associated key object. */
  readonly sshPublicKeys?: Record<string, SshPublicKey>;
}

/** A response message for importing an SSH public key. */
export interface ImportSshPublicKeyResponse {
  /** Detailed information about import results. */
  readonly details?: string;
  /** The login profile information for the user. */
  readonly loginProfile?: LoginProfile;
}

/** The query parameters shared by every method of the discovery document. */
export interface CommonQuery extends QueryParams {
  /** V1 error format. */
  readonly "$.xgafv"?: QueryValue;
  /** OAuth access token. */
  readonly access_token?: QueryValue;
  /** Data format for response. */
  readonly alt?: QueryValue;
  /** JSONP callback. */
  readonly callback?: QueryValue;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: QueryValue;
  /** API key. */
  readonly key?: QueryValue;
  /** OAuth 2.0 token for the current user. */
  readonly oauth_token?: QueryValue;
  /** Returns response with indentations and line breaks. */
  readonly prettyPrint?: QueryValue;
  /** Quota purposes identifier. */
  readonly quotaUser?: QueryValue;
  /** Upload protocol for media. */
  readonly upload_protocol?: QueryValue;
  /** Legacy upload protocol for media. */
  readonly uploadType?: QueryValue;
}

/** Query parameters of `oslogin.users.getLoginProfile`. */
export interface GetLoginProfileQuery extends CommonQuery {
  /** The project ID of the Google Cloud Platform project. */
  readonly projectId?: QueryValue;
  /** A system ID for filtering the results of the request. */
  readonly systemId?: QueryValue;
}

/** Query parameters of `oslogin.users.sshPublicKeys.patch`. */
export interface PatchSshPublicKeyQuery extends CommonQuery {
  /** Mask to control which fields get updated. Updates all if not present. */
  readonly updateMask?: QueryValue;
}

/** Query parameters of `oslogin.users.importSshPublicKey`. */
export interface ImportSshPublicKeyQuery extends CommonQuery {
  /** The project ID of the Google Cloud Platform project. */
  readonly projectId?: QueryValue;
  /** Regions to which to assert that the key was written. */
  readonly regions?: QueryValue;
}

/** Constructor options for {@link OsLoginClient}. */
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
  /** Inject a bearer token for authenticated calls. */
  accessToken?: string;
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

const DEFAULT_BASE_URL = "https://oslogin.googleapis.com/";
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
  if (raw.includes("\\") || /%(?:2e|2f|5c)/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  const segments = raw.split("/");
  for (const segment of segments) {
    if (segment.length === 0 || segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
  }
  return segments.map((segment) => encodeURIComponent(segment)).join("/");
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

/**
 * Typed client for the Google Cloud OS Login API.
 *
 * @example
 * const client = new OsLoginClient({ accessToken: token });
 * const profile = await client.getLoginProfile("users/me");
 */
export class OsLoginClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly accessToken: string | undefined;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.accessToken = options.accessToken;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: QueryParams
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
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value === undefined || value === null || value === "") {
        continue;
      }
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `DELETE /v1/{name}` — deletes an SSH public key. */
  async deleteSshPublicKey(
    name: string,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1/{name}", { name }, query, undefined, options);
  }

  /** `GET /v1/{name}` — retrieves an SSH public key. */
  async getSshPublicKey(
    name: string,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>("GET", "/v1/{name}", { name }, query, undefined, options);
  }

  /** `PATCH /v1/{name}` — updates an SSH public key with patch semantics. */
  async patchSshPublicKey(
    name: string,
    body: SshPublicKey,
    query: PatchSshPublicKeyQuery = {},
    options: RequestOptions = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>("PATCH", "/v1/{name}", { name }, query, body, options);
  }

  /** `GET /v1/{name}/loginProfile` — retrieves the profile used to log in to a VM. */
  async getLoginProfile(
    name: string,
    query: GetLoginProfileQuery = {},
    options: RequestOptions = {}
  ): Promise<LoginProfile> {
    return this.request<LoginProfile>(
      "GET",
      "/v1/{name}/loginProfile",
      { name },
      query,
      undefined,
      options
    );
  }

  /** `POST /v1/{parent}/sshPublicKeys` — creates an SSH public key. */
  async createSshPublicKey(
    parent: string,
    body: SshPublicKey,
    query: CommonQuery = {},
    options: RequestOptions = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>(
      "POST",
      "/v1/{parent}/sshPublicKeys",
      { parent },
      query,
      body,
      options
    );
  }

  /** `POST /v1/{parent}:importSshPublicKey` — imports an SSH public key. */
  async importSshPublicKey(
    parent: string,
    body: SshPublicKey,
    query: ImportSshPublicKeyQuery = {},
    options: RequestOptions = {}
  ): Promise<ImportSshPublicKeyResponse> {
    return this.request<ImportSshPublicKeyResponse>(
      "POST",
      "/v1/{parent}:importSshPublicKey",
      { parent },
      query,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: QueryParams | undefined,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
    const payload = body === undefined ? undefined : JSON.stringify(body);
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
        if (this.accessToken) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        headers.set("Accept", "application/json");
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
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

/** Convenience factory mirroring `new OsLoginClient(options)`. */
export function createClient(options: ClientOptions = {}): OsLoginClient {
  return new OsLoginClient(options);
}
