/**
 * Zero-dependency TypeScript SDK for the IoTVAS API
 * (`apisguru-apis-firmalyzer.com-iotvas-1.0-openapi`).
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
  { method: "POST", path: "/device/detect", operationId: "detect_device" },
  { method: "GET", path: "/firmware/{firmware_hash}/accounts", operationId: "get_accounts" },
  { method: "GET", path: "/firmware/{firmware_hash}/config-issues", operationId: "get_config_issues" },
  { method: "GET", path: "/firmware/{firmware_hash}/expired-certs", operationId: "get_expired_certs" },
  { method: "GET", path: "/firmware/{firmware_hash}/private-keys", operationId: "get_private_keys" },
  { method: "GET", path: "/firmware/{firmware_hash}/risk", operationId: "get_risk" },
  { method: "GET", path: "/firmware/{firmware_hash}/weak-certs", operationId: "get_weak_certs" },
  { method: "GET", path: "/firmware/{firmware_hash}/weak-keys", operationId: "get_weak_keys" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Values substituted into `{placeholder}` path segments. */
export type PathParams = Record<string, string | number>;

/** Service banners and identifiers captured from a scanned device. */
export interface DeviceFeatures {
  ftp_banner?: string;
  hostname?: string;
  http_response?: string;
  https_response?: string;
  nic_mac?: string;
  snmp_sysdescr?: string;
  snmp_sysoid?: string;
  telnet_banner?: string;
  upnp_response?: string;
}

/** A published firmware release of a device. */
export interface FirmwareInfo {
  download_url?: string | null;
  name?: string | null;
  release_date?: string | null;
  sha2?: string | null;
  version?: string | null;
}

/** A CVE affecting a firmware or component. */
export interface Vulnerability {
  cve_id: string;
  cvss: number;
}

/** Detected device identity plus known vulnerabilities. */
export interface DeviceInfo {
  cve_list?: Vulnerability[] | null;
  device_type?: string | null;
  firmware_info?: FirmwareInfo | null;
  firmware_version?: string | null;
  is_discontinued?: boolean | null;
  latest_firmware_info?: FirmwareInfo | null;
  manufacturer?: string | null;
  model_name?: string | null;
}

/** Public key embedded in a certificate. */
export interface PublicKey {
  algorithm: string;
  bits?: number | null;
}

/** Default OS account discovered inside a firmware image. */
export interface DefaultAccount {
  gid?: number | null;
  hash_algorithm?: string | null;
  home_dir?: string | null;
  name: string;
  pwd_hash?: string | null;
  shell?: string | null;
  uid?: number | null;
}

/** Insecure configuration detected in a firmware service. */
export interface ConfigIssue {
  config_file: string;
  issues?: string[] | null;
  service_name?: string | null;
  suggestions?: string[] | null;
}

/** Expired certificate embedded in a firmware. */
export interface ExpiredCert {
  file_hash: string;
  file_name: string;
  public_key?: PublicKey | null;
  subject_name?: string | null;
  thumb_print?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
}

/** Certificate using a weak fingerprint/signature algorithm. */
export interface WeakCert {
  file_hash: string;
  file_name: string;
  sign_algorithm?: string | null;
  subject_name?: string | null;
  thumb_print?: string | null;
  valid_from?: string | null;
  valid_to?: string | null;
}

/** Cryptographic key embedded in a firmware image. */
export interface CryptoKey {
  algorithm?: string | null;
  bits?: number | null;
  file_hash: string;
  file_name: string;
  pem_type?: string | null;
}

/** Qualitative risk levels for the analysed firmware. */
export interface RiskSummary {
  client_tools_risk: string;
  crypto_risk: string;
  kernel_risk: string;
  net_services_risk: string;
}

/** A firmware component carrying one or more vulnerabilities. */
export interface VulnerableComponent {
  category: string;
  cvss_max: number;
  name: string;
  version: string;
  vulnerabilities: Vulnerability[];
}

