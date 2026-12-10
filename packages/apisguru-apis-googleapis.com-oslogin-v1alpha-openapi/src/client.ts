/**
 * Zero-dependency TypeScript SDK for the Cloud OS Login API (v1alpha).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { BASE_URL, SDK_ENDPOINTS, type EndpointSpec, type OperationId } from "./endpoints";

export { BASE_URL, SDK_ENDPOINTS, type EndpointSpec, type OperationId };

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter (arrays repeat the key). */
export type QueryValue = string | number | boolean | null | undefined | readonly (string | number)[];

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** A JSON object as returned by Google APIs. */
export type JsonObject = Record<string, unknown>;

/** Operating system type accepted by login-profile and key operations. */
export type OperatingSystemType = "OPERATING_SYSTEM_TYPE_UNSPECIFIED" | "LINUX" | "WINDOWS";

/** View selector for login-profile responses. */
export type LoginProfileView = "LOGIN_PROFILE_VIEW_UNSPECIFIED" | "BASIC" | "SECURITY_KEY";

/** An SSH public key associated with a Google account. */
export interface SshPublicKey {
  /** Expiration time in microseconds since epoch (int64 as string). */
  expirationTimeUsec?: string;
  /** Output only. SHA-256 fingerprint of the key. */
  fingerprint?: string;
  /** Public key text in SSH format (RFC4253 section 6.6). */
  key?: string;
  /** Output only. Canonical resource name. */
  name?: string;
}

/** The POSIX account information associated with a Google account. */
export interface PosixAccount {
  /** Output only. POSIX account identifier. */
  accountId?: string;
  /** GECOS entry for this account. */
  gecos?: string;
  /** Default group ID (int64 as string). */
  gid?: string;
  /** Home directory path. */
  homeDirectory?: string;
  /** Output only. Canonical resource name. */
  name?: string;
  /** Operating system this account applies to. */
  operatingSystemType?: OperatingSystemType;
  /** Only one POSIX account can be primary. */
  primary?: boolean;
  /** Login shell path. */
  shell?: string;
  /** System identifier the account applies to. */
  systemId?: string;
  /** User ID (int64 as string). */
  uid?: string;
  /** POSIX username. */
  username?: string;
}

/** Security key information specific to the U2F protocol. */
export interface UniversalTwoFactor {
  /** Application ID for the U2F protocol. */
  appId?: string;
}

/** Security key information specific to the Web Authentication protocol. */
export interface WebAuthn {
  /** Relying party ID. */
  rpId?: string;
}

/** Credential information for a registered security key. */
export interface SecurityKey {
  /** Nickname set by the user. */
  deviceNickname?: string;
  /** Hardware-backed private key text in SSH format. */
  privateKey?: string;
  /** Public key text in SSH format. */
  publicKey?: string;
  /** The U2F protocol type. */
  universalTwoFactor?: UniversalTwoFactor;
  /** The Web Authentication protocol type. */
  webAuthn?: WebAuthn;
}

/** The user profile used for logging in to a virtual machine. */
export interface LoginProfile {
  /** Required. A unique user ID. */
  name?: string;
  /** POSIX accounts associated with the user. */
  posixAccounts?: PosixAccount[];
  /** Registered security key credentials. */
  securityKeys?: SecurityKey[];
  /** Map from SSH key fingerprint to the key object. */
  sshPublicKeys?: Record<string, SshPublicKey>;
}

/** Response of the import SSH public key operation. */
export interface ImportSshPublicKeyResponse {
  /** Detailed information about import results. */
  details?: string;
  /** Login profile information for the user. */
  loginProfile?: LoginProfile;
}

/** Request body for signing an SSH public key. */
export interface SignSshPublicKeyRequest {
  /** The SSH public key to sign. */
  sshPublicKey?: string;
}

/** Response of the sign SSH public key operation. */
export interface SignSshPublicKeyResponse {
  /** The signed SSH public key to use in the SSH handshake. */
  signedSshPublicKey?: string;
}

/** A generic empty message. */
export type Empty = Record<string, never>;

/** Query parameters of `users.getLoginProfile`. */
export interface GetLoginProfileQuery {
  operatingSystemType?: OperatingSystemType;
  projectId?: string;
  systemId?: string;
  view?: LoginProfileView;
}

/** Query parameters of `users.importSshPublicKey`. */
export interface ImportSshPublicKeyQuery {
  projectId?: string;
  regions?: readonly string[];
  view?: LoginProfileView;
}

/** Query parameters of `users.sshPublicKeys.delete`. */
export interface DeleteSshPublicKeyQuery {
  operatingSystemType?: OperatingSystemType;
}

/** Query parameters of `users.sshPublicKeys.patch`. */
export interface PatchSshPublicKeyQuery {
  updateMask?: string;
}

/** Constructor options for {@link OsLoginClient}. */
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

