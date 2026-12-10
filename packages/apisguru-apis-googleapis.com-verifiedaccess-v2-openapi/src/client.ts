/**
 * Zero-dependency TypeScript SDK for the Chrome Verified Access API
 * (`apisguru-apis-googleapis.com-verifiedaccess-v2-openapi`).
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
  { method: "POST", path: "/v2/challenge:generate", operationId: "verifiedaccess.challenge.generate" },
  { method: "POST", path: "/v2/challenge:verify", operationId: "verifiedaccess.challenge.verify" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/**
 * Query parameters shared by every operation of this API
 * (Google API discovery "standard parameters").
 */
export interface StandardQuery {
  /** V1 error format (`"1"` or `"2"`). Sent as `$.xgafv`. */
  readonly xgafv?: "1" | "2";
  /** OAuth access token. */
  readonly accessToken?: string;
  /** Data format for response (`json`, `media`, `proto`). */
  readonly alt?: "json" | "media" | "proto";
  /** JSONP callback name. */
  readonly callback?: string;
  /** Selector specifying which fields to include in a partial response. */
  readonly fields?: string;
  /** API key for the project. Required unless an OAuth 2.0 token is supplied. */
  readonly key?: string;
  /** OAuth 2.0 token for the current user. */
  readonly oauthToken?: string;
  /** Returns response with indentations and line breaks. */
  readonly prettyPrint?: boolean;
  /** Arbitrary quota identifier, at most 40 characters. */
  readonly quotaUser?: string;
  /** Upload protocol for media (`raw`, `multipart`). */
  readonly uploadProtocol?: string;
  /** Legacy upload protocol for media (`media`, `multipart`). */
  readonly uploadType?: string;
}

/** Result message for `challenge.generate`. */
export interface Challenge {
  /** Generated challenge, the bytes representation of SignedData (base64). */
  readonly challenge?: string;
}

/** A generic empty message. */
export interface Empty {
  readonly [key: string]: never;
}

/** Properties of the CrowdStrike agent installed on a device. */
export interface CrowdStrikeAgent {
  /** The Agent ID of the Crowdstrike agent. */
  readonly agentId?: string;
  /** The Customer ID to which the agent belongs. */
  readonly customerId?: string;
}

/** The device signals as reported by Chrome. */
export interface DeviceSignals {
  readonly allowScreenLock?: boolean;
  readonly browserVersion?: string;
  readonly builtInDnsClientEnabled?: boolean;
  readonly chromeRemoteDesktopAppBlocked?: boolean;
  readonly crowdStrikeAgent?: CrowdStrikeAgent;
  readonly deviceAffiliationIds?: readonly string[];
  readonly deviceEnrollmentDomain?: string;
  readonly deviceManufacturer?: string;
  readonly deviceModel?: string;
  readonly diskEncryption?:
    | "DISK_ENCRYPTION_UNSPECIFIED"
    | "DISK_ENCRYPTION_UNKNOWN"
    | "DISK_ENCRYPTION_DISABLED"
    | "DISK_ENCRYPTION_ENCRYPTED";
  readonly displayName?: string;
  readonly hostname?: string;
  readonly imei?: readonly string[];
  readonly macAddresses?: readonly string[];
  readonly meid?: readonly string[];
  readonly operatingSystem?:
    | "OPERATING_SYSTEM_UNSPECIFIED"
    | "CHROME_OS"
    | "CHROMIUM_OS"
    | "WINDOWS"
    | "MAC_OS_X"
    | "LINUX";
  readonly osFirewall?:
    | "OS_FIREWALL_UNSPECIFIED"
    | "OS_FIREWALL_UNKNOWN"
    | "OS_FIREWALL_DISABLED"
    | "OS_FIREWALL_ENABLED";
  readonly osVersion?: string;
  readonly passwordProtectionWarningTrigger?:
    | "PASSWORD_PROTECTION_WARNING_TRIGGER_UNSPECIFIED"
    | "POLICY_UNSET"
    | "PASSWORD_PROTECTION_OFF"
    | "PASSWORD_REUSE"
    | "PHISHING_REUSE";
  readonly profileAffiliationIds?: readonly string[];
  readonly realtimeUrlCheckMode?:
    | "REALTIME_URL_CHECK_MODE_UNSPECIFIED"
    | "REALTIME_URL_CHECK_MODE_DISABLED"
    | "REALTIME_URL_CHECK_MODE_ENABLED_MAIN_FRAME";
  readonly safeBrowsingProtectionLevel?:
    | "SAFE_BROWSING_PROTECTION_LEVEL_UNSPECIFIED"
    | "INACTIVE"
    | "STANDARD"
    | "ENHANCED";
  readonly screenLockSecured?:
    | "SCREEN_LOCK_SECURED_UNSPECIFIED"
    | "SCREEN_LOCK_SECURED_UNKNOWN"
    | "SCREEN_LOCK_SECURED_DISABLED"
    | "SCREEN_LOCK_SECURED_ENABLED";
  readonly secureBootMode?:
    | "SECURE_BOOT_MODE_UNSPECIFIED"
    | "SECURE_BOOT_MODE_UNKNOWN"
    | "SECURE_BOOT_MODE_DISABLED"
    | "SECURE_BOOT_MODE_ENABLED";
  readonly serialNumber?: string;
  readonly siteIsolationEnabled?: boolean;
  readonly systemDnsServers?: readonly string[];
  readonly thirdPartyBlockingEnabled?: boolean;
  readonly trigger?: "TRIGGER_UNSPECIFIED" | "TRIGGER_BROWSER_NAVIGATION" | "TRIGGER_LOGIN_SCREEN";
  readonly windowsMachineDomain?: string;
  readonly windowsUserDomain?: string;
}

