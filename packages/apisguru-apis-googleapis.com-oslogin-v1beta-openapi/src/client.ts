/**
 * Zero-dependency TypeScript SDK for the Cloud OS Login API v1beta
 * (`apisguru-apis-googleapis.com-oslogin-v1beta-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { appendQuery, fillPath, sanitizeHeaderValue, sleep } from "./transport";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1beta/{name}", operationId: "oslogin.users.sshPublicKeys.delete" },
  { method: "GET", path: "/v1beta/{name}", operationId: "oslogin.users.sshPublicKeys.get" },
  { method: "GET", path: "/v1beta/{name}/loginProfile", operationId: "oslogin.users.getLoginProfile" },
  { method: "PATCH", path: "/v1beta/{name}", operationId: "oslogin.users.sshPublicKeys.patch" },
  { method: "POST", path: "/v1beta/{parent}/sshPublicKeys", operationId: "oslogin.users.sshPublicKeys.create" },
  {
    method: "POST",
    path: "/v1beta/{parent}:importSshPublicKey",
    operationId: "oslogin.users.importSshPublicKey",
  },
  {
    method: "POST",
    path: "/v1beta/{parent}:signSshPublicKey",
    operationId: "oslogin.users.projects.zones.signSshPublicKey",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined | readonly string[];

/** A generic empty message, returned by `DELETE /v1beta/{name}`. */
export interface Empty {}

/** Security key information specific to the U2F protocol. */
export interface UniversalTwoFactor {
  appId?: string;
}

/** Security key information specific to the Web Authentication protocol. */
export interface WebAuthn {
  rpId?: string;
}

/** The credential information for a Google registered security key. */
export interface SecurityKey {
  deviceNickname?: string;
  privateKey?: string;
  publicKey?: string;
  universalTwoFactor?: UniversalTwoFactor;
  webAuthn?: WebAuthn;
}

/** The POSIX account information associated with a Google account. */
export interface PosixAccount {
  accountId?: string;
  gecos?: string;
  gid?: string;
  homeDirectory?: string;
  name?: string;
  operatingSystemType?: "OPERATING_SYSTEM_TYPE_UNSPECIFIED" | "LINUX" | "WINDOWS";
  primary?: boolean;
  shell?: string;
  systemId?: string;
  uid?: string;
  username?: string;
}

/** The SSH public key information associated with a Google account. */
export interface SshPublicKey {
  expirationTimeUsec?: string;
  fingerprint?: string;
  key?: string;
  name?: string;
}

/** The user profile information used for logging in to a VM on Compute Engine. */
export interface LoginProfile {
  name?: string;
  posixAccounts?: PosixAccount[];
  securityKeys?: SecurityKey[];
  sshPublicKeys?: Record<string, SshPublicKey>;
}

/** A response message for importing an SSH public key. */
export interface ImportSshPublicKeyResponse {
  details?: string;
  loginProfile?: LoginProfile;
}

/** The request body for `POST /v1beta/{parent}:signSshPublicKey`. */
export interface SignSshPublicKeyRequest {
  sshPublicKey?: string;
}

/** The response body for `POST /v1beta/{parent}:signSshPublicKey`. */
export interface SignSshPublicKeyResponse {
  signedSshPublicKey?: string;
}

/** The `view` query parameter accepted by login-profile and import calls. */
export type LoginProfileView = "LOGIN_PROFILE_VIEW_UNSPECIFIED" | "BASIC" | "SECURITY_KEY";

/**
 * Google API "system parameters" accepted by every operation of the document
 * (`$.xgafv`, `access_token`, `alt`, `callback`, `fields`, `key`,
 * `oauth_token`, `prettyPrint`, `quotaUser`, `upload_protocol`, `uploadType`).
 */
export interface CommonParams {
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

/** Query parameters for `GET /v1beta/{name}/loginProfile`. */
export interface GetLoginProfileParams extends CommonParams {
  projectId?: string;
  systemId?: string;
  view?: LoginProfileView;
}

/** Query parameters for `PATCH /v1beta/{name}`. */
export interface PatchSshPublicKeyParams extends CommonParams {
  updateMask?: string;
}

/** Query parameters for `POST /v1beta/{parent}:importSshPublicKey`. */
export interface ImportSshPublicKeyParams extends CommonParams {
  projectId?: string;
  regions?: readonly string[];
  view?: LoginProfileView;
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
 * Typed client for the Cloud OS Login API v1beta.
 *
 * @example
 * const client = new OsLoginClient({ headers: { Authorization: "Bearer <token>" } });
 * const profile = await client.getLoginProfile("users/1234");
 */
export class OsLoginClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query ?? {});
    return url;
  }

  /** `DELETE /v1beta/{name}` — deletes an SSH public key. */
  async deleteSshPublicKey(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<Empty> {
    return this.request<Empty>("DELETE", "/v1beta/{name}", { name }, params, undefined, options);
  }

  /** `GET /v1beta/{name}` — retrieves an SSH public key. */
  async getSshPublicKey(
    name: string,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>("GET", "/v1beta/{name}", { name }, params, undefined, options);
  }

  /** `PATCH /v1beta/{name}` — updates an SSH public key (patch semantics). */
  async patchSshPublicKey(
    name: string,
    body: SshPublicKey,
    params: PatchSshPublicKeyParams = {},
    options: RequestOptions = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>("PATCH", "/v1beta/{name}", { name }, params, body, options);
  }

  /** `GET /v1beta/{name}/loginProfile` — profile used to log in to a VM. */
  async getLoginProfile(
    name: string,
    params: GetLoginProfileParams = {},
    options: RequestOptions = {}
  ): Promise<LoginProfile> {
    return this.request<LoginProfile>(
      "GET",
      "/v1beta/{name}/loginProfile",
      { name },
      params,
      undefined,
      options
    );
  }

  /** `POST /v1beta/{parent}/sshPublicKeys` — creates an SSH public key. */
  async createSshPublicKey(
    parent: string,
    body: SshPublicKey,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SshPublicKey> {
    return this.request<SshPublicKey>(
      "POST",
      "/v1beta/{parent}/sshPublicKeys",
      { parent },
      params,
      body,
      options
    );
  }

  /** `POST /v1beta/{parent}:importSshPublicKey` — imports a key, returning the profile. */
  async importSshPublicKey(
    parent: string,
    body: SshPublicKey,
    params: ImportSshPublicKeyParams = {},
    options: RequestOptions = {}
  ): Promise<ImportSshPublicKeyResponse> {
    return this.request<ImportSshPublicKeyResponse>(
      "POST",
      "/v1beta/{parent}:importSshPublicKey",
      { parent },
      params,
      body,
      options
    );
  }

  /** `POST /v1beta/{parent}:signSshPublicKey` — signs a key for instance auth. */
  async signSshPublicKey(
    parent: string,
    body: SignSshPublicKeyRequest,
    params: CommonParams = {},
    options: RequestOptions = {}
  ): Promise<SignSshPublicKeyResponse> {
    return this.request<SignSshPublicKeyResponse>(
      "POST",
      "/v1beta/{parent}:signSshPublicKey",
      { parent },
      params,
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    template: string,
    pathParams: Record<string, string>,
    query: object,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const path = fillPath(template, pathParams);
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
        const payload = body === undefined ? undefined : JSON.stringify(body);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          ...(payload === undefined ? {} : { body: payload }),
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
