/**
 * Zero-dependency TypeScript SDK for the TokenJay API services
 * (`apisguru-apis-tokenjay.app-1.0.0-openapi`).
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
  { method: "GET", path: "/ageusd/info", operationId: "getAgeUsdInfo" },
  { method: "GET", path: "/cancelbabel/{boxId}", operationId: "ergoPayCreateBabelBox_1" },
  { method: "GET", path: "/createbabel/{address}", operationId: "ergoPayCreateBabelBox" },
  { method: "GET", path: "/mosaik/babelfee/", operationId: "getBabelFeeOverview" },
  { method: "GET", path: "/mosaik/babelfee/newoffer", operationId: "getBabelFeeNewOffer" },
  { method: "POST", path: "/mosaik/babelfee/newoffer/doit", operationId: "doCreateBabelBox" },
  {
    method: "POST",
    path: "/mosaik/babelfee/newoffer/new-input",
    operationId: "replaceTokenAmountInputFields",
  },
  { method: "GET", path: "/mosaik/babelfee/notificationcheck", operationId: "checkForNotifications" },
  { method: "GET", path: "/mosaik/boxconsolidation/", operationId: "mainApp_1" },
  {
    method: "GET",
    path: "/mosaik/boxconsolidation/consolidate/{p2pkaddress}",
    operationId: "epConsolidate",
  },
  { method: "GET", path: "/mosaik/tokenburn", operationId: "mainApp" },
  { method: "GET", path: "/mosaik/tokenburn/get/{uuid}", operationId: "getBurningTransaction" },
  { method: "POST", path: "/mosaik/tokenburn/prepare", operationId: "prepareTransaction" },
  { method: "POST", path: "/payment/addrequest", operationId: "addPaymentRequest" },
  { method: "GET", path: "/payment/state/{requestId}", operationId: "getPaymentState" },
  { method: "GET", path: "/peers/list", operationId: "getPeersList" },
  { method: "GET", path: "/sigrsv/exchange/", operationId: "doSigmaRsvExchange" },
  { method: "GET", path: "/sigrsv/exchange/{amount}/info", operationId: "calcSigmaRsvExchange" },
  { method: "GET", path: "/sigrsv/price", operationId: "getSigmaRsvPrice" },
  { method: "GET", path: "/sigusd/exchange/", operationId: "doSigmaUsdExchange" },
  { method: "GET", path: "/sigusd/exchange/{amount}/info", operationId: "calcSigmaUsdExchange" },
  { method: "GET", path: "/sigusd/price", operationId: "getSigmaUsdPrice" },
  { method: "GET", path: "/tokens/check/{tokenId}/{tokenName}", operationId: "checkToken" },
  { method: "GET", path: "/tokens/listBlocked", operationId: "listBlocked" },
  { method: "GET", path: "/tokens/listGenuine", operationId: "listGenuine" },
  { method: "GET", path: "/tokens/prices/all", operationId: "getTokenPrices" },
  { method: "GET", path: "/tokens/prices/{tokenId}", operationId: "getTokenPrice" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Value accepted as a path parameter. */
export type PathValue = string | number;

/** Generic free-form object payload accepted by Mosaik endpoints. */
export type JsonObject = Record<string, unknown>;

/** State of AgeUSD (SigmaUSD/SigmaRSV) at this moment. */
export interface AgeUsdInfo {
  readonly reserveRatio: number;
  readonly sigRsvPrice: number;
  readonly sigUsdPrice: number;
}

/** Calculation result for an AgeUSD exchange. */
export interface AgeUsdExchangeInfo {
  readonly bankFeeAmount: number;
  readonly bankFeeDescription: string;
  readonly ergAmount: number;
  readonly ergAmountDescription: string;
  readonly exchangeRate: number;
  readonly jayFeeAmount: number;
  readonly jayFeeDescription: string;
  readonly totalAmount: number;
}

/** Price and available volume of a token. */
export interface TokenPrice {
  readonly available: number;
  readonly displayName: string;
  readonly lastUpdated: number;
  readonly price: number;
  readonly tokenId: string;
  readonly volumeLastDay: number;
}

/** A token known to the EIP-21 verification registry. */
export interface GenuineToken {
  readonly issuer?: string;
  readonly tokenId: string;
  readonly tokenName: string;
  readonly uniqueName: boolean;
}

/** Result of a token verification check. */
export interface CheckResponse {
  readonly genuine: number;
  readonly token?: GenuineToken;
}

