/**
 * Zero-dependency TypeScript SDK for the Twilio Accounts API
 * (`apisguru-apis-twilio.com-twilio_accounts_v1-1.55.0-openapi`).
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
  { method: "POST", path: "/v1/AuthTokens/Promote", operationId: "UpdateAuthTokenPromotion" },
  { method: "DELETE", path: "/v1/AuthTokens/Secondary", operationId: "DeleteSecondaryAuthToken" },
  { method: "POST", path: "/v1/AuthTokens/Secondary", operationId: "CreateSecondaryAuthToken" },
  { method: "GET", path: "/v1/Credentials/AWS", operationId: "ListCredentialAws" },
  { method: "POST", path: "/v1/Credentials/AWS", operationId: "CreateCredentialAws" },
  { method: "DELETE", path: "/v1/Credentials/AWS/{Sid}", operationId: "DeleteCredentialAws" },
  { method: "GET", path: "/v1/Credentials/AWS/{Sid}", operationId: "FetchCredentialAws" },
  { method: "POST", path: "/v1/Credentials/AWS/{Sid}", operationId: "UpdateCredentialAws" },
  { method: "GET", path: "/v1/Credentials/PublicKeys", operationId: "ListCredentialPublicKey" },
  { method: "POST", path: "/v1/Credentials/PublicKeys", operationId: "CreateCredentialPublicKey" },
  { method: "DELETE", path: "/v1/Credentials/PublicKeys/{Sid}", operationId: "DeleteCredentialPublicKey" },
  { method: "GET", path: "/v1/Credentials/PublicKeys/{Sid}", operationId: "FetchCredentialPublicKey" },
  { method: "POST", path: "/v1/Credentials/PublicKeys/{Sid}", operationId: "UpdateCredentialPublicKey" },
  { method: "DELETE", path: "/v1/SafeList/Numbers", operationId: "DeleteSafelist" },
  { method: "GET", path: "/v1/SafeList/Numbers", operationId: "FetchSafelist" },
  { method: "POST", path: "/v1/SafeList/Numbers", operationId: "CreateSafelist" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted inside a form-encoded request body. */
export type FormValue = string | number | boolean | null | undefined;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://accounts.twilio.com`. */
  baseUrl?: string;
  /** Twilio account SID used for HTTP basic auth. */
  accountSid?: string;
  /** Twilio auth token used for HTTP basic auth. */
  authToken?: string;
  /** Pre-encoded `Authorization` header value, overrides SID/token auth. */
  authorization?: string;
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

/** `accounts.v1.auth_token_promotion` resource. */
export interface AuthTokenPromotion {
  readonly account_sid?: string | null;
  readonly auth_token?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly url?: string | null;
}

/** `accounts.v1.secondary_auth_token` resource. */
export interface SecondaryAuthToken {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly secondary_auth_token?: string | null;
  readonly url?: string | null;
}

