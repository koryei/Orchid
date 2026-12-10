/**
 * Zero-dependency TypeScript SDK for the Neutrino API
 * (`apisguru-apis-neutrinoapi.net-3.6.4-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers`, `URLSearchParams` and
 * `AbortController`. Authentication is header based (`api-key` + `user-id`).
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/bad-word-filter", operationId: "BadWordFilter" },
  { method: "GET", path: "/bin-list-download", operationId: "BINListDownload" },
  { method: "GET", path: "/bin-lookup", operationId: "BINLookup" },
  { method: "POST", path: "/browser-bot", operationId: "BrowserBot" },
  { method: "GET", path: "/convert", operationId: "Convert" },
  { method: "GET", path: "/domain-lookup", operationId: "DomainLookup" },
  { method: "GET", path: "/email-validate", operationId: "EmailValidate" },
  { method: "GET", path: "/email-verify", operationId: "EmailVerify" },
  { method: "GET", path: "/geocode-address", operationId: "GeocodeAddress" },
  { method: "GET", path: "/geocode-reverse", operationId: "GeocodeReverse" },
  { method: "GET", path: "/hlr-lookup", operationId: "HLRLookup" },
  { method: "GET", path: "/host-reputation", operationId: "HostReputation" },
  { method: "POST", path: "/html-clean", operationId: "HTMLClean" },
  { method: "POST", path: "/html-render", operationId: "HTMLRender" },
  { method: "POST", path: "/image-resize", operationId: "ImageResize" },
  { method: "POST", path: "/image-watermark", operationId: "ImageWatermark" },
  { method: "GET", path: "/ip-blocklist", operationId: "IPBlocklist" },
  { method: "GET", path: "/ip-blocklist-download", operationId: "IPBlocklistDownload" },
  { method: "GET", path: "/ip-info", operationId: "IPInfo" },
  { method: "GET", path: "/ip-probe", operationId: "IPProbe" },
  { method: "POST", path: "/phone-playback", operationId: "PhonePlayback" },
  { method: "GET", path: "/phone-validate", operationId: "PhoneValidate" },
  { method: "POST", path: "/phone-verify", operationId: "PhoneVerify" },
  { method: "POST", path: "/qr-code", operationId: "QRCode" },
  { method: "POST", path: "/sms-verify", operationId: "SMSVerify" },
  { method: "GET", path: "/ua-lookup", operationId: "UALookup" },
  { method: "GET", path: "/url-info", operationId: "URLInfo" },
  { method: "GET", path: "/verify-security-code", operationId: "VerifySecurityCode" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string or form parameter. */
export type ParamValue = string | number | boolean | null | undefined | readonly string[];

/** A parameter bag accepted by the generic request helpers. */
export type ParamBag = Record<string, ParamValue>;

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://api.neutrinoapi.com`. */
  baseUrl?: string;
  /** Neutrino `user-id` header. */
  userId?: string;
  /** Neutrino `api-key` header. */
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

/* ------------------------------------------------------------------ */
/* Typed parameter objects (camelCase maps to the kebab-case wire name) */
/* ------------------------------------------------------------------ */

