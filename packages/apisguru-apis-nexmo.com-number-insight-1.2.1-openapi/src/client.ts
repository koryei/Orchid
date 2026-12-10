/**
 * Zero-dependency TypeScript SDK for the Vonage (Nexmo) Number Insight API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type ResponseFormat = "json" | "xml";

/** A JSON payload, or the raw XML body when `format` is `xml`. */
export type InsightPayload<T> = T | string;

export interface Credentials {
  apiKey: string;
  apiSecret: string;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  credentials?: Partial<Credentials>;
  headers?: Record<string, string>;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
}

export type NetworkType =
  | "mobile"
  | "landline"
  | "landline_premium"
  | "landline_tollfree"
  | "virtual"
  | "unknown"
  | "pager"
  | "null";

export type CallerType = "business" | "consumer" | "unknown";

export type ValidNumber = "unknown" | "valid" | "not_valid" | "inferred" | "inferred_not_valid";

export type PortedStatus =
  | "unknown"
  | "ported"
  | "not_ported"
  | "assumed_not_ported"
  | "assumed_ported"
  | "null";

export type ReachableStatus =
  | "unknown"
  | "reachable"
  | "undeliverable"
  | "absent"
  | "bad_number"
  | "blacklisted"
  | "null";

export interface CarrierInfo {
  country?: string | null;
  name?: string | null;
  network_code?: string | null;
  network_type?: NetworkType | null;
}

export interface RoamingInfo {
  status?: "roaming" | "not_roaming";
  roaming_country_code?: string;
  roaming_network_code?: string;
  roaming_network_name?: string;
}

export interface CallerIdentity {
  caller_name?: string;
  caller_type?: CallerType;
  first_name?: string;
  last_name?: string;
}

export interface RealtimeData {
  active_status?: string;
  handset_status?: string;
}

export interface BasicInsightResponse {
  request_id?: string;
  international_format_number?: string;
  national_format_number?: string;
  country_code?: string;
  country_code_iso3?: string;
  country_name?: string;
  country_prefix?: string;
  status?: number;
  status_message?: string;
}

export interface StandardInsightResponse extends BasicInsightResponse {
  caller_identity?: CallerIdentity;
  caller_name?: string;
  caller_type?: CallerType;
  current_carrier?: CarrierInfo | null;
  original_carrier?: CarrierInfo | null;
  ported?: PortedStatus;
  request_price?: string;
  refund_price?: string;
  remaining_balance?: string;
}

export interface AdvancedInsightResponse extends StandardInsightResponse {
  lookup_outcome?: number;
  lookup_outcome_message?: string;
  reachable?: ReachableStatus;
  valid_number?: ValidNumber;
  roaming?: RoamingInfo | "unknown" | null;
  real_time_data?: RealtimeData | null;
}

export interface AsyncInsightResponse {
  request_id?: string;
  number?: string;
  status?: number;
  error_text?: string;
  request_price?: string;
  remaining_balance?: string;
}

export interface InsightParams {
  number: string;
  country?: string;
  format?: ResponseFormat;
  apiKey?: string;
  apiSecret?: string;
}

export interface StandardInsightParams extends InsightParams {
  cnam?: boolean;
}

export interface AdvancedInsightParams extends StandardInsightParams {
  ip?: string;
  realTimeData?: boolean;
}

export interface AsyncAdvancedInsightParams extends AdvancedInsightParams {
  callback: string;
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
  { method: "GET", path: "/advanced/async/{format}", operationId: "getNumberInsightAsync" },
  { method: "GET", path: "/advanced/{format}", operationId: "getNumberInsightAdvanced" },
  { method: "GET", path: "/basic/{format}", operationId: "getNumberInsightBasic" },
  { method: "GET", path: "/standard/{format}", operationId: "getNumberInsightStandard" },
];

const DEFAULT_BASE_URL = "https://api.nexmo.com/ni";

function fillPath(template: string, format: ResponseFormat): string {
  return template.split("{format}").join(format);
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${basePath}${rel}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.toString();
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

function requireValue(value: string | undefined, name: string): string {
  if (value === undefined || value === "") {
    throw new Error(`${name} is required`);
  }
  return value;
}

function isRetryable(status: number): boolean {
  return status === 429 || status === 502 || status === 503 || status === 504;
}

export class NumberInsightClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly credentials: Partial<Credentials>;
  private readonly headers: Record<string, string>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.credentials = options.credentials ?? {};
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
  }

  private authQuery(params: { apiKey?: string; apiSecret?: string }): Record<string, string> {
    const apiKey = requireValue(params.apiKey ?? this.credentials.apiKey, "apiKey");
    const apiSecret = requireValue(params.apiSecret ?? this.credentials.apiSecret, "apiSecret");
    return { api_key: apiKey, api_secret: apiSecret };
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, string | undefined>
  ): Promise<InsightPayload<T>> {
    const url = buildUrl(this.baseUrl, path, query);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, { method, headers, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            const isXml = response.ok && text.trimStart().startsWith("<");
            if (response.ok && !isXml) {
              throw new ApiError(
                `Malformed JSON response (${response.status})`,
                response.status,
                text
              );
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as InsightPayload<T>;
        }
        if (isRetryable(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !isRetryable(error.status)) {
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

  /** Basic Number Insight (GET /basic/{format}). */
  async basic(params: InsightParams): Promise<InsightPayload<BasicInsightResponse>> {
    return this.request<BasicInsightResponse>(
      "GET",
      fillPath("/basic/{format}", params.format ?? "json"),
      {
        ...this.authQuery(params),
        number: requireValue(params.number, "number"),
        country: params.country,
      }
    );
  }

  /** Standard Number Insight (GET /standard/{format}). */
  async standard(params: StandardInsightParams): Promise<InsightPayload<StandardInsightResponse>> {
    return this.request<StandardInsightResponse>(
      "GET",
      fillPath("/standard/{format}", params.format ?? "json"),
      {
        ...this.authQuery(params),
        number: requireValue(params.number, "number"),
        country: params.country,
        cnam: params.cnam === undefined ? undefined : String(params.cnam),
      }
    );
  }

  /** Advanced Number Insight, synchronous (GET /advanced/{format}). */
  async advanced(params: AdvancedInsightParams): Promise<InsightPayload<AdvancedInsightResponse>> {
    return this.request<AdvancedInsightResponse>(
      "GET",
      fillPath("/advanced/{format}", params.format ?? "json"),
      {
        ...this.authQuery(params),
        number: requireValue(params.number, "number"),
        country: params.country,
        cnam: params.cnam === undefined ? undefined : String(params.cnam),
        ip: params.ip,
        real_time_data: params.realTimeData === undefined ? undefined : String(params.realTimeData),
      }
    );
  }

  /** Advanced Number Insight, asynchronous with callback (GET /advanced/async/{format}). */
  async advancedAsync(
    params: AsyncAdvancedInsightParams
  ): Promise<InsightPayload<AsyncInsightResponse>> {
    return this.request<AsyncInsightResponse>(
      "GET",
      fillPath("/advanced/async/{format}", params.format ?? "json"),
      {
        ...this.authQuery(params),
        callback: requireValue(params.callback, "callback"),
        number: requireValue(params.number, "number"),
        country: params.country,
        cnam: params.cnam === undefined ? undefined : String(params.cnam),
        ip: params.ip,
      }
    );
  }
}

export function createClient(options: ClientOptions = {}): NumberInsightClient {
  return new NumberInsightClient(options);
}