/** `accounts.v1.credential.credential_aws` resource. */
export interface CredentialAws {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** `accounts.v1.credential.credential_public_key` resource. */
export interface CredentialPublicKey {
  readonly account_sid?: string | null;
  readonly date_created?: string | null;
  readonly date_updated?: string | null;
  readonly friendly_name?: string | null;
  readonly sid?: string | null;
  readonly url?: string | null;
}

/** `accounts.v1.safelist` resource. */
export interface Safelist {
  readonly phone_number?: string | null;
  readonly sid?: string | null;
}

/** Twilio list pagination metadata. */
export interface ListMeta {
  readonly first_page_url?: string;
  readonly key?: string;
  readonly next_page_url?: string | null;
  readonly page?: number;
  readonly page_size?: number;
  readonly previous_page_url?: string | null;
  readonly url?: string;
}

/** Response envelope of `GET /v1/Credentials/AWS`. */
export interface ListCredentialAwsResponse {
  readonly credentials?: readonly CredentialAws[];
  readonly meta?: ListMeta;
}

/** Response envelope of `GET /v1/Credentials/PublicKeys`. */
export interface ListCredentialPublicKeyResponse {
  readonly credentials?: readonly CredentialPublicKey[];
  readonly meta?: ListMeta;
}

/** Query parameters shared by the paginated list operations. */
export interface PageParams {
  /** How many resources to return in each list page (1-1000, default 50). */
  pageSize?: number;
  /** The page index. */
  page?: number;
  /** The page token provided by the API. */
  pageToken?: string;
}

/** Body of `POST /v1/Credentials/AWS`. */
export interface CreateCredentialAwsParams {
  /** `AWS_ACCESS_KEY_ID:AWS_SECRET_ACCESS_KEY`. */
  credentials: string;
  /** Subaccount SID to associate with the credential. */
  accountSid?: string;
  friendlyName?: string;
}

/** Body of `POST /v1/Credentials/AWS/{Sid}`. */
export interface UpdateCredentialAwsParams {
  friendlyName?: string;
}

/** Body of `POST /v1/Credentials/PublicKeys`. */
export interface CreateCredentialPublicKeyParams {
  /** URL encoded public key. */
  publicKey: string;
  accountSid?: string;
  friendlyName?: string;
}

/** Body of `POST /v1/Credentials/PublicKeys/{Sid}`. */
export interface UpdateCredentialPublicKeyParams {
  friendlyName?: string;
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

const DEFAULT_BASE_URL = "https://accounts.twilio.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function encodeBase64(value: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const bytes = new TextEncoder().encode(value);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i] ?? 0;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    out += alphabet.charAt(b0 >> 2);
    out += alphabet.charAt(((b0 & 3) << 4) | ((b1 ?? 0) >> 4));
    out += b1 === undefined ? "=" : alphabet.charAt(((b1 & 15) << 2) | ((b2 ?? 0) >> 6));
    out += b2 === undefined ? "=" : alphabet.charAt(b2 & 63);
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

function fillPath(path: string, params: Record<string, string>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the Twilio Accounts API.
 *
 * @example
 * const client = new OrchidClient({ accountSid, authToken });
 * const aws = await client.listCredentialAws({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly authorization: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.authorization =
      options.authorization ??
      (options.accountSid !== undefined && options.authToken !== undefined
        ? `Basic ${encodeBase64(`${options.accountSid}:${options.authToken}`)}`
        : undefined);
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

  /** `POST /v1/AuthTokens/Promote` — promote the secondary Auth Token to primary. */
  async updateAuthTokenPromotion(options: RequestOptions = {}): Promise<AuthTokenPromotion> {
    return this.request<AuthTokenPromotion>("POST", "/v1/AuthTokens/Promote", {}, options);
  }

  /** `DELETE /v1/AuthTokens/Secondary` — delete the secondary Auth Token. */
  async deleteSecondaryAuthToken(options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/AuthTokens/Secondary", {}, options);
  }

  /** `POST /v1/AuthTokens/Secondary` — create a new secondary Auth Token. */
  async createSecondaryAuthToken(options: RequestOptions = {}): Promise<SecondaryAuthToken> {
    return this.request<SecondaryAuthToken>("POST", "/v1/AuthTokens/Secondary", {}, options);
  }

  /** `GET /v1/Credentials/AWS` — list AWS credentials for the account. */
  async listCredentialAws(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListCredentialAwsResponse> {
    return this.request<ListCredentialAwsResponse>(
      "GET",
      "/v1/Credentials/AWS",
      { query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken } },
      options
    );
  }

  /** `POST /v1/Credentials/AWS` — create an AWS credential. */
  async createCredentialAws(
    params: CreateCredentialAwsParams,
    options: RequestOptions = {}
  ): Promise<CredentialAws> {
    return this.request<CredentialAws>(
      "POST",
      "/v1/Credentials/AWS",
      {
        form: {
          Credentials: params.credentials,
          AccountSid: params.accountSid,
          FriendlyName: params.friendlyName,
        },
      },
      options
    );
  }

  /** `DELETE /v1/Credentials/AWS/{Sid}` — delete an AWS credential. */
  async deleteCredentialAws(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>("DELETE", "/v1/Credentials/AWS/{Sid}", { path: { Sid: sid } }, options);
  }

  /** `GET /v1/Credentials/AWS/{Sid}` — fetch one AWS credential. */
  async fetchCredentialAws(sid: string, options: RequestOptions = {}): Promise<CredentialAws> {
    return this.request<CredentialAws>(
      "GET",
      "/v1/Credentials/AWS/{Sid}",
      { path: { Sid: sid } },
      options
    );
  }

  /** `POST /v1/Credentials/AWS/{Sid}` — update an AWS credential. */
  async updateCredentialAws(
    sid: string,
    params: UpdateCredentialAwsParams = {},
    options: RequestOptions = {}
  ): Promise<CredentialAws> {
    return this.request<CredentialAws>(
      "POST",
      "/v1/Credentials/AWS/{Sid}",
      { path: { Sid: sid }, form: { FriendlyName: params.friendlyName } },
      options
    );
  }

  /** `GET /v1/Credentials/PublicKeys` — list public key credentials. */
  async listCredentialPublicKey(
    params: PageParams = {},
    options: RequestOptions = {}
  ): Promise<ListCredentialPublicKeyResponse> {
    return this.request<ListCredentialPublicKeyResponse>(
      "GET",
      "/v1/Credentials/PublicKeys",
      { query: { PageSize: params.pageSize, Page: params.page, PageToken: params.pageToken } },
      options
    );
  }

  /** `POST /v1/Credentials/PublicKeys` — create a public key credential. */
  async createCredentialPublicKey(
    params: CreateCredentialPublicKeyParams,
    options: RequestOptions = {}
  ): Promise<CredentialPublicKey> {
    return this.request<CredentialPublicKey>(
      "POST",
      "/v1/Credentials/PublicKeys",
      {
        form: {
          PublicKey: params.publicKey,
          AccountSid: params.accountSid,
          FriendlyName: params.friendlyName,
        },
      },
      options
    );
  }

  /** `DELETE /v1/Credentials/PublicKeys/{Sid}` — delete a public key credential. */
  async deleteCredentialPublicKey(sid: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v1/Credentials/PublicKeys/{Sid}",
      { path: { Sid: sid } },
      options
    );
  }

  /** `GET /v1/Credentials/PublicKeys/{Sid}` — fetch one public key credential. */
  async fetchCredentialPublicKey(sid: string, options: RequestOptions = {}): Promise<CredentialPublicKey> {
    return this.request<CredentialPublicKey>(
      "GET",
      "/v1/Credentials/PublicKeys/{Sid}",
      { path: { Sid: sid } },
      options
    );
  }

  /** `POST /v1/Credentials/PublicKeys/{Sid}` — update a public key credential. */
  async updateCredentialPublicKey(
    sid: string,
    params: UpdateCredentialPublicKeyParams = {},
    options: RequestOptions = {}
  ): Promise<CredentialPublicKey> {
    return this.request<CredentialPublicKey>(
      "POST",
      "/v1/Credentials/PublicKeys/{Sid}",
      { path: { Sid: sid }, form: { FriendlyName: params.friendlyName } },
      options
    );
  }

  /** `DELETE /v1/SafeList/Numbers` — remove a phone number from the SafeList. */
  async deleteSafelist(phoneNumber: string, options: RequestOptions = {}): Promise<void> {
    return this.request<void>(
      "DELETE",
      "/v1/SafeList/Numbers",
      { query: { PhoneNumber: phoneNumber } },
      options
    );
  }

  /** `GET /v1/SafeList/Numbers` — check whether a phone number is SafeListed. */
  async fetchSafelist(phoneNumber: string, options: RequestOptions = {}): Promise<Safelist> {
    return this.request<Safelist>(
      "GET",
      "/v1/SafeList/Numbers",
      { query: { PhoneNumber: phoneNumber } },
      options
    );
  }

  /** `POST /v1/SafeList/Numbers` — add a phone number to the SafeList. */
  async createSafelist(phoneNumber: string, options: RequestOptions = {}): Promise<Safelist> {
    return this.request<Safelist>(
      "POST",
      "/v1/SafeList/Numbers",
      { form: { PhoneNumber: phoneNumber } },
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    parts: {
      path?: Record<string, string>;
      query?: Record<string, QueryValue>;
      form?: Record<string, FormValue>;
    },
    options: RequestOptions
  ): Promise<T> {
    const resolvedPath = fillPath(path, parts.path ?? {});
    const url = this.buildUrl(resolvedPath, parts.query);
    const formBody = parts.form
      ? new URLSearchParams(
          Object.entries(parts.form)
            .filter(([, value]) => value !== undefined && value !== null)
            .map(([key, value]) => [key, String(value)])
        ).toString()
      : undefined;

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
        if (this.authorization !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.authorization));
        }
        if (formBody !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: formBody,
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
        throw new ApiError(`HTTP ${response.status} for ${method} ${resolvedPath}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${resolvedPath}`);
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
