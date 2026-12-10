/**
 * Zero-dependency TypeScript SDK for the Google Identity Toolkit API v2
 * (`apisguru-apis-googleapis.com-identitytoolkit-v2-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import { sanitizePathParam } from "./path";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the Identity Toolkit OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/v2/accounts/mfaEnrollment:finalize", operationId: "identitytoolkit.accounts.mfaEnrollment.finalize" },
  { method: "POST", path: "/v2/accounts/mfaEnrollment:start", operationId: "identitytoolkit.accounts.mfaEnrollment.start" },
  { method: "POST", path: "/v2/accounts/mfaEnrollment:withdraw", operationId: "identitytoolkit.accounts.mfaEnrollment.withdraw" },
  { method: "POST", path: "/v2/accounts/mfaSignIn:finalize", operationId: "identitytoolkit.accounts.mfaSignIn.finalize" },
  { method: "POST", path: "/v2/accounts/mfaSignIn:start", operationId: "identitytoolkit.accounts.mfaSignIn.start" },
  { method: "POST", path: "/v2/accounts:revokeToken", operationId: "identitytoolkit.accounts.revokeToken" },
  { method: "GET", path: "/v2/defaultSupportedIdps", operationId: "identitytoolkit.defaultSupportedIdps.list" },
  { method: "GET", path: "/v2/passwordPolicy", operationId: "identitytoolkit.getPasswordPolicy" },
  { method: "GET", path: "/v2/recaptchaConfig", operationId: "identitytoolkit.getRecaptchaConfig" },
  { method: "DELETE", path: "/v2/{name}", operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.get" },
  { method: "PATCH", path: "/v2/{name}", operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.patch" },
  { method: "GET", path: "/v2/{parent}/defaultSupportedIdpConfigs", operationId: "identitytoolkit.projects.tenants.defaultSupportedIdpConfigs.list" },
  { method: "POST", path: "/v2/{parent}/defaultSupportedIdpConfigs", operationId: "identitytoolkit.projects.tenants.defaultSupportedIdpConfigs.create" },
  { method: "GET", path: "/v2/{parent}/inboundSamlConfigs", operationId: "identitytoolkit.projects.tenants.inboundSamlConfigs.list" },
  { method: "POST", path: "/v2/{parent}/inboundSamlConfigs", operationId: "identitytoolkit.projects.tenants.inboundSamlConfigs.create" },
  { method: "GET", path: "/v2/{parent}/oauthIdpConfigs", operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.list" },
  { method: "POST", path: "/v2/{parent}/oauthIdpConfigs", operationId: "identitytoolkit.projects.tenants.oauthIdpConfigs.create" },
  { method: "GET", path: "/v2/{parent}/tenants", operationId: "identitytoolkit.projects.tenants.list" },
  { method: "POST", path: "/v2/{parent}/tenants", operationId: "identitytoolkit.projects.tenants.create" },
  { method: "POST", path: "/v2/{project}/identityPlatform:initializeAuth", operationId: "identitytoolkit.projects.identityPlatform.initializeAuth" },
  { method: "POST", path: "/v2/{resource}:getIamPolicy", operationId: "identitytoolkit.projects.tenants.getIamPolicy" },
  { method: "POST", path: "/v2/{resource}:setIamPolicy", operationId: "identitytoolkit.projects.tenants.setIamPolicy" },
  { method: "POST", path: "/v2/{resource}:testIamPermissions", operationId: "identitytoolkit.projects.tenants.testIamPermissions" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Loosely typed JSON payload exchanged with Identity Toolkit resources. */
export type JsonObject = Record<string, unknown>;