/** Aggregate firmware risk analysis. */
export interface FirmwareRisk {
  risk_summary: RiskSummary;
  vulnerable_components: VulnerableComponent[];
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent in the `x-api-key` header. */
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

const DEFAULT_BASE_URL = "https://iotvas-api.firmalyzer.com/api/v1";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const API_KEY_HEADER = "x-api-key";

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
 * Typed client for the IoTVAS API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.IOTVAS_API_KEY });
 * const risk = await client.getRisk("af88b1aaac0b222df8539f3ae1479b5c8eaeae41f1776b5dd2fa805cb33a1175");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a known endpoint, filling `{path}` parameters. */
  buildUrl(path: string, pathParams: PathParams = {}, query: Record<string, QueryValue> = {}): URL {
    const base = this.baseUrl.replace(/\/+$/, "");
    const filled = path.replace(/\{([^}]+)\}/g, (_match: string, name: string) => {
      const value = pathParams[name];
      if (value === undefined) {
        throw new Error(`Missing path parameter: ${name}`);
      }
      return encodeURIComponent(String(value));
    });
    const relative = filled.startsWith("/") ? filled : `/${filled}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `POST /device/detect` — identify a device from banners and MAC address. */
  async detectDevice(features: DeviceFeatures, options: RequestOptions = {}): Promise<DeviceInfo> {
    return this.request<DeviceInfo>("POST", "/device/detect", {}, {}, features, options);
  }

  /** `GET /firmware/{firmware_hash}/accounts` — default accounts and password hashes. */
  async getAccounts(firmwareHash: string, options: RequestOptions = {}): Promise<DefaultAccount[]> {
    return this.firmwareCall<DefaultAccount[]>("accounts", firmwareHash, options);
  }

  /** `GET /firmware/{firmware_hash}/config-issues` — default OS configuration issues. */
  async getConfigIssues(firmwareHash: string, options: RequestOptions = {}): Promise<ConfigIssue[]> {
    return this.firmwareCall<ConfigIssue[]>("config-issues", firmwareHash, options);
  }

  /** `GET /firmware/{firmware_hash}/expired-certs` — expired embedded certificates. */
  async getExpiredCerts(firmwareHash: string, options: RequestOptions = {}): Promise<ExpiredCert[]> {
    return this.firmwareCall<ExpiredCert[]>("expired-certs", firmwareHash, options);
  }

  /** `GET /firmware/{firmware_hash}/private-keys` — private crypto keys in the firmware. */
  async getPrivateKeys(firmwareHash: string, options: RequestOptions = {}): Promise<CryptoKey[]> {
    return this.firmwareCall<CryptoKey[]>("private-keys", firmwareHash, options);
  }

  /** `GET /firmware/{firmware_hash}/risk` — firmware risk analysis. */
  async getRisk(firmwareHash: string, options: RequestOptions = {}): Promise<FirmwareRisk> {
    return this.firmwareCall<FirmwareRisk>("risk", firmwareHash, options);
  }

  /** `GET /firmware/{firmware_hash}/weak-certs` — certificates with weak fingerprinting. */
  async getWeakCerts(firmwareHash: string, options: RequestOptions = {}): Promise<WeakCert[]> {
    return this.firmwareCall<WeakCert[]>("weak-certs", firmwareHash, options);
  }

  /** `GET /firmware/{firmware_hash}/weak-keys` — weak crypto keys with short length. */
  async getWeakKeys(firmwareHash: string, options: RequestOptions = {}): Promise<CryptoKey[]> {
    return this.firmwareCall<CryptoKey[]>("weak-keys", firmwareHash, options);
  }

  private firmwareCall<T>(segment: string, firmwareHash: string, options: RequestOptions): Promise<T> {
    return this.request<T>(
      "GET",
      `/firmware/{firmware_hash}/${segment}`,
      { firmware_hash: firmwareHash },
      {},
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: PathParams,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, pathParams, query);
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
        if (this.apiKey !== undefined && this.apiKey.length > 0) {
          headers.set(API_KEY_HEADER, sanitizeHeaderValue(this.apiKey));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "application/json");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          signal: controller.signal,
          body: body === undefined ? undefined : JSON.stringify(body),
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