const RETRYABLE_STATUS: ReadonlySet<number> = new Set<number>([429, 502, 503, 504]);
const SEGMENT_OK = /^[A-Za-z0-9][A-Za-z0-9._:@+-]*$/;
const CRLF = /[\r\n\u0000]/;

function sanitizeHeaderValue(value: string): string {
  if (CRLF.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

/**
 * Sanitize one path parameter. Resource names such as
 * `users/demo/sshPublicKeys/abc` are multi-segment, so each segment is
 * validated individually and rejoined; traversal and control sequences are
 * rejected instead of silently encoded.
 */
function sanitizePathParam(name: string, value: PathValue): string {
  const raw = String(value).replace(/^\/+|\/+$/g, "");
  if (raw.length === 0) {
    throw new Error(`Empty path parameter: ${name}`);
  }
  const segments = raw.split("/");
  const clean: string[] = [];
  for (const segment of segments) {
    if (segment.length === 0) {
      throw new Error(`Empty path segment in parameter: ${name}`);
    }
    if (segment === "." || segment === "..") {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    if (!SEGMENT_OK.test(segment)) {
      throw new Error(`Unsafe path parameter: ${raw}`);
    }
    clean.push(encodeURIComponent(segment));
  }
  return clean.join("/");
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
 * Typed client for the Cloud OS Login API (v1alpha).
 *
 * @example
 * const client = new OsLoginClient({ accessToken });
 * const profile = await client.getLoginProfile("users/demo");
 */
export class OsLoginClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? BASE_URL;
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
      if (Array.isArray(value)) {
        for (const item of value) {
          url.searchParams.append(key, String(item));
        }
      } else if (value !== undefined && value !== null && value !== "") {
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
    operationId: OperationId | string,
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

  /** `DELETE /v1alpha/{name}` (`oslogin.users.sshPublicKeys.delete`). */
  deleteSshPublicKey(
    name: string,
    query: DeleteSshPublicKeyQuery = {},
    options: Omit<RequestOptions, "query"> = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1alpha/{name}", { name }, { ...options, query: { ...query } });
  }

  /** `GET /v1alpha/{name}` (`oslogin.users.sshPublicKeys.get`). */
  getSshPublicKey(name: string, options: RequestOptions = {}): Promise<SshPublicKey> {
    return this.request<SshPublicKey>("GET", "/v1alpha/{name}", { name }, options);
  }

  /** `PATCH /v1alpha/{name}` (`oslogin.users.sshPublicKeys.patch`). */
  patchSshPublicKey(
    name: string,
    body: SshPublicKey,
    query: PatchSshPublicKeyQuery = {},
    options: Omit<RequestOptions, "query" | "body"> = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>("PATCH", "/v1alpha/{name}", { name }, {
      ...options,
      query: { ...query },
      body,
    });
  }

  /** `GET /v1alpha/{name}/loginProfile` (`oslogin.users.getLoginProfile`). */
  getLoginProfile(name: string, query: GetLoginProfileQuery = {}): Promise<LoginProfile> {
    return this.request<LoginProfile>("GET", "/v1alpha/{name}/loginProfile", { name }, { query: { ...query } });
  }

  /** `POST /v1alpha/{parent}/sshPublicKeys` (`oslogin.users.sshPublicKeys.create`). */
  createSshPublicKey(
    parent: string,
    body: SshPublicKey,
    options: Omit<RequestOptions, "body"> = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>("POST", "/v1alpha/{parent}/sshPublicKeys", { parent }, {
      ...options,
      body,
    });
  }

  /** `POST /v1alpha/{parent}:importSshPublicKey` (`oslogin.users.importSshPublicKey`). */
  importSshPublicKey(
    parent: string,
    body: SshPublicKey,
    query: ImportSshPublicKeyQuery = {},
    options: Omit<RequestOptions, "query" | "body"> = {}
  ): Promise<ImportSshPublicKeyResponse> {
    return this.request<ImportSshPublicKeyResponse>("POST", "/v1alpha/{parent}:importSshPublicKey", { parent }, {
      ...options,
      query: { ...query },
      body,
    });
  }

  /** `POST /v1alpha/{parent}:signSshPublicKey` (`oslogin.users.projects.zones.signSshPublicKey`). */
  signSshPublicKey(
    parent: string,
    body: SignSshPublicKeyRequest,
    options: Omit<RequestOptions, "body"> = {}
  ): Promise<SignSshPublicKeyResponse> {
    return this.request<SignSshPublicKeyResponse>("POST", "/v1alpha/{parent}:signSshPublicKey", { parent }, {
      ...options,
      body,
    });
  }

  /** Low-level request helper used by {@link call} and the typed methods. */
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

/** Convenience factory mirroring `new OsLoginClient(options)`. */
export function createClient(options: ClientOptions = {}): OsLoginClient {
  return new OsLoginClient(options);
}