/** Constructor options for {@link IdentityToolkitClient}. */
export interface ClientOptions {
  /** API root; defaults to the server declared by the OpenAPI document. */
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

/** Canonical Google API system parameters accepted by every method. */
export interface SystemParameters {
  /** `$.xgafv` — V1 error format. */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key identifying the project. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns the response with indentation and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media requests. */
  uploadProtocol?: string;
  /** Legacy upload protocol for media requests. */
  uploadType?: string;
  /** Cancellation signal forwarded to `fetch`. */
  signal?: AbortSignal;
}

/** Parameters understood by the private request path. */
interface CallParameters extends SystemParameters {
  body?: JsonObject;
}

/** Options for a call that only carries a JSON request body. */
export interface BodyParams extends SystemParameters {
  body?: JsonObject;
}

/** Options for listing default supported IdPs. */
export interface ListDefaultSupportedIdpsParams extends SystemParameters {
  /** Maximum number of items to return. */
  pageSize?: number;
  /** Token returned from a previous List request. */
  pageToken?: string;
}

/** Options for reading the password policy. */
export interface GetPasswordPolicyParams extends SystemParameters {
  /** The id of a tenant. */
  tenantId?: string;
}

/** Options for reading the reCAPTCHA config. */
export interface GetRecaptchaConfigParams extends SystemParameters {
  /** Client platform type. */
  clientType?: "CLIENT_TYPE_UNSPECIFIED" | "CLIENT_TYPE_WEB" | "CLIENT_TYPE_ANDROID" | "CLIENT_TYPE_IOS";
  /** The id of a tenant. */
  tenantId?: string;
  /** The reCAPTCHA version. */
  version?: "RECAPTCHA_VERSION_UNSPECIFIED" | "RECAPTCHA_ENTERPRISE";
}

/** Options for `GET`/`DELETE` of an OAuth IdP config. */
export interface OAuthIdpConfigNameParams extends SystemParameters {
  /** Resource name, e.g. `projects/p/oauthIdpConfigs/c`. */
  name: string;
}

/** Options for updating an OAuth IdP config. */
export interface PatchOAuthIdpConfigParams extends OAuthIdpConfigNameParams {
  /** Field mask of the fields to update. */
  updateMask?: string;
  body?: JsonObject;
}

/** Options for listing resources under a parent. */
export interface ListChildrenParams extends SystemParameters {
  /** Parent resource name, e.g. `projects/my-awesome-project`. */
  parent: string;
  /** Maximum number of items to return. */
  pageSize?: number;
  /** The next_page_token value from a previous List request. */
  pageToken?: string;
}

/** Options for creating a default supported IdP config. */
export interface CreateDefaultSupportedIdpConfigParams extends ListChildrenParams {
  /** The id of the IdP to create a config for. */
  idpId?: string;
  body?: JsonObject;
}

/** Options for creating an inbound SAML config. */
export interface CreateInboundSamlConfigParams extends ListChildrenParams {
  /** The id to use for this config. */
  inboundSamlConfigId?: string;
  body?: JsonObject;
}

/** Options for creating an OAuth IdP config. */
export interface CreateOAuthIdpConfigParams extends ListChildrenParams {
  /** The id to use for this config. */
  oauthIdpConfigId?: string;
  body?: JsonObject;
}

/** Options for listing or creating tenants. */
export interface TenantCollectionParams extends ListChildrenParams {
  body?: JsonObject;
}

/** Options for `projects.identityPlatform:initializeAuth`. */
export interface InitializeAuthParams extends SystemParameters {
  /** Resource name of the target project. */
  project: string;
  body?: JsonObject;
}

/** Options for the IAM policy operations sharing `/v2/{resource}:*`. */
export interface IamParams extends SystemParameters {
  /** Resource whose policy is being read or written. */
  resource: string;
  body?: JsonObject;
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

const DEFAULT_BASE_URL = "https://identitytoolkit.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Maps camelCase SDK fields to the wire names used by Google's API. */
const SYSTEM_WIRE: Readonly<Record<string, string>> = {
  xgafv: "$.xgafv",
  accessToken: "access_token",
  oauthToken: "oauth_token",
  uploadProtocol: "upload_protocol",
};

/** Keys that never become query parameters. */
const NON_QUERY_KEYS: ReadonlySet<string> = new Set(["body", "signal"]);

function isQueryValue(value: unknown): value is QueryValue {
  return (
    value === null ||
    value === undefined ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function toQuery(params: CallParameters, pathKeys: readonly string[]): Record<string, QueryValue> {
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(params)) {
    if (NON_QUERY_KEYS.has(key) || pathKeys.includes(key) || !isQueryValue(value)) {
      continue;
    }
    out[SYSTEM_WIRE[key] ?? key] = value;
  }
  return out;
}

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

/**
 * Typed client for the Google Identity Toolkit API v2.
 *
 * @example
 * const client = new IdentityToolkitClient({ key: "api-key" });
 * const tenants = await client.listTenants({ parent: "projects/demo", pageSize: 10 });
 */
export class IdentityToolkitClient {
  readonly baseUrl: string;
  private readonly defaultHeaders: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.defaultHeaders = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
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
      return sanitizePathParam(value);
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

  /** `POST /v2/accounts/mfaEnrollment:finalize` — finishes enrolling a second factor. */
  async finalizeMfaEnrollment(params: BodyParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/accounts/mfaEnrollment:finalize", {}, params);
  }

  /** `POST /v2/accounts/mfaEnrollment:start` — step one of the MFA enrollment process. */
  async startMfaEnrollment(params: BodyParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/accounts/mfaEnrollment:start", {}, params);
  }

  /** `POST /v2/accounts/mfaEnrollment:withdraw` — revokes one enrolled second factor. */
  async withdrawMfa(params: BodyParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/accounts/mfaEnrollment:withdraw", {}, params);
  }

  /** `POST /v2/accounts/mfaSignIn:finalize` — verifies the MFA challenge and signs in. */
  async finalizeMfaSignIn(params: BodyParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/accounts/mfaSignIn:finalize", {}, params);
  }

  /** `POST /v2/accounts/mfaSignIn:start` — sends the MFA challenge. */
  async startMfaSignIn(params: BodyParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/accounts/mfaSignIn:start", {}, params);
  }

  /** `POST /v2/accounts:revokeToken` — revokes a user's token from an IdP. */
  async revokeToken(params: BodyParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/accounts:revokeToken", {}, params);
  }

  /** `GET /v2/defaultSupportedIdps` — lists all default supported IdPs. */
  async listDefaultSupportedIdps(params: ListDefaultSupportedIdpsParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v2/defaultSupportedIdps", {}, params);
  }

  /** `GET /v2/passwordPolicy` — gets the password policy of a project or tenant. */
  async getPasswordPolicy(params: GetPasswordPolicyParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v2/passwordPolicy", {}, params);
  }

  /** `GET /v2/recaptchaConfig` — gets parameters needed for reCAPTCHA analysis. */
  async getRecaptchaConfig(params: GetRecaptchaConfigParams = {}): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v2/recaptchaConfig", {}, params);
  }

  /** `DELETE /v2/{name}` — deletes an OIDC IdP configuration. */
  async deleteOAuthIdpConfig(params: OAuthIdpConfigNameParams): Promise<JsonObject> {
    return this.call<JsonObject>("DELETE", "/v2/{name}", { name: params.name }, params);
  }

  /** `GET /v2/{name}` — retrieves an OIDC IdP configuration. */
  async getOAuthIdpConfig(params: OAuthIdpConfigNameParams): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v2/{name}", { name: params.name }, params);
  }