export interface BadWordFilterParams {
  content: string;
  catalog?: string;
  censorCharacter?: string;
}
export interface BinListDownloadParams {
  includeIso3?: boolean;
  include8digit?: boolean;
}
export interface BinLookupParams {
  binNumber: string;
  customerIp?: string;
}
export interface BrowserBotParams {
  url: string;
  delay?: number;
  exec?: readonly string[];
  ignoreCertificateErrors?: boolean;
  selector?: string;
  timeout?: number;
  userAgent?: string;
}
export interface ConvertParams {
  fromValue: string;
  fromType: string;
  toType: string;
}
export interface DomainLookupParams {
  host: string;
  live?: boolean;
}
export interface EmailValidateParams {
  email: string;
  fixTypos?: boolean;
}
export interface EmailVerifyParams {
  email: string;
  fixTypos?: boolean;
}
export interface GeocodeAddressParams {
  address?: string;
  houseNumber?: string;
  street?: string;
  city?: string;
  county?: string;
  state?: string;
  postalCode?: string;
  countryCode?: string;
  languageCode?: string;
  fuzzySearch?: boolean;
}
export interface GeocodeReverseParams {
  latitude: string;
  longitude: string;
  languageCode?: string;
  zoom?: string;
}
export interface HlrLookupParams {
  number: string;
  countryCode?: string;
}
export interface HostReputationParams {
  host: string;
  listRating?: number;
  zones?: string;
}
export interface HtmlCleanParams {
  content: string;
  outputType: string;
}
export interface HtmlRenderParams {
  content: string;
  css?: string;
  delay?: number;
  footer?: string;
  format?: string;
  grayscale?: boolean;
  header?: string;
  ignoreCertificateErrors?: boolean;
  imageHeight?: number;
  imageWidth?: number;
  landscape?: boolean;
  margin?: number;
  marginBottom?: number;
  marginLeft?: number;
  marginRight?: number;
  marginTop?: number;
  pageHeight?: number;
  pageSize?: string;
  pageWidth?: number;
  timeout?: number;
  title?: string;
  zoom?: number;
}
export interface ImageResizeParams {
  imageUrl: string;
  width: number;
  height?: number;
  bgColor?: string;
  format?: string;
  resizeMode?: string;
}
export interface ImageWatermarkParams {
  imageUrl: string;
  watermarkUrl: string;
  width?: number;
  height?: number;
  bgColor?: string;
  format?: string;
  opacity?: number;
  position?: string;
  resizeMode?: string;
}
export interface IpBlocklistParams {
  ip: string;
  vpnLookup?: boolean;
}
export interface IpBlocklistDownloadParams {
  format?: string;
  includeVpn?: boolean;
  cidr?: boolean;
  ip6?: boolean;
}
export interface IpInfoParams {
  ip: string;
  reverseLookup?: boolean;
}
export interface IpProbeParams {
  ip: string;
}
export interface PhonePlaybackParams {
  number: string;
  audioUrl: string;
  limit?: number;
  limitTtl?: number;
}
export interface PhoneValidateParams {
  number: string;
  countryCode?: string;
  ip?: string;
}
export interface PhoneVerifyParams {
  number: string;
  codeLength?: number;
  countryCode?: string;
  languageCode?: string;
  limit?: number;
  limitTtl?: number;
  playbackDelay?: number;
  securityCode?: number;
}
export interface QrCodeParams {
  content: string;
  bgColor?: string;
  fgColor?: string;
  height?: number;
  width?: number;
}
export interface SmsVerifyParams {
  number: string;
  codeLength?: number;
  countryCode?: string;
  languageCode?: string;
  limit?: number;
  limitTtl?: number;
  securityCode?: number;
}
export interface UaLookupParams {
  ua: string;
  uaVersion?: string;
  uaPlatform?: string;
  uaPlatformVersion?: string;
  uaMobile?: string;
  deviceModel?: string;
  deviceBrand?: string;
}
export interface UrlInfoParams {
  url: string;
  fetchContent?: boolean;
  ignoreCertificateErrors?: boolean;
  timeout?: number;
  retry?: number;
}
export interface VerifySecurityCodeParams {
  securityCode: string;
  limitBy?: string;
}

const DEFAULT_BASE_URL = "https://api.neutrinoapi.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function kebabCase(key: string): string {
  return key.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
}

function isEmpty(value: ParamValue): boolean {
  return value === undefined || value === null || value === "";
}

