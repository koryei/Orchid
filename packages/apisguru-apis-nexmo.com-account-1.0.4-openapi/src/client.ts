/**
 * Zero-dependency TypeScript SDK for the Vonage (Nexmo) Account API 1.0.4.
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */
import type {
  AccountBalance,
  AccountSettings,
  AccountSettingsRequest,
  CreateSecretRequest,
  ErrorResponse,
  RegisterEmailRequest,
  RegisterEmailResponse,
  SecretInfo,
  SecretList,
  SuccessResponse,
  TopupRequest,
} from "./types";

/** Default API origin for the secret management endpoints. */
export const DEFAULT_BASE_URL = "https://api.nexmo.com";

/** API origin used by the balance and configuration endpoints. */
export const REST_BASE_URL = "https://rest.nexmo.com";

/** A single OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** Origin that overrides {@link DEFAULT_BASE_URL} for this operation. */
  readonly server?: string;
}

const EP_GET_ACCOUNT_BALANCE: EndpointSpec = {
  method: "GET",
  path: "/account/get-balance",
  operationId: "getAccountBalance",
  server: REST_BASE_URL,
};
const EP_REGISTER_SENDER: EndpointSpec = {
  method: "POST",
  path: "/account/register-sender",
  operationId: "registerSender",
  server: REST_BASE_URL,
};
const EP_CHANGE_ACCOUNT_SETTINGS: EndpointSpec = {
  method: "POST",
  path: "/account/settings",
  operationId: "changeAccountSettings",
  server: REST_BASE_URL,
};
const EP_TOP_UP_ACCOUNT_BALANCE: EndpointSpec = {
  method: "POST",
  path: "/account/top-up",
  operationId: "topUpAccountBalance",
  server: REST_BASE_URL,
};
const EP_RETRIEVE_API_SECRETS: EndpointSpec = {
  method: "GET",
  path: "/accounts/{api_key}/secrets",
  operationId: "retrieveAPISecrets",
};
const EP_CREATE_API_SECRET: EndpointSpec = {
  method: "POST",
  path: "/accounts/{api_key}/secrets",
  operationId: "createAPISecret",
};
const EP_REVOKE_API_SECRET: EndpointSpec = {
  method: "DELETE",
  path: "/accounts/{api_key}/secrets/{secret_id}",
  operationId: "revokeAPISecret",
};
const EP_RETRIEVE_API_SECRET: EndpointSpec = {
  method: "GET",
  path: "/accounts/{api_key}/secrets/{secret_id}",
  operationId: "retrieveAPISecret",
};