  /** `PATCH /v2/{name}` — updates an OIDC IdP configuration. */
  async patchOAuthIdpConfig(params: PatchOAuthIdpConfigParams): Promise<JsonObject> {
    return this.call<JsonObject>("PATCH", "/v2/{name}", { name: params.name }, params);
  }

  /** `GET /v2/{parent}/defaultSupportedIdpConfigs` — lists default supported IdP configs. */
  async listDefaultSupportedIdpConfigs(params: ListChildrenParams): Promise<JsonObject> {
    return this.call<JsonObject>(
      "GET",
      "/v2/{parent}/defaultSupportedIdpConfigs",
      { parent: params.parent },
      params
    );
  }

  /** `POST /v2/{parent}/defaultSupportedIdpConfigs` — creates a default supported IdP config. */
  async createDefaultSupportedIdpConfig(
    params: CreateDefaultSupportedIdpConfigParams
  ): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v2/{parent}/defaultSupportedIdpConfigs",
      { parent: params.parent },
      params
    );
  }

  /** `GET /v2/{parent}/inboundSamlConfigs` — lists inbound SAML configurations. */
  async listInboundSamlConfigs(params: ListChildrenParams): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v2/{parent}/inboundSamlConfigs", { parent: params.parent }, params);
  }

  /** `POST /v2/{parent}/inboundSamlConfigs` — creates an inbound SAML configuration. */
  async createInboundSamlConfig(params: CreateInboundSamlConfigParams): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v2/{parent}/inboundSamlConfigs",
      { parent: params.parent },
      params
    );
  }

  /** `GET /v2/{parent}/oauthIdpConfigs` — lists OIDC IdP configurations. */
  async listOAuthIdpConfigs(params: ListChildrenParams): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v2/{parent}/oauthIdpConfigs", { parent: params.parent }, params);
  }

  /** `POST /v2/{parent}/oauthIdpConfigs` — creates an OIDC IdP configuration. */
  async createOAuthIdpConfig(params: CreateOAuthIdpConfigParams): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/{parent}/oauthIdpConfigs", { parent: params.parent }, params);
  }

  /** `GET /v2/{parent}/tenants` — lists tenants under an agent project. */
  async listTenants(params: TenantCollectionParams): Promise<JsonObject> {
    return this.call<JsonObject>("GET", "/v2/{parent}/tenants", { parent: params.parent }, params);
  }

  /** `POST /v2/{parent}/tenants` — creates a tenant. */
  async createTenant(params: TenantCollectionParams): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/{parent}/tenants", { parent: params.parent }, params);
  }

  /** `POST /v2/{project}/identityPlatform:initializeAuth` — enables Identity Platform. */
  async initializeAuth(params: InitializeAuthParams): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v2/{project}/identityPlatform:initializeAuth",
      { project: params.project },
      params
    );
  }

  /** `POST /v2/{resource}:getIamPolicy` — gets the IAM policy for a resource. */
  async getIamPolicy(params: IamParams): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/{resource}:getIamPolicy", { resource: params.resource }, params);
  }

  /** `POST /v2/{resource}:setIamPolicy` — replaces the IAM policy for a resource. */
  async setIamPolicy(params: IamParams): Promise<JsonObject> {
    return this.call<JsonObject>("POST", "/v2/{resource}:setIamPolicy", { resource: params.resource }, params);
  }

  /** `POST /v2/{resource}:testIamPermissions` — returns the caller's permissions. */
  async testIamPermissions(params: IamParams): Promise<JsonObject> {
    return this.call<JsonObject>(
      "POST",
      "/v2/{resource}:testIamPermissions",
      { resource: params.resource },
      params
    );
  }

  private async call<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    params: CallParameters
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, toQuery(params, Object.keys(pathParams)));
    const payload = params.body === undefined ? undefined : JSON.stringify(params.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      params.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.defaultHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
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
        params.signal?.removeEventListener("abort", forwardAbort);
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

/** Convenience factory mirroring `new IdentityToolkitClient(options)`. */
export function createClient(options: ClientOptions = {}): IdentityToolkitClient {
  return new IdentityToolkitClient(options);
}
