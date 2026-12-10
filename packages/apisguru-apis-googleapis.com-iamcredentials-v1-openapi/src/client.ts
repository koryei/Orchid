/**
 * Zero-dependency TypeScript SDK for the IAM Service Account Credentials API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Query parameters shared by every Google API v1 method. */
export interface GoogleRequestParams {
  /** V1 error format ("1" or "2"). */
  xgafv?: "1" | "2";
  /** OAuth access token. */
  accessToken?: string;
  /** Data format for response: json, media or proto. */
  alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  fields?: string;
  /** API key. Identifies your project for quota and billing. */
  key?: string;
  /** OAuth 2.0 token for the current user. */
  oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  prettyPrint?: boolean;
  /** Quota bucket for server-side applications (max 40 characters). */
  quotaUser?: string;
  /** Upload protocol for media (raw or multipart). */
  uploadProtocol?: string;
  /** Legacy upload protocol for media (media or multipart). */
  uploadType?: string;
}

export interface GenerateAccessTokenRequest {
  /** Delegation chain of service accounts. */
  delegates?: string[];
  /** Desired lifetime of the access token, for example "3600s". */
  lifetime?: string;
  /** Scopes to include in the OAuth 2.0 access token. */
  scope?: string[];
}

export interface GenerateAccessTokenResponse {
  /** The OAuth 2.0 access token. */
  accessToken?: string;
  /** Token expiration time (RFC 3339). */
  expireTime?: string;
}

export interface GenerateIdTokenRequest {
  /** Audience for the token. */
  audience: string;
  /** Delegation chain of service accounts. */
  delegates?: string[];
  /** Include the service account email claims in the token. */
  includeEmail?: boolean;
}

export interface GenerateIdTokenResponse {
  /** The OpenId Connect ID token. */
  token?: string;
}

export interface SignBlobRequest {
  /** Delegation chain of service accounts. */
  delegates?: string[];
  /** The bytes to sign, base64 encoded. */
  payload: string;
}

export interface SignBlobResponse {
  /** The ID of the key used to sign the blob. */
  keyId?: string;
  /** The signature for the blob, base64 encoded. */
  signedBlob?: string;
}

export interface SignJwtRequest {
  /** Delegation chain of service accounts. */
  delegates?: string[];
  /** Serialized JSON JWT Claims Set to sign. */
  payload: string;
}

export interface SignJwtResponse {
  /** The ID of the key used to sign the JWT. */
  keyId?: string;
  /** The signed JWT. */
  signedJwt?: string;
}

export interface GenerateAccessTokenParams extends GoogleRequestParams {
  /** Resource name: projects/-/serviceAccounts/{ACCOUNT_EMAIL_OR_UNIQUEID}. */
  name: string;
  body?: GenerateAccessTokenRequest;
}

export interface GenerateIdTokenParams extends GoogleRequestParams {
  /** Resource name: projects/-/serviceAccounts/{ACCOUNT_EMAIL_OR_UNIQUEID}. */
  name: string;
  body?: GenerateIdTokenRequest;
}

export interface SignBlobParams extends GoogleRequestParams {
  /** Resource name: projects/-/serviceAccounts/{ACCOUNT_EMAIL_OR_UNIQUEID}. */
  name: string;
  body?: SignBlobRequest;
}

export interface SignJwtParams extends GoogleRequestParams {
  /** Resource name: projects/-/serviceAccounts/{ACCOUNT_EMAIL_OR_UNIQUEID}. */
  name: string;
  body?: SignJwtRequest;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  {
    method: "POST",
    path: "/v1/{name}:generateAccessToken",
    operationId: "iamcredentials.projects.serviceAccounts.generateAccessToken",
  },
  {
    method: "POST",
    path: "/v1/{name}:generateIdToken",
    operationId: "iamcredentials.projects.serviceAccounts.generateIdToken",
  },
  {
    method: "POST",
    path: "/v1/{name}:signBlob",
    operationId: "iamcredentials.projects.serviceAccounts.signBlob",
  },
  {
    method: "POST",
    path: "/v1/{name}:signJwt",
    operationId: "iamcredentials.projects.serviceAccounts.signJwt",
  },
];

const DEFAULT_BASE_URL = "https://iamcredentials.googleapis.com";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

/**
 * Encodes a multi-segment Google resource name. Every segment is validated and
 * percent-encoded individually so that traversal, CRLF injection and NUL bytes
 * cannot escape the path template.
 */
function encodeResourceName(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in path value");
  }
  if (value.includes("\0")) {
    throw new Error("NUL byte rejected in path value");
  }
  const segments = value.split("/");
  const encoded: string[] = [];
  for (const segment of segments) {
    if (segment === "") {
      throw new Error("Empty path segment rejected");
    }
    const decoded = decodeURIComponent(segment);
    if (decoded === "." || decoded === "..") {
      throw new Error("Path traversal segment rejected");
    }
    if (/[\\]/.test(decoded)) {
      throw new Error("Backslash rejected in path value");
    }
    encoded.push(encodeURIComponent(segment));
  }
  return encoded.join("/");
}

function expandPath(template: string, values: Record<string, string>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined || value === "") {
      throw new Error(`Missing required path parameter: ${key}`);
    }
    return encodeResourceName(value);
  });
}

function buildUrl(
  baseUrl: string,
  path: string,
  query: Record<string, string | undefined>
): string {
  const base = assertSafeBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
}

function buildQuery(params: GoogleRequestParams): Record<string, string | undefined> {
  return {
    "$.xgafv": params.xgafv,
    access_token: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauth_token: params.oauthToken,
    prettyPrint: params.prettyPrint === undefined ? undefined : String(params.prettyPrint),
    quotaUser: params.quotaUser,
    upload_protocol: params.uploadProtocol,
    uploadType: params.uploadType,
  };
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

export class IamCredentialsClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>,
    body?: unknown
  ): Promise<T> {
    const url = buildUrl(this.baseUrl, path, query);
    const serializedBody = body === undefined ? undefined : JSON.stringify(body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (serializedBody !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serializedBody !== undefined) {
          init.body = serializedBody;
        }
        const response = await this.fetchFn(url, init);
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
      }
    }
    throw lastError;
  }

  /** Generates an OAuth 2.0 access token for a service account. */
  async generateAccessToken(params: GenerateAccessTokenParams): Promise<GenerateAccessTokenResponse> {
    const path = expandPath("/v1/{name}:generateAccessToken", { name: params.name });
    return this.request<GenerateAccessTokenResponse>("POST", path, buildQuery(params), params.body);
  }

  /** Generates an OpenID Connect ID token for a service account. */
  async generateIdToken(params: GenerateIdTokenParams): Promise<GenerateIdTokenResponse> {
    const path = expandPath("/v1/{name}:generateIdToken", { name: params.name });
    return this.request<GenerateIdTokenResponse>("POST", path, buildQuery(params), params.body);
  }

  /** Signs a blob using a service account's system-managed private key. */
  async signBlob(params: SignBlobParams): Promise<SignBlobResponse> {
    const path = expandPath("/v1/{name}:signBlob", { name: params.name });
    return this.request<SignBlobResponse>("POST", path, buildQuery(params), params.body);
  }

  /** Signs a JWT using a service account's system-managed private key. */
  async signJwt(params: SignJwtParams): Promise<SignJwtResponse> {
    const path = expandPath("/v1/{name}:signJwt", { name: params.name });
    return this.request<SignJwtResponse>("POST", path, buildQuery(params), params.body);
  }
}

export function createClient(options: ClientOptions = {}): IamCredentialsClient {
  return new IamCredentialsClient(options);
}
