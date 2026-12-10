/**
 * Zero-dependency TypeScript SDK for the Adyen POS Terminal Management API (v1).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Address of a store. */
export interface Address {
  city?: string;
  countryCode?: string;
  postalCode?: string;
  stateOrProvince?: string;
  streetAddress?: string;
  streetAddress2?: string;
}

/** Store information. */
export interface Store {
  address?: Address;
  description?: string;
  inStoreTerminals?: string[];
  merchantAccountCode?: string;
  status?: string;
  store: string;
}

/** Merchant account with its stores and terminals. */
export interface MerchantAccount {
  inStoreTerminals?: string[];
  inventoryTerminals?: string[];
  merchantAccount: string;
  stores?: Store[];
}

/** Request to assign or reassign terminals. */
export interface AssignTerminalsRequest {
  companyAccount: string;
  merchantAccount?: string;
  merchantInventory?: boolean;
  store?: string;
  terminals: string[];
}

/** Result of assigning terminals, keyed by terminal ID. */
export interface AssignTerminalsResponse {
  results: Record<string, string>;
}

/** Request to find where a terminal is assigned. */
export interface FindTerminalRequest {
  terminal: string;
}

/** Response describing where a terminal is assigned. */
export interface FindTerminalResponse {
  companyAccount: string;
  merchantAccount?: string;
  merchantInventory?: boolean;
  store?: string;
  terminal: string;
}

/** Request for the stores under an account. */
export interface GetStoresUnderAccountRequest {
  companyAccount: string;
  merchantAccount?: string;
}

/** Response with the stores under an account. */
export interface GetStoresUnderAccountResponse {
  stores?: Store[];
}

/** Request for terminal details. */
export interface GetTerminalDetailsRequest {
  terminal: string;
}

export type TerminalStatus =
  | "OnlineLast1Day"
  | "OnlineLast2Days"
  | "OnlineLast3Days"
  | "OnlineLast4Days"
  | "OnlineLast5Days"
  | "OnlineLast6Days"
  | "OnlineLast7Days"
  | "OnlineToday"
  | "ReAssignToInventoryPending"
  | "ReAssignToMerchantInventoryPending"
  | "ReAssignToStorePending"
  | "SwitchedOff";

/** Detailed information about a terminal. */
export interface GetTerminalDetailsResponse {
  bluetoothIp?: string;
  bluetoothMac?: string;
  companyAccount: string;
  country?: string;
  deviceModel?: string;
  dhcpEnabled?: boolean;
  displayLabel?: string;
  ethernetIp?: string;
  ethernetMac?: string;
  firmwareVersion?: string;
  iccid?: string;
  lastActivityDateTime?: string;
  lastTransactionDateTime?: string;
  linkNegotiation?: string;
  merchantAccount?: string;
  merchantInventory?: boolean;
  permanentTerminalId?: string;
  serialNumber?: string;
  simStatus?: string;
  store?: string;
  storeDetails?: Store;
  terminal: string;
  terminalStatus?: TerminalStatus;
  wifiIp?: string;
  wifiMac?: string;
}

/** Request for the terminals under an account. */
export interface GetTerminalsUnderAccountRequest {
  companyAccount: string;
  merchantAccount?: string;
  store?: string;
}

/** Response with the terminals under an account. */
export interface GetTerminalsUnderAccountResponse {
  companyAccount: string;
  inventoryTerminals?: string[];
  merchantAccounts?: MerchantAccount[];
}

/** Error payload returned by the service. */
export interface ServiceError {
  errorCode?: string;
  errorType?: string;
  message?: string;
  pspReference?: string;
  status?: number;
}

export const DEFAULT_BASE_URL = "https://postfmapi-test.adyen.com/postfmapi/terminal/v1";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "POST", path: "/assignTerminals", operationId: "post-assignTerminals" },
  { method: "POST", path: "/findTerminal", operationId: "post-findTerminal" },
  { method: "POST", path: "/getStoresUnderAccount", operationId: "post-getStoresUnderAccount" },
  { method: "POST", path: "/getTerminalDetails", operationId: "post-getTerminalDetails" },
  { method: "POST", path: "/getTerminalsUnderAccount", operationId: "post-getTerminalsUnderAccount" },
] as const;