/** ErgoPay payment request payload produced by wallet-facing endpoints. */
export interface ErgoPayResponse {
  readonly address?: string;
  readonly addresses?: readonly string[];
  readonly message?: string;
  readonly messageSeverity?: "NONE" | "INFORMATION" | "WARNING" | "ERROR";
  readonly reducedTx?: string;
  readonly reducedTxList?: readonly string[];
  readonly replyTo?: string;
}

/** A Mosaik action descriptor. */
export interface Action {
  readonly id?: string;
}

/** Mosaik manifest metadata. */
export interface MosaikManifest {
  readonly appDescription?: string;
  readonly appName?: string;
  readonly appVersion?: number;
  readonly cacheLifetime?: number;
  readonly errorReportUrl?: string;
  readonly iconUrl?: string;
  readonly notificationCheckUrl?: string;
  readonly onAppLoadedAction?: string;
  readonly onResizeAction?: string;
  readonly targetCanvasDimension?: "COMPACT_WIDTH" | "MEDIUM_WIDTH" | "FULL_WIDTH";
  readonly targetMosaikVersion?: number;
}

/** A Mosaik view element. */
export interface ViewElement {
  readonly id?: string;
  readonly onClickAction?: string;
  readonly onLongPressAction?: string;
  readonly visible?: boolean;
}

/** Mosaik app descriptor returned by the UI endpoints. */
export interface MosaikApp {
  readonly actions?: readonly Action[];
  readonly manifest?: MosaikManifest;
  readonly view?: ViewElement;
}

/** Response of a Mosaik action endpoint. */
export interface FetchActionResponse {
  readonly action?: Action;
  readonly appVersion?: number;
}

/** Notification polling result. */
export interface NotificationCheckResponse {
  readonly message?: string;
  readonly messageTs?: number;
  readonly nextCheck?: number;
}

/** Known Ergo node peer. */
export interface NodePeer {
  readonly blockHeight: number;
  readonly blockchainApi: boolean;
  readonly headerHeight: number;
  readonly lastSeen: number;
  readonly name: string;
  readonly openRestApi: boolean;
  readonly responseTime: number;
  readonly url: string;
}

/** Payload accepted by `POST /payment/addrequest`. */
export interface CreatePaymentRequest {
  readonly message?: string;
  readonly nanoErg: number;
  readonly receiverAddress: string;
  readonly senderAddress?: string;
  readonly tokenId?: string;
  readonly tokenRawAmount?: number;
}

/** Response of `POST /payment/addrequest`. */
export interface AddRequestResponse {
  readonly ergoPayUrl: string;
  readonly requestId: string;
}

/** State of a previously created payment request. */
export interface PaymentRequestStateResponse {
  readonly paymentRequestState: "CREATED" | "WAITING" | "EXECUTED" | "INVALID";
  readonly requestId: string;
  readonly txId?: string;
}

/** Query parameters of `GET /peers/list`. */
export type PeersListQuery = {
  readonly unreachable?: boolean;
  readonly closedApi?: boolean;
  readonly limit?: number;
};

/** Query parameters of `GET /sigusd/exchange/` and `GET /sigrsv/exchange/`. */
export type ExchangeQuery = {
  readonly amount: number;
  readonly address: string;
  readonly checkRate?: number;
  readonly executionFee?: number;
};

/** Constructor options for {@link TokenJayClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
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

const DEFAULT_BASE_URL = "https://api.tokenjay.app/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sanitizePathParam(value: PathValue): string {
  const raw = String(value);
  if (raw.length === 0) {
    throw new Error("Empty path parameter");
  }
  if (raw.includes("..") || raw.includes("/") || raw.includes("\\") || /%2e|%2f/i.test(raw)) {
    throw new Error(`Unsafe path parameter: ${raw}`);
  }
  return encodeURIComponent(raw);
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
 * Typed client for the TokenJay API services.
 *
 * @example
 * const client = new TokenJayClient();
 * const peers = await client.getPeersList({ limit: 10 });
 */
