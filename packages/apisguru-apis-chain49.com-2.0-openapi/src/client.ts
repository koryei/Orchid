/**
 * Zero-dependency TypeScript SDK for the Chain49 API
 * (`apisguru-apis-chain49.com-2.0-openapi`).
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
  { method: "GET", path: "/", operationId: "getAvailableBlockchains" },
  { method: "GET", path: "/{blockchain}", operationId: "getBlockchain" },
  { method: "GET", path: "/{blockchain}/v2/address/{address}", operationId: "getAddressV2" },
  { method: "GET", path: "/{blockchain}/v2/balancehistory/{addressOrXpub}", operationId: "getBalanceHistoryV2" },
  { method: "GET", path: "/{blockchain}/v2/block-index/{blockHeight}", operationId: "getBlockHashV2" },
  { method: "GET", path: "/{blockchain}/v2/block/{blockHashOrHeight}", operationId: "getBlockV2" },
  { method: "GET", path: "/{blockchain}/v2/estimatefee/{confirmationTarget}", operationId: "getEstimateFeeV2" },
  { method: "GET", path: "/{blockchain}/v2/mempool/", operationId: "getMempoolV2" },
  { method: "GET", path: "/{blockchain}/v2/nft/{nftContract}/{nftTokenId}", operationId: "getNFTMetaV2" },
  { method: "GET", path: "/{blockchain}/v2/rawblock/{blockHashOrHeight}", operationId: "getRawBlockV2" },
  { method: "POST", path: "/{blockchain}/v2/sendtx/", operationId: "postSendTxV2" },
  { method: "GET", path: "/{blockchain}/v2/sendtx/{hex}", operationId: "getSendTxV2" },
  { method: "GET", path: "/{blockchain}/v2/tickers-list/", operationId: "getTickersListV2" },
  { method: "GET", path: "/{blockchain}/v2/tickers/", operationId: "getTickersV2" },
  { method: "GET", path: "/{blockchain}/v2/tx-specific/{txId}", operationId: "getTxSpecificV2" },
  { method: "GET", path: "/{blockchain}/v2/tx/{txId}", operationId: "getTransactionV2" },
  { method: "GET", path: "/{blockchain}/v2/utxo/{addressOrXpub}", operationId: "getUTXOV2" },
  { method: "GET", path: "/{blockchain}/v2/xpub/{xpub}", operationId: "getXpubV2" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Path parameters substituted into an endpoint template. */
export type PathParams = Record<string, string | number>;

/** Loose JSON object returned by most Chain49 endpoints. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Details level accepted by the address and xpub endpoints. */
export type DetailsLevel = "basic" | "tokens" | "tokenBalances" | "txids" | "txslight" | "txs";

/** Tokens filter accepted by the xpub endpoint. */
export type TokensFilter = "nonzero" | "used" | "derived";

/** Paging and filtering options shared by the paged endpoints. */
export interface PagingParams {
  page?: number;
  pageSize?: number;
  fromBlock?: number;
  toBlock?: number;
}

/** Options for {@link OrchidClient.getAddressV2}. */
export interface AddressParams extends PagingParams {
  details?: DetailsLevel;
  contract?: string;
  secondary?: string;
}

/** Options for {@link OrchidClient.getXpubV2}. */
export interface XpubParams extends PagingParams {
  details?: DetailsLevel;
  tokens?: TokensFilter;
  secondary?: string;
}

/** Options for {@link OrchidClient.getBalanceHistoryV2}. */
export interface BalanceHistoryParams {
  fromDate?: string;
  toDate?: string;
  fiatcurrency?: string;
  groupBy?: number;
}