/** Signed challenge response submitted to `challenge.verify`. */
export interface VerifyChallengeResponseRequest {
  /** Required. The generated response to the challenge (base64 SignedData). */
  readonly challengeResponse?: string;
  /** Optional. Expected identity of the device or user associated with the key. */
  readonly expectedIdentity?: string;
}

/** Device attested key trust level. */
export type KeyTrustLevel =
  | "KEY_TRUST_LEVEL_UNSPECIFIED"
  | "CHROME_OS_VERIFIED_MODE"
  | "CHROME_OS_DEVELOPER_MODE"
  | "CHROME_BROWSER_HW_KEY"
  | "CHROME_BROWSER_OS_KEY"
  | "CHROME_BROWSER_NO_KEY";

/** Result message for `challenge.verify`. */
export interface VerifyChallengeResponseResult {
  readonly attestedDeviceId?: string;
  readonly customerId?: string;
  readonly deviceEnrollmentId?: string;
  readonly devicePermanentId?: string;
  /** Deprecated. Device signal as a JSON string; prefer `deviceSignals`. */
  readonly deviceSignal?: string;
  readonly deviceSignals?: DeviceSignals;
  readonly keyTrustLevel?: KeyTrustLevel;
  readonly profileCustomerId?: string;
  readonly profileKeyTrustLevel?: KeyTrustLevel;
  readonly signedPublicKeyAndChallenge?: string;
  readonly virtualDeviceId?: string;
  readonly virtualProfileId?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** OAuth2 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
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
  /** Overrides the client timeout for this call only. */
  timeoutMs?: number;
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

const DEFAULT_BASE_URL = "https://verifiedaccess.googleapis.com";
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

/** Map the typed {@link StandardQuery} onto raw query-string names. */
export function standardQueryParams(query: StandardQuery): Record<string, QueryValue> {
  return {
    "$.xgafv": query.xgafv,
    access_token: query.accessToken,
    alt: query.alt,
    callback: query.callback,
    fields: query.fields,
    key: query.key,
    oauth_token: query.oauthToken,
    prettyPrint: query.prettyPrint,
    quotaUser: query.quotaUser,
    upload_protocol: query.uploadProtocol,
    uploadType: query.uploadType,
  };
}

/**
 * Typed client for the Chrome Verified Access API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.GOOGLE_TOKEN });
 * const { challenge } = await client.generateChallenge();
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = options.accessToken;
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

  /** `POST /v2/challenge:generate` — generates a new challenge. */
  async generateChallenge(
    body: Empty = {},
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<Challenge> {
    return this.request<Challenge>(
      "POST",
      "/v2/challenge:generate",
      standardQueryParams(query),
      options,
      body
    );
  }

  /** `POST /v2/challenge:verify` — verifies the challenge response. */
  async verifyChallenge(
    body: VerifyChallengeResponseRequest,
    query: StandardQuery = {},
    options: RequestOptions = {}
  ): Promise<VerifyChallengeResponseResult> {
    return this.request<VerifyChallengeResponseResult>(
      "POST",
      "/v2/challenge:verify",
      standardQueryParams(query),
      options,
      body
    );
  }

  /** Execute a request against a known endpoint path with retries and timeouts. */
  async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue> = {},
    options: RequestOptions = {},
    body?: unknown
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const timeout = options.timeoutMs ?? this.timeoutMs;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeout);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        let payload: string | undefined;
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
          payload = JSON.stringify(body);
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

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