export class TokenJayClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(
    path: string,
    pathParams: Record<string, PathValue> = {},
    query?: Record<string, QueryValue>
  ): URL {
    const base = new URL(this.baseUrl);
    if (base.protocol !== "https:" && base.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${base.protocol}`);
    }
    const resolved = path.replace(/\{([^}]+)\}/g, (_match, key: string) => {
      const value = pathParams[key];
      if (value === undefined) {
        throw new Error(`Missing required path parameter: ${key}`);
      }
      return sanitizePathParam(value);
    });
    const basePath = base.pathname.replace(/\/+$/, "");
    const relative = resolved.startsWith("/") ? resolved : `/${resolved}`;
    const url = new URL(`${base.origin}${basePath}${relative}`);
    if (url.origin !== base.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /ageusd/info` - state of AgeUSD at this moment. */
  async getAgeUsdInfo(options: RequestOptions = {}): Promise<AgeUsdInfo> {
    return this.request<AgeUsdInfo>("GET", "/ageusd/info", {}, undefined, undefined, options);
  }

  /** `GET /cancelbabel/{boxId}` - cancel a Babel box. */
  async ergoPayCreateBabelBoxCancel(
    boxId: string,
    options: RequestOptions = {}
  ): Promise<ErgoPayResponse> {
    return this.request<ErgoPayResponse>(
      "GET",
      "/cancelbabel/{boxId}",
      { boxId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /createbabel/{address}` - create a Babel fee box offer. */
  async ergoPayCreateBabelBox(
    address: string,
    query: { readonly tokenId: string; readonly ergAmount: number; readonly tokenAmount: number },
    options: RequestOptions = {}
  ): Promise<ErgoPayResponse> {
    return this.request<ErgoPayResponse>(
      "GET",
      "/createbabel/{address}",
      { address },
      query,
      undefined,
      options
    );
  }

  /** `GET /mosaik/babelfee/` - Babel fee overview app. */
  async getBabelFeeOverview(options: RequestOptions = {}): Promise<MosaikApp> {
    return this.request<MosaikApp>("GET", "/mosaik/babelfee/", {}, undefined, undefined, options);
  }

  /** `GET /mosaik/babelfee/newoffer` - new Babel fee offer app. */
  async getBabelFeeNewOffer(options: RequestOptions = {}): Promise<MosaikApp> {
    return this.request<MosaikApp>(
      "GET",
      "/mosaik/babelfee/newoffer",
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `POST /mosaik/babelfee/newoffer/doit` - create the Babel box. */
  async doCreateBabelBox(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<FetchActionResponse> {
    return this.request<FetchActionResponse>(
      "POST",
      "/mosaik/babelfee/newoffer/doit",
      {},
      undefined,
      body,
      options
    );
  }

  /** `POST /mosaik/babelfee/newoffer/new-input` - replace token amount inputs. */
  async replaceTokenAmountInputFields(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<FetchActionResponse> {
    return this.request<FetchActionResponse>(
      "POST",
      "/mosaik/babelfee/newoffer/new-input",
      {},
      undefined,
      body,
      options
    );
  }

  /** `GET /mosaik/babelfee/notificationcheck` - poll for notifications. */
  async checkForNotifications(options: RequestOptions = {}): Promise<NotificationCheckResponse> {
    return this.request<NotificationCheckResponse>(
      "GET",
      "/mosaik/babelfee/notificationcheck",
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET /mosaik/boxconsolidation/` - box consolidation app. */
  async mainBoxConsolidationApp(options: RequestOptions = {}): Promise<MosaikApp> {
    return this.request<MosaikApp>(
      "GET",
      "/mosaik/boxconsolidation/",
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET /mosaik/boxconsolidation/consolidate/{p2pkaddress}` - consolidate boxes. */
  async epConsolidate(p2pkaddress: string, options: RequestOptions = {}): Promise<ErgoPayResponse> {
    return this.request<ErgoPayResponse>(
      "GET",
      "/mosaik/boxconsolidation/consolidate/{p2pkaddress}",
      { p2pkaddress },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /mosaik/tokenburn` - token burn app. */
  async mainTokenBurnApp(options: RequestOptions = {}): Promise<MosaikApp> {
    return this.request<MosaikApp>("GET", "/mosaik/tokenburn", {}, undefined, undefined, options);
  }

  /** `GET /mosaik/tokenburn/get/{uuid}` - burning transaction for a burn session. */
  async getBurningTransaction(uuid: string, options: RequestOptions = {}): Promise<ErgoPayResponse> {
    return this.request<ErgoPayResponse>(
      "GET",
      "/mosaik/tokenburn/get/{uuid}",
      { uuid },
      undefined,
      undefined,
      options
    );
  }

  /** `POST /mosaik/tokenburn/prepare` - prepare a burn transaction. */
  async prepareTransaction(
    body: JsonObject,
    options: RequestOptions = {}
  ): Promise<FetchActionResponse> {
    return this.request<FetchActionResponse>(
      "POST",
      "/mosaik/tokenburn/prepare",
      {},
      undefined,
      body,
      options
    );
  }

  /** `POST /payment/addrequest` - create a payment request. */
  async addPaymentRequest(
    body: CreatePaymentRequest,
    options: RequestOptions = {}
  ): Promise<AddRequestResponse> {
    return this.request<AddRequestResponse>(
      "POST",
      "/payment/addrequest",
      {},
      undefined,
      body,
      options
    );
  }

  /** `GET /payment/state/{requestId}` - state of a payment request. */
  async getPaymentState(
    requestId: string,
    options: RequestOptions = {}
  ): Promise<PaymentRequestStateResponse> {
    return this.request<PaymentRequestStateResponse>(
      "GET",
      "/payment/state/{requestId}",
      { requestId },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /peers/list` - known peers sorted by block height. */
  async getPeersList(
    query: PeersListQuery = {},
    options: RequestOptions = {}
  ): Promise<readonly NodePeer[]> {
    return this.request<readonly NodePeer[]>("GET", "/peers/list", {}, query, undefined, options);
  }

  /** `GET /sigrsv/exchange/` - ErgoPay request for SigRSV exchange. */
  async doSigmaRsvExchange(
    query: ExchangeQuery,
    options: RequestOptions = {}
  ): Promise<ErgoPayResponse> {
    return this.request<ErgoPayResponse>("GET", "/sigrsv/exchange/", {}, query, undefined, options);
  }

  /** `GET /sigrsv/exchange/{amount}/info` - SigRSV exchange calculation. */
  async calcSigmaRsvExchange(amount: number, options: RequestOptions = {}): Promise<AgeUsdExchangeInfo> {
    return this.request<AgeUsdExchangeInfo>(
      "GET",
      "/sigrsv/exchange/{amount}/info",
      { amount },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /sigrsv/price` - price and available volume for SigmaRSV. */
  async getSigmaRsvPrice(options: RequestOptions = {}): Promise<TokenPrice> {
    return this.request<TokenPrice>("GET", "/sigrsv/price", {}, undefined, undefined, options);
  }

  /** `GET /sigusd/exchange/` - ErgoPay request for SigUSD exchange. */
  async doSigmaUsdExchange(
    query: ExchangeQuery,
    options: RequestOptions = {}
  ): Promise<ErgoPayResponse> {
    return this.request<ErgoPayResponse>("GET", "/sigusd/exchange/", {}, query, undefined, options);
  }

  /** `GET /sigusd/exchange/{amount}/info` - SigUSD exchange calculation. */
  async calcSigmaUsdExchange(amount: number, options: RequestOptions = {}): Promise<AgeUsdExchangeInfo> {
    return this.request<AgeUsdExchangeInfo>(
      "GET",
      "/sigusd/exchange/{amount}/info",
      { amount },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /sigusd/price` - price and available volume for SigmaUSD. */
  async getSigmaUsdPrice(options: RequestOptions = {}): Promise<TokenPrice> {
    return this.request<TokenPrice>("GET", "/sigusd/price", {}, undefined, undefined, options);
  }

  /** `GET /tokens/check/{tokenId}/{tokenName}` - check a token verification. */
  async checkToken(
    tokenId: string,
    tokenName: string,
    options: RequestOptions = {}
  ): Promise<CheckResponse> {
    return this.request<CheckResponse>(
      "GET",
      "/tokens/check/{tokenId}/{tokenName}",
      { tokenId, tokenName },
      undefined,
      undefined,
      options
    );
  }

  /** `GET /tokens/listBlocked` - all blocked tokens. */
  async listBlocked(options: RequestOptions = {}): Promise<readonly string[]> {
    return this.request<readonly string[]>(
      "GET",
      "/tokens/listBlocked",
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET /tokens/listGenuine` - all genuine tokens known. */
  async listGenuine(options: RequestOptions = {}): Promise<readonly GenuineToken[]> {
    return this.request<readonly GenuineToken[]>(
      "GET",
      "/tokens/listGenuine",
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET /tokens/prices/all` - all token prices and available volume. */
  async getTokenPrices(options: RequestOptions = {}): Promise<readonly TokenPrice[]> {
    return this.request<readonly TokenPrice[]>(
      "GET",
      "/tokens/prices/all",
      {},
      undefined,
      undefined,
      options
    );
  }

  /** `GET /tokens/prices/{tokenId}` - price and volume for a certain token. */
  async getTokenPrice(tokenId: string, options: RequestOptions = {}): Promise<TokenPrice> {
    return this.request<TokenPrice>(
      "GET",
      "/tokens/prices/{tokenId}",
      { tokenId },
      undefined,
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    pathParams: Record<string, PathValue>,
    query: Record<string, QueryValue> | undefined,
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
        headers.set("Accept", "*/*");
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

/** Convenience factory mirroring `new TokenJayClient(options)`. */
export function createClient(options: ClientOptions = {}): TokenJayClient {
  return new TokenJayClient(options);
}