/** Options for {@link OrchidClient.getTickersV2}. */
export interface TickersParams {
  timestamp?: string;
  currency?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** API key sent as the `X-API-Key` header. */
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

const DEFAULT_BASE_URL = "https://api.chain49.com";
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

function fillPath(template: string, params: PathParams): string {
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter "${name}" for ${template}`);
    }
    const encoded = encodeURIComponent(String(value));
    if (encoded.length === 0) {
      throw new Error(`Empty path parameter "${name}" for ${template}`);
    }
    return encoded;
  });
}

/**
 * Typed client for the Chain49 API.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.CHAIN49_API_KEY });
 * const chains = await client.getAvailableBlockchains();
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

  /** `GET /` — list the blockchains served by this API instance. */
  async getAvailableBlockchains(options: RequestOptions = {}): Promise<string[]> {
    return this.request<string[]>("GET", fillPath("/", {}), {}, undefined, options);
  }

  /** `GET /{blockchain}` — status summary for one blockchain. */
  async getBlockchain(blockchain: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/{blockchain}", { blockchain }), {}, undefined, options);
  }

  /** `GET /{blockchain}/v2/address/{address}` — balances and transactions of an address. */
  async getAddressV2(blockchain: string, address: string, params: AddressParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/address/{address}", { blockchain, address }),
      {
        page: params.page,
        pageSize: params.pageSize,
        fromBlock: params.fromBlock,
        toBlock: params.toBlock,
        details: params.details,
        contract: params.contract,
        secondary: params.secondary,
      },
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/balancehistory/{addressOrXpub}` — balance history over time. */
  async getBalanceHistoryV2(
    blockchain: string,
    addressOrXpub: string,
    params: BalanceHistoryParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      fillPath("/{blockchain}/v2/balancehistory/{addressOrXpub}", { blockchain, addressOrXpub }),
      {
        fromDate: params.fromDate,
        toDate: params.toDate,
        fiatcurrency: params.fiatcurrency,
        groupBy: params.groupBy,
      },
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/block-index/{blockHeight}` — block hash for a height. */
  async getBlockHashV2(blockchain: string, blockHeight: number, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/block-index/{blockHeight}", { blockchain, blockHeight }),
      {},
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/block/{blockHashOrHeight}` — block with transactions, paged. */
  async getBlockV2(
    blockchain: string,
    blockHashOrHeight: string | number,
    params: PagingParams = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/block/{blockHashOrHeight}", { blockchain, blockHashOrHeight }),
      { page: params.page, pageSize: params.pageSize },
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/estimatefee/{confirmationTarget}` — fee estimate for a confirmation target. */
  async getEstimateFeeV2(blockchain: string, confirmationTarget: number, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/estimatefee/{confirmationTarget}", { blockchain, confirmationTarget }),
      {},
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/mempool/` — unconfirmed transaction ids, paged. */
  async getMempoolV2(blockchain: string, params: PagingParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/mempool/", { blockchain }),
      { page: params.page, pageSize: params.pageSize },
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/nft/{nftContract}/{nftTokenId}` — NFT metadata. */
  async getNFTMetaV2(
    blockchain: string,
    nftContract: string,
    nftTokenId: string | number,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/nft/{nftContract}/{nftTokenId}", { blockchain, nftContract, nftTokenId }),
      {},
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/rawblock/{blockHashOrHeight}` — raw hex block data. */
  async getRawBlockV2(blockchain: string, blockHashOrHeight: string | number, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/rawblock/{blockHashOrHeight}", { blockchain, blockHashOrHeight }),
      {},
      undefined,
      options
    );
  }

  /** `POST /{blockchain}/v2/sendtx/` — broadcast a raw transaction (hex body). */
  async postSendTxV2(blockchain: string, transactionHex: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "POST",
      fillPath("/{blockchain}/v2/sendtx/", { blockchain }),
      {},
      transactionHex,
      options
    );
  }

  /** `GET /{blockchain}/v2/sendtx/{hex}` — broadcast a raw transaction via URL. */
  async getSendTxV2(blockchain: string, hex: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/sendtx/{hex}", { blockchain, hex }),
      {},
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/tickers-list/` — available ticker currencies. */
  async getTickersListV2(blockchain: string, timestamp?: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/tickers-list/", { blockchain }),
      { timestamp },
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/tickers/` — currency rates for a timestamp. */
  async getTickersV2(blockchain: string, params: TickersParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/tickers/", { blockchain }),
      { timestamp: params.timestamp, currency: params.currency },
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/tx-specific/{txId}` — transaction in backend-native format. */
  async getTxSpecificV2(blockchain: string, txId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/tx-specific/{txId}", { blockchain, txId }),
      {},
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/tx/{txId}` — normalized transaction details. */
  async getTransactionV2(blockchain: string, txId: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/tx/{txId}", { blockchain, txId }),
      {},
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/utxo/{addressOrXpub}` — unspent outputs of an address or xpub. */
  async getUTXOV2(
    blockchain: string,
    addressOrXpub: string,
    params: { confirmed?: boolean } = {},
    options: RequestOptions = {}
  ): Promise<JsonObject[]> {
    return this.request<JsonObject[]>(
      "GET",
      fillPath("/{blockchain}/v2/utxo/{addressOrXpub}", { blockchain, addressOrXpub }),
      { confirmed: params.confirmed },
      undefined,
      options
    );
  }

  /** `GET /{blockchain}/v2/xpub/{xpub}` — balances and transactions of an xpub. */
  async getXpubV2(blockchain: string, xpub: string, params: XpubParams = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/{blockchain}/v2/xpub/{xpub}", { blockchain, xpub }),
      {
        page: params.page,
        pageSize: params.pageSize,
        fromBlock: params.fromBlock,
        toBlock: params.toBlock,
        details: params.details,
        tokens: params.tokens,
        secondary: params.secondary,
      },
      undefined,
      options
    );
  }

  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: string | undefined,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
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
        if (this.apiKey !== undefined) {
          headers.set("X-API-Key", sanitizeHeaderValue(this.apiKey));
        }
        if (body !== undefined) {
          headers.set("Content-Type", "text/plain");
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (body !== undefined) {
          init.body = body;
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