/** Manifest of every OpenAPI operation implemented by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  EP_GET_ACCOUNT_BALANCE,
  EP_REGISTER_SENDER,
  EP_CHANGE_ACCOUNT_SETTINGS,
  EP_TOP_UP_ACCOUNT_BALANCE,
  EP_RETRIEVE_API_SECRETS,
  EP_CREATE_API_SECRET,
  EP_REVOKE_API_SECRET,
  EP_RETRIEVE_API_SECRET,
];

/** Configuration for {@link AccountClient}. */
export interface AccountClientConfig {
  /** API origin override; when omitted each operation uses its own server. */
  baseUrl?: string;
  /** Vonage API key, used for query auth and HTTP basic auth. */
  apiKey?: string;
  /** Vonage API secret, used for query auth and HTTP basic auth. */
  apiSecret?: string;
  /** Custom fetch implementation (defaults to `globalThis.fetch`). */
  fetch?: typeof globalThis.fetch;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/5xx responses (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
}

/** Per-call overrides. */
export interface RequestOptions {
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Error thrown for non-2xx responses and malformed payloads. */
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

type AuthMode = "query" | "basic" | "none";
type BodyKind = "json" | "form" | "none";

interface ExecOptions {
  pathParams?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  body?: unknown;
  bodyKind?: BodyKind;
  auth?: AuthMode;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

/** Form-encoded body accepted by the configuration and top-up operations. */
export type FormBody = Record<string, string | number | boolean | undefined>;

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function encodePathSegment(value: string): string {
  if (value.includes("/") || value.includes("\\") || value.includes("..")) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

function toBase64(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function errorMessage(body: unknown): string | undefined {
  if (body && typeof body === "object") {
    const record = body as Record<string, unknown>;
    for (const key of ["detail", "message", "title", "error-code-label"]) {
      const value = record[key];
      if (typeof value === "string" && value.length > 0) return value;
    }
  }
  return undefined;
}

/** Client for the Vonage Account API. */
export class AccountClient {
  readonly baseUrl: string;
  private readonly config: AccountClientConfig;

  constructor(config: AccountClientConfig = {}) {
    this.config = config;
    this.baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  }

  private buildUrl(
    endpoint: EndpointSpec,
    pathParams?: Record<string, string>,
    query?: Record<string, string | number | boolean | undefined>,
    auth: AuthMode = "none",
  ): string {
    const configuredBase = this.config.baseUrl;
    const rawOrigin = configuredBase !== undefined ? configuredBase.replace(/\/+$/, "") : endpoint.server ?? DEFAULT_BASE_URL;
    const origin = new URL(rawOrigin);
    if (origin.protocol !== "https:" && origin.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${origin.protocol}`);
    }
    const resolved = endpoint.path.replace(/\{([^}]+)\}/g, (_match: string, key: string) => {
      const value = pathParams?.[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return encodePathSegment(value);
    });
    const base = configuredBase !== undefined ? this.baseUrl : rawOrigin;
    const url = new URL(`${base}${resolved}`);
    if (url.origin !== origin.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined) url.searchParams.set(key, String(value));
    }
    if (auth === "query") {
      const apiKey = this.config.apiKey;
      const apiSecret = this.config.apiSecret;
      if (apiKey !== undefined) url.searchParams.set("api_key", apiKey);
      if (apiSecret !== undefined) url.searchParams.set("api_secret", apiSecret);
    }
    return url.toString();
  }

  private async execute(endpoint: EndpointSpec, options: ExecOptions = {}): Promise<unknown> {
    const fetchFn = this.config.fetch ?? globalThis.fetch;
    const maxRetries = this.config.maxRetries ?? 2;
    const baseDelayMs = this.config.baseDelayMs ?? 50;
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs ?? 15_000;
    const auth = options.auth ?? "none";
    const bodyKind = options.bodyKind ?? "none";
    const url = this.buildUrl(endpoint, options.pathParams, options.query, auth);

    let payload: string | undefined;
    if (bodyKind === "json" && options.body !== undefined) {
      payload = JSON.stringify(options.body);
    } else if (bodyKind === "form" && options.body !== undefined) {
      const form = new URLSearchParams();
      for (const [key, value] of Object.entries(options.body as FormBody)) {
        if (value !== undefined) form.set(key, String(value));
      }
      payload = form.toString();
    }

    for (let attempt = 0; ; attempt += 1) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.config.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      for (const [key, value] of Object.entries(options.headers ?? {})) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (auth === "basic") {
        const apiKey = this.config.apiKey ?? "";
        const apiSecret = this.config.apiSecret ?? "";
        headers.set("Authorization", `Basic ${toBase64(`${apiKey}:${apiSecret}`)}`);
      }
      if (payload !== undefined) {
        headers.set(
          "Content-Type",
          bodyKind === "form" ? "application/x-www-form-urlencoded" : "application/json",
        );
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const onAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", onAbort, { once: true });

      try {
        const response = await fetchFn(url, {
          method: endpoint.method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : baseDelayMs * (attempt + 1);
          await sleep(delay);
          continue;
        }
        const message = errorMessage(parsed) ?? `HTTP ${response.status}`;
        throw new ApiError(message, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status) && error.status < 500) {
          throw error;
        }
        if (attempt >= maxRetries) {
          throw error;
        }
        await sleep(baseDelayMs * (attempt + 1));
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
  }

  /** Retrieve the current balance of the account. */
  getAccountBalance(options?: RequestOptions): Promise<AccountBalance> {
    return this.execute(EP_GET_ACCOUNT_BALANCE, {
      auth: "query",
      ...options,
    }) as Promise<AccountBalance>;
  }

  /** Register an email sender with an API key for use with Verify V2. */
  registerSender(body: RegisterEmailRequest, options?: RequestOptions): Promise<RegisterEmailResponse> {
    return this.execute(EP_REGISTER_SENDER, {
      auth: "query",
      bodyKind: "json",
      body,
      ...options,
    }) as Promise<RegisterEmailResponse>;
  }

  /** Update the default webhook URLs of the account and return the current settings. */
  changeAccountSettings(body?: AccountSettingsRequest, options?: RequestOptions): Promise<AccountSettings> {
    return this.execute(EP_CHANGE_ACCOUNT_SETTINGS, {
      auth: "query",
      bodyKind: "form",
      body,
      ...options,
    }) as Promise<AccountSettings>;
  }

  /** Trigger a top-up of the account balance when auto-reload is enabled. */
  topUpAccountBalance(body: TopupRequest, options?: RequestOptions): Promise<SuccessResponse> {
    return this.execute(EP_TOP_UP_ACCOUNT_BALANCE, {
      auth: "query",
      bodyKind: "form",
      body,
      ...options,
    }) as Promise<SuccessResponse>;
  }

  /** List the current API secrets of an account using HTTP basic auth. */
  retrieveAPISecrets(apiKey: string, options?: RequestOptions): Promise<SecretList> {
    return this.execute(EP_RETRIEVE_API_SECRETS, {
      auth: "basic",
      pathParams: { api_key: apiKey },
      ...options,
    }) as Promise<SecretList>;
  }

  /** Create a new API secret for an account. */
  createAPISecret(apiKey: string, body: CreateSecretRequest, options?: RequestOptions): Promise<SecretInfo> {
    return this.execute(EP_CREATE_API_SECRET, {
      auth: "basic",
      pathParams: { api_key: apiKey },
      bodyKind: "json",
      body,
      ...options,
    }) as Promise<SecretInfo>;
  }

  /** Revoke one API secret of an account. */
  revokeAPISecret(apiKey: string, secretId: string, options?: RequestOptions): Promise<void> {
    return this.execute(EP_REVOKE_API_SECRET, {
      auth: "basic",
      pathParams: { api_key: apiKey, secret_id: secretId },
      ...options,
    }).then(() => undefined);
  }

  /** Retrieve a single API secret of an account. */
  retrieveAPISecret(apiKey: string, secretId: string, options?: RequestOptions): Promise<SecretInfo> {
    return this.execute(EP_RETRIEVE_API_SECRET, {
      auth: "basic",
      pathParams: { api_key: apiKey, secret_id: secretId },
      ...options,
    }) as Promise<SecretInfo>;
  }
}

/** Create an {@link AccountClient}. */
export function createClient(config: AccountClientConfig = {}): AccountClient {
  return new AccountClient(config);
}

/** Re-exported error envelope type used by the secret management endpoints. */
export type { ErrorResponse };