function fill(target: URLSearchParams, params: object | undefined, arrayStyle: "repeat" | "join"): void {
  if (!params) {
    return;
  }
  for (const [key, raw] of Object.entries(params)) {
    const value = raw as ParamValue;
    if (isEmpty(value)) {
      continue;
    }
    const name = kebabCase(key);
    if (Array.isArray(value)) {
      const items: readonly string[] = value;
      if (arrayStyle === "join") {
        target.set(name, items.join(","));
      } else {
        for (const item of items) {
          target.append(name, item);
        }
      }
      continue;
    }
    target.set(name, String(value));
  }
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

function parseJson(text: string, ok: boolean): unknown {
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
 * Typed client for the Neutrino API.
 *
 * @example
 * const client = new OrchidClient({ apiKey, userId });
 * const info = await client.ipInfo({ ip: "1.1.1.1" });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly userId: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.userId = options.userId;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    if (path.startsWith("//")) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    fill(url.searchParams, query, "join");
    return url;
  }

  /* ---- GET endpoints ---- */

  /** `GET /bin-list-download` — download the entire BIN database. */
  binListDownload(params: BinListDownloadParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.text("GET", "/bin-list-download", params, undefined, options);
  }

  /** `GET /bin-lookup` — BIN/IIN lookup. */
  binLookup(params: BinLookupParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/bin-lookup", params, undefined, options);
  }

  /** `GET /convert` — currency and unit conversion. */
  convert(params: ConvertParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/convert", params, undefined, options);
  }

  /** `GET /domain-lookup` — domain details and blocklist detection. */
  domainLookup(params: DomainLookupParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/domain-lookup", params, undefined, options);
  }

  /** `GET /email-validate` — parse, validate and clean an email address. */
  emailValidate(params: EmailValidateParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/email-validate", params, undefined, options);
  }

  /** `GET /email-verify` — SMTP based email verification. */
  emailVerify(params: EmailVerifyParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/email-verify", params, undefined, options);
  }

  /** `GET /geocode-address` — geocode an address or place name. */
  geocodeAddress(params: GeocodeAddressParams = {}, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/geocode-address", params, undefined, options);
  }

  /** `GET /geocode-reverse` — coordinates to a real world address. */
  geocodeReverse(params: GeocodeReverseParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/geocode-reverse", params, undefined, options);
  }

  /** `GET /hlr-lookup` — mobile device status via the global cellular network. */
  hlrLookup(params: HlrLookupParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/hlr-lookup", params, undefined, options);
  }

  /** `GET /host-reputation` — host reputation against DNSBL blocklists. */
  hostReputation(params: HostReputationParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/host-reputation", params, undefined, options);
  }

  /** `GET /ip-blocklist` — detect malicious or dangerous IP addresses. */
  ipBlocklist(params: IpBlocklistParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/ip-blocklist", params, undefined, options);
  }

  /** `GET /ip-blocklist-download` — direct feed of the IP blocklist data. */
  ipBlocklistDownload(params: IpBlocklistDownloadParams = {}, options: RequestOptions = {}): Promise<string> {
    return this.text("GET", "/ip-blocklist-download", params, undefined, options);
  }

  /** `GET /ip-info` — location information and reverse DNS for an IP. */
  ipInfo(params: IpInfoParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/ip-info", params, undefined, options);
  }

  /** `GET /ip-probe` — realtime network probe against an IP address. */
  ipProbe(params: IpProbeParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/ip-probe", params, undefined, options);
  }

  /** `GET /phone-validate` — parse, validate and locate a phone number. */
  phoneValidate(params: PhoneValidateParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/phone-validate", params, undefined, options);
  }

  /** `GET /ua-lookup` — user-agent parsing from a string or client hints. */
  uaLookup(params: UaLookupParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/ua-lookup", params, undefined, options);
  }

  /** `GET /url-info` — parse, analyze and retrieve content from a URL. */
  urlInfo(params: UrlInfoParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("GET", "/url-info", params, undefined, options);
  }

  /** `GET /verify-security-code` — check a security code sent via SMS/Phone verify. */
  verifySecurityCode(
    params: VerifySecurityCodeParams,
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.json("GET", "/verify-security-code", params, undefined, options);
  }

  /* ---- POST endpoints (application/x-www-form-urlencoded) ---- */

  /** `POST /bad-word-filter` — detect bad words and profanity in text. */
  badWordFilter(params: BadWordFilterParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("POST", "/bad-word-filter", undefined, params, options);
  }

  /** `POST /browser-bot` — extract content and execute JavaScript on a website. */
  browserBot(params: BrowserBotParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("POST", "/browser-bot", undefined, params, options);
  }

  /** `POST /html-clean` — clean and sanitize untrusted HTML. */
  htmlClean(params: HtmlCleanParams, options: RequestOptions = {}): Promise<string> {
    return this.text("POST", "/html-clean", undefined, params, options);
  }

  /** `POST /html-render` — render HTML content to PDF, JPG or PNG. */
  htmlRender(params: HtmlRenderParams, options: RequestOptions = {}): Promise<string> {
    return this.text("POST", "/html-render", undefined, params, options);
  }

  /** `POST /image-resize` — resize an image to JPEG or PNG. */
  imageResize(params: ImageResizeParams, options: RequestOptions = {}): Promise<string> {
    return this.text("POST", "/image-resize", undefined, params, options);
  }

  /** `POST /image-watermark` — watermark one image with another. */
  imageWatermark(params: ImageWatermarkParams, options: RequestOptions = {}): Promise<string> {
    return this.text("POST", "/image-watermark", undefined, params, options);
  }

  /** `POST /phone-playback` — automated call playing back an audio message. */
  phonePlayback(params: PhonePlaybackParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("POST", "/phone-playback", undefined, params, options);
  }

  /** `POST /phone-verify` — automated call playing back a security code. */
  phoneVerify(params: PhoneVerifyParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("POST", "/phone-verify", undefined, params, options);
  }

  /** `POST /qr-code` — generate a QR code PNG image. */
  qrCode(params: QrCodeParams, options: RequestOptions = {}): Promise<string> {
    return this.text("POST", "/qr-code", undefined, params, options);
  }

  /** `POST /sms-verify` — send a security code via SMS. */
  smsVerify(params: SmsVerifyParams, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.json("POST", "/sms-verify", undefined, params, options);
  }

  /* ---- transport ---- */

  private json(
    method: string,
    path: string,
    query: object | undefined,
    form: object | undefined,
    options: RequestOptions
  ): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>(method, path, query, form, "json", options);
  }

  private text(
    method: string,
    path: string,
    query: object | undefined,
    form: object | undefined,
    options: RequestOptions
  ): Promise<string> {
    return this.request<string>(method, path, query, form, "text", options);
  }

  private async request<T>(
    method: string,
    path: string,
    query: object | undefined,
    form: object | undefined,
    responseType: "json" | "text",
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const body = form ? this.encodeForm(form) : undefined;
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
        if (this.apiKey) {
          headers.set("api-key", sanitizeHeaderValue(this.apiKey));
        }
        if (this.userId) {
          headers.set("user-id", sanitizeHeaderValue(this.userId));
        }
        headers.set("Accept", responseType === "json" ? "application/json" : "*/*");
        if (body !== undefined) {
          headers.set("Content-Type", "application/x-www-form-urlencoded");
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body,
          signal: controller.signal,
        });
        const raw = await response.text();

        if (response.ok) {
          if (responseType === "text") {
            return raw as T;
          }
          return parseJson(raw, true) as T;
        }
        const parsed = parseJson(raw, false);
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

  private encodeForm(form: object): URLSearchParams {
    const body = new URLSearchParams();
    fill(body, form, "repeat");
    return body;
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