export interface SDKConfig {
  /** Base URL of the service, defaults to the Adyen test endpoint. */
  baseUrl?: string;
  /** Static API key sent as `X-API-Key`. */
  apiKey?: string;
  /** Basic authentication credentials (`user:password`). */
  basicAuth?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number;
  /** Retries for retryable status codes (429/502/503/504). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds. */
  baseDelayMs?: number;
  /** Injectable fetch implementation (defaults to globalThis.fetch). */
  fetch?: typeof globalThis.fetch;
}

export class TerminalManagementError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "TerminalManagementError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new TerminalManagementError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new TerminalManagementError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new TerminalManagementError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class TerminalManagementClient {
  private readonly cfg: SDKConfig;

  constructor(config: SDKConfig = {}) {
    this.cfg = config;
  }

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const fetchFn = this.cfg.fetch ?? globalThis.fetch;
    const maxRetries = this.cfg.maxRetries ?? 2;
    const baseDelayMs = this.cfg.baseDelayMs ?? 50;
    const timeoutMs = this.cfg.timeoutMs ?? 15_000;
    const url = joinUrl(this.cfg.baseUrl ?? DEFAULT_BASE_URL, path);

    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.cfg.headers ?? {})) {
        headers.set(key, headerValue(value, key));
      }
      if (this.cfg.apiKey) {
        headers.set("X-API-Key", headerValue(this.cfg.apiKey, "X-API-Key"));
      } else if (this.cfg.basicAuth) {
        headers.set("Authorization", headerValue(`Basic ${btoa(this.cfg.basicAuth)}`, "Authorization"));
      }
      let payload: string | undefined;
      if (body !== undefined) {
        headers.set("Content-Type", "application/json");
        payload = JSON.stringify(body);
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchFn(url, {
          method,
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
            if (response.ok) {
              throw new TerminalManagementError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          await delay(retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1));
          continue;
        }
        throw new TerminalManagementError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (
          error instanceof TerminalManagementError &&
          error.status !== 0 &&
          error.status < 500 &&
          error.status !== 429
        ) {
          throw error;
        }
        if (attempt < maxRetries) {
          await delay(baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Assigns terminals to a merchant account, store, or company inventory. */
  assignTerminals(body: AssignTerminalsRequest): Promise<AssignTerminalsResponse> {
    return this.request<AssignTerminalsResponse>("POST", "/assignTerminals", body);
  }

  /** Returns the company account, merchant account, or store a terminal is assigned to. */
  findTerminal(body: FindTerminalRequest): Promise<FindTerminalResponse> {
    return this.request<FindTerminalResponse>("POST", "/findTerminal", body);
  }

  /** Returns the stores under a company account or merchant account. */
  getStoresUnderAccount(body: GetStoresUnderAccountRequest): Promise<GetStoresUnderAccountResponse> {
    return this.request<GetStoresUnderAccountResponse>("POST", "/getStoresUnderAccount", body);
  }

  /** Returns the details of a payment terminal. */
  getTerminalDetails(body: GetTerminalDetailsRequest): Promise<GetTerminalDetailsResponse> {
    return this.request<GetTerminalDetailsResponse>("POST", "/getTerminalDetails", body);
  }

  /** Returns the payment terminals under a company account, merchant account, or store. */
  getTerminalsUnderAccount(
    body: GetTerminalsUnderAccountRequest
  ): Promise<GetTerminalsUnderAccountResponse> {
    return this.request<GetTerminalsUnderAccountResponse>("POST", "/getTerminalsUnderAccount", body);
  }
}

export function createClient(config: SDKConfig = {}): TerminalManagementClient {
  return new TerminalManagementClient(config);
}
