/**
 * Zero-dependency TypeScript SDK for the Adyen Capital (GrantService v3) API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SDKEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Amount in minor units with an ISO 4217 currency code. */
export interface Amount {
  currency: string;
  value: number;
}

/** Outstanding principal, fee and total for a grant in one currency. */
export interface CapitalBalance {
  currency: string;
  fee: number;
  principal: number;
  total: number;
}

/** The party receiving the grant funds. */
export interface Counterparty {
  accountHolderId?: string;
  balanceAccountId?: string;
  transferInstrumentId?: string;
}

/** Fee charged for the grant. */
export interface Fee {
  amount: Amount;
}

/** The 30-day repayment threshold configuration. */
export interface ThresholdRepayment {
  amount: Amount;
}

/** Repayment term configuration. */
export interface RepaymentTerm {
  estimatedDays: number;
  maximumDays?: number;
}

/** Repayment configuration of a grant. */
export interface Repayment {
  basisPoints: number;
  term?: RepaymentTerm;
  threshold?: ThresholdRepayment;
}

/** A grant reference with status and outstanding balances. */
export interface CapitalGrant {
  amount?: Amount;
  balances: CapitalBalance;
  counterparty?: Counterparty;
  fee?: Fee;
  grantAccountId: string;
  grantOfferId: string;
  id: string;
  repayment?: Repayment;
  status: "Pending" | "Active" | "Repaid";
}

/** Payload used to request a grant payout. */
export interface CapitalGrantInfo {
  counterparty?: Counterparty;
  grantAccountId: string;
  grantOfferId: string;
}

/** A list wrapper around grant references. */
export interface CapitalGrants {
  grants: CapitalGrant[];
}

/** A single validation error reported by the REST layer. */
export interface InvalidField {
  message: string;
  name: string;
  value: string;
}

export interface JSONPath {
  content?: string[];
}

export interface JSONObject {
  paths?: JSONPath[];
  rootPath?: JSONPath;
}

/** Problem details returned on any non-2xx response. */
export interface RestServiceError {
  detail: string;
  errorCode: string;
  instance?: string;
  invalidFields?: InvalidField[];
  requestId?: string;
  response?: JSONObject;
  status: number;
  title: string;
  type: string;
}

export const DEFAULT_BASE_URL = "https://balanceplatform-api-test.adyen.com/btl/v3";

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = [
  { method: "GET", path: "/grants", operationId: "get-grants" },
  { method: "POST", path: "/grants", operationId: "post-grants" },
  { method: "GET", path: "/grants/{id}", operationId: "get-grants-id" },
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

export class GrantServiceError extends Error {
  readonly status: number;
  readonly body: unknown;
  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "GrantServiceError";
    this.status = status;
    this.body = body;
  }
}

const RETRYABLE = new Set([429, 502, 503, 504]);

function headerValue(value: string, name: string): string {
  if (/[\r\n]/.test(value)) {
    throw new GrantServiceError(`Invalid CRLF sequence in header ${name}`, 0, undefined);
  }
  return value;
}

function joinUrl(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new GrantServiceError(`Unsupported protocol: ${base.protocol}`, 0, undefined);
  }
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) {
    throw new GrantServiceError("URL origin mismatch", 0, undefined);
  }
  return url.toString();
}

function encodePathSegment(value: string): string {
  return encodeURIComponent(value);
}

export class GrantServiceClient {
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
        const response = await fetchFn(url, { method, headers, body: payload, signal: controller.signal });
        const text = await response.text();
        let parsed: unknown;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new GrantServiceError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE.has(response.status) && attempt < maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : baseDelayMs * (attempt + 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
        throw new GrantServiceError(`HTTP ${response.status}`, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof GrantServiceError && error.status !== 0 && error.status < 500 && error.status !== 429) {
          throw error;
        }
        if (attempt < maxRetries) {
          await new Promise((resolve) => setTimeout(resolve, baseDelayMs * (attempt + 1)));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError;
  }

  /** Returns a list of grants with status and outstanding balances. */
  getGrants(query: { counterpartyAccountHolderId?: string } = {}): Promise<CapitalGrants> {
    const params = new URLSearchParams();
    if (query.counterpartyAccountHolderId !== undefined) {
      params.set("counterpartyAccountHolderId", query.counterpartyAccountHolderId);
    }
    const search = params.toString();
    return this.request<CapitalGrants>("GET", search.length > 0 ? `/grants?${search}` : "/grants");
  }

  /** Requests the payout of the selected grant offer. */
  postGrants(body: CapitalGrantInfo): Promise<CapitalGrant> {
    return this.request<CapitalGrant>("POST", "/grants", body);
  }

  /** Returns the details of a grant reference specified in the path. */
  getGrantById(id: string): Promise<CapitalGrant> {
    return this.request<CapitalGrant>("GET", `/grants/${encodePathSegment(id)}`);
  }
}

export function createClient(config: SDKConfig = {}): GrantServiceClient {
  return new GrantServiceClient(config);
}
