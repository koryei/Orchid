/**
 * Zero-dependency TypeScript SDK for the Breadcrumbs One API.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type Chain = "ETH" | "BTC" | "MATIC" | "RON" | "SOL" | "TRX";
export type PathfinderChain = "ETH" | "BTC" | "SOL";
export type DirectionType = "Incoming" | "Outgoing";
export type SearchType = "ShortestPath" | "MultiplePath" | "ClosestEntity" | "ClosestIllicit";
export type EntityTag = "Exchange" | "DEX" | "Mining" | "ICO" | "Mixer";

export interface AddressResponse {
  address?: string | null;
}

export interface NodeRequest {
  address: string;
  chain: Chain;
  token_address?: string | null;
}

export interface NodeResponse {
  entity_tags?: string[] | null;
  incoming?: AddressResponse[] | null;
  outgoing?: AddressResponse[] | null;
}

export interface PathfinderRequest {
  chain: PathfinderChain;
  direction_type: DirectionType;
  search_type: SearchType;
  source_address: string;
  destination_addresses?: string[] | null;
  entity_tags?: EntityTag[] | null;
}

export interface PathfinderResponse {
  path_found?: boolean;
  result_hops?: number;
  result_paths?: string[][] | null;
}

export interface ExposureResponse {
  entity_attributes?: string[] | null;
  hop?: number;
}

export interface RiskExposureResponse {
  closest_incoming_exposure?: ExposureResponse;
  closest_outgoing_exposure?: ExposureResponse;
  entity_tags?: string[] | null;
  risk_score?: string | null;
}

export interface AddressRiskResponse {
  address?: string | null;
  entity_tags?: string[] | null;
  risk_score?: string | null;
}

export interface TransactionRiskResponse {
  addresses?: AddressRiskResponse[] | null;
}

export interface SanctionedRequest {
  address: string;
  chain: Chain;
}

export interface SanctionedResponse {
  address?: string | null;
  chain?: Chain | null;
  isSanctioned?: boolean;
}

export interface UnauthorizedResponse {
  error?: string | null;
  status?: number;
}

export interface RiskAddressParams {
  chain: Chain;
  address: string;
  include_exposure?: boolean;
}

export interface RiskTransactionParams {
  chain: Chain;
  hash: string;
}

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
}

export interface ClientOptions extends RetryOptions {
  baseUrl?: string;
  apiKey?: string;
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
  { method: "POST", path: "/node", operationId: "postNode" },
  { method: "POST", path: "/pathfinder", operationId: "postPathfinder" },
  { method: "GET", path: "/risk/address", operationId: "getRiskAddress" },
  { method: "GET", path: "/risk/transaction", operationId: "getRiskTransaction" },
  { method: "POST", path: "/sanctioned_address", operationId: "postSanctionedAddress" },
];

const DEFAULT_BASE_URL = "https://api.breadcrumbs.one";

function assertSafeBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(baseUrl: string, path: string, query: Record<string, string | undefined>): string {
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

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

interface RequestOptions {
  method: string;
  path: string;
  query?: Record<string, string | undefined>;
  body?: unknown;
}

export class BreadcrumbsClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 15_000;
  }

  private async request<T>(options: RequestOptions): Promise<T> {
    const url = buildUrl(this.baseUrl, options.path, options.query ?? {});
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers();
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      if (this.apiKey !== undefined && this.apiKey !== "") {
        headers.set("X-API-KEY", sanitizeHeaderValue(this.apiKey));
      }
      if (payload !== undefined) {
        headers.set("Content-Type", "application/json");
        headers.set("Accept", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const init: RequestInit = { method: options.method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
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

  /** Shows the incoming and outgoing transactions from a blockchain address (POST /node). */
  async node(body: NodeRequest): Promise<NodeResponse> {
    return this.request<NodeResponse>({ method: "POST", path: "/node", body });
  }

  /** Automatically finds a path between crypto addresses (POST /pathfinder). */
  async pathfinder(body: PathfinderRequest): Promise<PathfinderResponse> {
    return this.request<PathfinderResponse>({ method: "POST", path: "/pathfinder", body });
  }

  /** Checks the risk score for a single address (GET /risk/address). */
  async riskAddress(params: RiskAddressParams): Promise<RiskExposureResponse> {
    return this.request<RiskExposureResponse>({
      method: "GET",
      path: "/risk/address",
      query: {
        chain: params.chain,
        address: params.address,
        include_exposure: params.include_exposure === undefined ? undefined : String(params.include_exposure),
      },
    });
  }

  /** Checks the risk score for every address in a transaction (GET /risk/transaction). */
  async riskTransaction(params: RiskTransactionParams): Promise<TransactionRiskResponse> {
    return this.request<TransactionRiskResponse>({
      method: "GET",
      path: "/risk/transaction",
      query: { chain: params.chain, hash: params.hash },
    });
  }

  /** Verifies if the provided addresses are sanctioned (POST /sanctioned_address). */
  async sanctionedAddress(body: SanctionedRequest[]): Promise<SanctionedResponse> {
    return this.request<SanctionedResponse>({ method: "POST", path: "/sanctioned_address", body });
  }
}

export function createClient(options: ClientOptions = {}): BreadcrumbsClient {
  return new BreadcrumbsClient(options);
}
