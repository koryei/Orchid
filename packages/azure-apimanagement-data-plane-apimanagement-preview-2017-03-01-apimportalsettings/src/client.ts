/**
 * Zero-dependency TypeScript SDK for the Azure API Management developer portal
 * settings API
 * (`azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimportalsettings`).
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
  { method: "GET", path: "/portalsettings/signin", operationId: "SignInSettings_Get" },
  { method: "PATCH", path: "/portalsettings/signin", operationId: "SignInSettings_Update" },
  { method: "PUT", path: "/portalsettings/signin", operationId: "SignInSettings_CreateOrUpdate" },
  { method: "GET", path: "/portalsettings/signup", operationId: "SignUpSettings_Get" },
  { method: "PATCH", path: "/portalsettings/signup", operationId: "SignUpSettings_Update" },
  { method: "PUT", path: "/portalsettings/signup", operationId: "SignUpSettings_CreateOrUpdate" },
  { method: "GET", path: "/portalsettings/delegation", operationId: "DelegationSettings_Get" },
  { method: "PATCH", path: "/portalsettings/delegation", operationId: "DelegationSettings_Update" },
  {
    method: "PUT",
    path: "/portalsettings/delegation",
    operationId: "DelegationSettings_CreateOrUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Sign-In settings for the Developer Portal. */
export interface PortalSigninSettings {
  /** Redirect Anonymous users to the Sign-In page. */
  readonly enabled?: boolean;
}

/** Terms of service contract properties. */
export interface TermsOfServiceProperties {
  /** A terms of service text. */
  readonly text?: string;
  /** Display terms of service during a sign-up process. */
  readonly enabled?: boolean;
  /** Ask user for consent to the terms of service. */
  readonly consentRequired?: boolean;
}

/** Sign-up settings contract properties. */
export interface PortalSignupSettings {
  /** Allow users to sign up on a developer portal. */
  readonly enabled?: boolean;
  readonly termsOfService?: TermsOfServiceProperties;
}

/** Subscriptions delegation settings properties. */
export interface SubscriptionsDelegationSettingsProperties {
  /** Enable or disable delegation for subscriptions. */
  readonly enabled?: boolean;
}

/** User registration delegation settings properties. */
export interface RegistrationDelegationSettingsProperties {
  /** Enable or disable delegation for user registration. */
  readonly enabled?: boolean;
}

/** Delegation settings for a developer portal. */
export interface PortalDelegationSettings {
  /** A delegation Url. */
  readonly url?: string;
  /** A base64-encoded validation key to validate, that a request is coming from Azure API Management. */
  readonly validationKey?: string;
  readonly subscriptions?: SubscriptionsDelegationSettingsProperties;
  readonly userRegistration?: RegistrationDelegationSettingsProperties;
}

/** Property-level error contract. */
export interface ErrorFieldContract {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error body contract. */
export interface ErrorResponse {
  readonly code?: string;
  readonly details?: readonly ErrorFieldContract[];
  readonly message?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the API Management data-plane endpoint. */
  baseUrl?: string;
  /** Default `api-version` query parameter value. */
  apiVersion?: string;
  /** Value sent as the `Authorization` header (API key header of the service). */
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

/** Options for the PATCH operations, which require an `If-Match` entity state. */
export interface ConditionalOptions extends RequestOptions {
  /** The entity state (Etag) version of the property to update. `"*"` applies unconditionally. */
  ifMatch: string;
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

const DEFAULT_BASE_URL = "https://apim.azure-api.net";
const DEFAULT_API_VERSION = "2017-03-01";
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

/**
 * Typed client for the Azure API Management developer portal settings API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: key });
 * const signIn = await client.signInSettingsGet();
 */
export class OrchidClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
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
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** Expand `{param}` placeholders of an endpoint path. */
  expandPath(template: string, params: Record<string, string>): string {
    return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = params[key];
      if (value === undefined || value.length === 0) {
        throw new Error(`Missing path parameter: ${key}`);
      }
      return encodeURIComponent(value);
    });
  }

  /** `GET /portalsettings/signin` — get Sign-In settings. */
  async signInSettingsGet(options: RequestOptions = {}): Promise<PortalSigninSettings> {
    return this.request<PortalSigninSettings>(
      "GET",
      "/portalsettings/signin",
      {},
      undefined,
      options
    );
  }

  /** `PATCH /portalsettings/signin` — update Sign-In settings. */
  async signInSettingsUpdate(
    body: PortalSigninSettings,
    options: ConditionalOptions
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      "/portalsettings/signin",
      {},
      body,
      options,
      { "If-Match": options.ifMatch }
    );
  }

  /** `PUT /portalsettings/signin` — create or update Sign-In settings. */
  async signInSettingsCreateOrUpdate(
    body: PortalSigninSettings,
    options: RequestOptions = {}
  ): Promise<PortalSigninSettings | undefined> {
    return this.request<PortalSigninSettings | undefined>(
      "PUT",
      "/portalsettings/signin",
      {},
      body,
      options
    );
  }

  /** `GET /portalsettings/signup` — get Sign-Up settings. */
  async signUpSettingsGet(options: RequestOptions = {}): Promise<PortalSignupSettings> {
    return this.request<PortalSignupSettings>(
      "GET",
      "/portalsettings/signup",
      {},
      undefined,
      options
    );
  }

  /** `PATCH /portalsettings/signup` — update Sign-Up settings. */
  async signUpSettingsUpdate(
    body: PortalSignupSettings,
    options: ConditionalOptions
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      "/portalsettings/signup",
      {},
      body,
      options,
      { "If-Match": options.ifMatch }
    );
  }

  /** `PUT /portalsettings/signup` — create or update Sign-Up settings. */
  async signUpSettingsCreateOrUpdate(
    body: PortalSignupSettings,
    options: RequestOptions = {}
  ): Promise<PortalSignupSettings | undefined> {
    return this.request<PortalSignupSettings | undefined>(
      "PUT",
      "/portalsettings/signup",
      {},
      body,
      options
    );
  }

  /** `GET /portalsettings/delegation` — get Delegation settings. */
  async delegationSettingsGet(options: RequestOptions = {}): Promise<PortalDelegationSettings> {
    return this.request<PortalDelegationSettings>(
      "GET",
      "/portalsettings/delegation",
      {},
      undefined,
      options
    );
  }

  /** `PATCH /portalsettings/delegation` — update Delegation settings. */
  async delegationSettingsUpdate(
    body: PortalDelegationSettings,
    options: ConditionalOptions
  ): Promise<void> {
    await this.request<unknown>(
      "PATCH",
      "/portalsettings/delegation",
      {},
      body,
      options,
      { "If-Match": options.ifMatch }
    );
  }

  /** `PUT /portalsettings/delegation` — create or update Delegation settings. */
  async delegationSettingsCreateOrUpdate(
    body: PortalDelegationSettings,
    options: RequestOptions = {}
  ): Promise<PortalDelegationSettings | undefined> {
    return this.request<PortalDelegationSettings | undefined>(
      "PUT",
      "/portalsettings/delegation",
      {},
      body,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions,
    extraHeaders: Record<string, string> = {}
  ): Promise<T> {
    const url = this.buildUrl(path, { "api-version": this.apiVersion, ...query });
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
        for (const [key, value] of Object.entries(extraHeaders)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        if (this.apiKey !== undefined) {
          headers.set("Authorization", sanitizeHeaderValue(this.apiKey));
        }
        headers.set("Accept", "application/json");

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = JSON.stringify(body);
          if (!headers.has("Content-Type")) {
            headers.set("Content-Type", "application/json");
          }
        }

        const response = await this.fetchFn(url, init);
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
