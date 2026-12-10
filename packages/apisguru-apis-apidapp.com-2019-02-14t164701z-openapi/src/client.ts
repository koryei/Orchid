/**
 * Zero-dependency TypeScript SDK for the ApiDapp Ethereum gateway
 * (`apisguru-apis-apidapp.com-2019-02-14t164701z-openapi`).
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
  { method: "OPTIONS", path: "/", operationId: "options_Root" },
  { method: "OPTIONS", path: "/account", operationId: "options_Account" },
  { method: "POST", path: "/account", operationId: "post_Account" },
  { method: "GET", path: "/account/{id}", operationId: "get_Account" },
  { method: "OPTIONS", path: "/account/{id}", operationId: "options_AccountById" },
  { method: "GET", path: "/block", operationId: "get_Block" },
  { method: "OPTIONS", path: "/block", operationId: "options_Block" },
  { method: "GET", path: "/block/{id}", operationId: "get_BlockById" },
  { method: "OPTIONS", path: "/block/{id}", operationId: "options_BlockById" },
  { method: "GET", path: "/block/{id}/transaction", operationId: "get_BlockTransactionCount" },
  { method: "OPTIONS", path: "/block/{id}/transaction", operationId: "options_BlockTransactionCount" },
  { method: "GET", path: "/block/{id}/transaction/{index}", operationId: "get_BlockTransaction" },
  { method: "OPTIONS", path: "/block/{id}/transaction/{index}", operationId: "options_BlockTransaction" },
  { method: "GET", path: "/blockchain", operationId: "get_Blockchain" },
  { method: "OPTIONS", path: "/blockchain", operationId: "options_Blockchain" },
  { method: "GET", path: "/blockchain/{id}", operationId: "get_BlockchainById" },
  { method: "OPTIONS", path: "/blockchain/{id}", operationId: "options_BlockchainById" },
  { method: "OPTIONS", path: "/contract", operationId: "options_Contract" },
  { method: "POST", path: "/contract", operationId: "post_Contract" },
  { method: "GET", path: "/contract/{id}", operationId: "get_ContractById" },
  { method: "OPTIONS", path: "/contract/{id}", operationId: "options_ContractById" },
  { method: "POST", path: "/contract/{id}", operationId: "post_ContractById" },
  { method: "OPTIONS", path: "/echo", operationId: "options_Echo" },
  { method: "GET", path: "/erc20", operationId: "get_Erc20" },
  { method: "OPTIONS", path: "/erc20", operationId: "options_Erc20" },
  { method: "POST", path: "/erc20", operationId: "post_Erc20" },
  { method: "GET", path: "/erc20/{address}", operationId: "get_Erc20ByAddress" },
  { method: "OPTIONS", path: "/erc20/{address}", operationId: "options_Erc20ByAddress" },
  { method: "POST", path: "/erc20/{address}", operationId: "post_Erc20ByAddress" },
  { method: "GET", path: "/key", operationId: "get_Key" },
  { method: "OPTIONS", path: "/key", operationId: "options_Key" },
  { method: "POST", path: "/key", operationId: "post_Key" },
  { method: "DELETE", path: "/key/{key}", operationId: "delete_KeyByKey" },
  { method: "OPTIONS", path: "/key/{key}", operationId: "options_KeyByKey" },
  { method: "OPTIONS", path: "/transaction", operationId: "options_Transaction" },
  { method: "POST", path: "/transaction", operationId: "post_Transaction" },
  { method: "GET", path: "/transaction/{hash}", operationId: "get_TransactionByHash" },
  { method: "OPTIONS", path: "/transaction/{hash}", operationId: "options_TransactionByHash" },
  { method: "GET", path: "/transaction/{hash}/receipt", operationId: "get_TransactionReceipt" },
  { method: "OPTIONS", path: "/transaction/{hash}/receipt", operationId: "options_TransactionReceipt" },
  { method: "GET", path: "/version", operationId: "get_Version" },
  { method: "OPTIONS", path: "/version", operationId: "options_Version" },
  { method: "GET", path: "/wallet", operationId: "get_Wallet" },
  { method: "OPTIONS", path: "/wallet", operationId: "options_Wallet" },
  { method: "POST", path: "/wallet", operationId: "post_Wallet" },
  { method: "GET", path: "/wallet/account", operationId: "get_WalletAccount" },
  { method: "OPTIONS", path: "/wallet/account", operationId: "options_WalletAccount" },
  { method: "POST", path: "/wallet/account", operationId: "post_WalletAccount" },
  { method: "GET", path: "/wallet/account/{id}", operationId: "get_WalletAccountById" },
  { method: "OPTIONS", path: "/wallet/account/{id}", operationId: "options_WalletAccountById" },
  { method: "POST", path: "/wallet/account/{id}/contract", operationId: "post_WalletAccountContract" },
  { method: "POST", path: "/wallet/account/{id}/erc20", operationId: "post_WalletAccountErc20" },
  { method: "OPTIONS", path: "/wallet/account/{id}/pay", operationId: "options_WalletAccountPay" },
  { method: "POST", path: "/wallet/account/{id}/pay", operationId: "post_WalletAccountPay" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** JSON body accepted by write operations. */
export type JsonBody = Record<string, unknown> | readonly unknown[];

/** Path parameters for a templated endpoint. */
export type PathParams = Readonly<Record<string, string>>;

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** Optional API key sent as the `X-Api-Key` header. */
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
  /** JSON request body for POST operations. */
  body?: JsonBody;
  /** Extra query parameters (for example `token` on `GET /key`). */
  query?: Record<string, QueryValue>;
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

const DEFAULT_BASE_URL = "https://ethereum.apidapp.com/1";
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

/**
 * Fill `{name}` placeholders in an OpenAPI path template.
 * Values are percent-encoded so path traversal segments cannot escape the route.
 */
export function fillPath(template: string, params: PathParams = {}): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(value);
  });
}

/**
 * Typed client for the ApiDapp Ethereum gateway.
 *
 * @example
 * const client = new OrchidClient({ apiKey: process.env.API_KEY });
 * const version = await client.getVersion();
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

  /** `OPTIONS /` — CORS preflight for the API root. */
  optionsRoot(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/", {}, options);
  }

  /** `OPTIONS /account` — CORS preflight for the account collection. */
  optionsAccount(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/account", {}, options);
  }

  /** `POST /account` — create a new account. */
  createAccount(options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/account", {}, options);
  }

  /** `GET /account/{id}` — get the balance of an account. */
  getAccount(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/account/{id}", { id }, options);
  }

  /** `OPTIONS /account/{id}` — CORS preflight for a single account. */
  optionsAccountById(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/account/{id}", { id }, options);
  }

  /** `GET /block` — list detailed block information. */
  getBlocks(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/block", {}, options);
  }

  /** `OPTIONS /block` — CORS preflight for the block collection. */
  optionsBlock(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/block", {}, options);
  }

  /** `GET /block/{id}` — information about a particular block. */
  getBlock(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/block/{id}", { id }, options);
  }

  /** `OPTIONS /block/{id}` — CORS preflight for a single block. */
  optionsBlockById(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/block/{id}", { id }, options);
  }

  /** `GET /block/{id}/transaction` — transaction count within a block. */
  getBlockTransactionCount(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/block/{id}/transaction", { id }, options);
  }

  /** `OPTIONS /block/{id}/transaction` — CORS preflight for block transactions. */
  optionsBlockTransactionCount(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/block/{id}/transaction", { id }, options);
  }

  /** `GET /block/{id}/transaction/{index}` — one transaction inside a block. */
  getBlockTransaction(id: string, index: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/block/{id}/transaction/{index}", { id, index }, options);
  }

  /** `OPTIONS /block/{id}/transaction/{index}` — CORS preflight for a block transaction. */
  optionsBlockTransaction(id: string, index: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/block/{id}/transaction/{index}", { id, index }, options);
  }

  /** `GET /blockchain` — supported blockchains. */
  getBlockchains(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/blockchain", {}, options);
  }

  /** `OPTIONS /blockchain` — CORS preflight for the blockchain collection. */
  optionsBlockchain(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/blockchain", {}, options);
  }

  /** `GET /blockchain/{id}` — information about the blockchain with the given id. */
  getBlockchain(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/blockchain/{id}", { id }, options);
  }

  /** `OPTIONS /blockchain/{id}` — CORS preflight for a single blockchain. */
  optionsBlockchainById(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/blockchain/{id}", { id }, options);
  }

  /** `OPTIONS /contract` — CORS preflight for the contract collection. */
  optionsContract(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/contract", {}, options);
  }

  /** `POST /contract` — deploy a new smart contract. */
  createContract(options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/contract", {}, options);
  }

  /** `GET /contract/{id}` — balance held by a contract. */
  getContract(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/contract/{id}", { id }, options);
  }

  /** `OPTIONS /contract/{id}` — CORS preflight for a single contract. */
  optionsContractById(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/contract/{id}", { id }, options);
  }

  /** `POST /contract/{id}` — call a deployed contract. */
  callContract(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/contract/{id}", { id }, options);
  }

  /** `OPTIONS /echo` — CORS preflight for the echo endpoint. */
  optionsEcho(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/echo", {}, options);
  }

  /** `GET /erc20` — token metadata such as name and circulating supply. */
  getErc20(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/erc20", {}, options);
  }

  /** `OPTIONS /erc20` — CORS preflight for the ERC-20 collection. */
  optionsErc20(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/erc20", {}, options);
  }

  /** `POST /erc20` — deploy a new ERC-20 token. */
  createErc20(options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/erc20", {}, options);
  }

  /** `GET /erc20/{address}` — token balance of an account. */
  getErc20Balance(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/erc20/{address}", { address }, options);
  }

  /** `OPTIONS /erc20/{address}` — CORS preflight for a token balance. */
  optionsErc20ByAddress(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/erc20/{address}", { address }, options);
  }

  /** `POST /erc20/{address}` — transfer tokens to another account. */
  transferErc20(address: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/erc20/{address}", { address }, options);
  }

  /** `GET /key` — API key information, optionally for a specific token. */
  getKey(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/key", {}, options);
  }

  /** `OPTIONS /key` — CORS preflight for the key collection. */
  optionsKey(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/key", {}, options);
  }

  /** `POST /key` — mint a new API key. */
  createKey(options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/key", {}, options);
  }

  /** `DELETE /key/{key}` — revoke an API key. */
  deleteKey(key: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("DELETE", "/key/{key}", { key }, options);
  }

  /** `OPTIONS /key/{key}` — CORS preflight for a single key. */
  optionsKeyByKey(key: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/key/{key}", { key }, options);
  }

  /** `OPTIONS /transaction` — CORS preflight for the transaction collection. */
  optionsTransaction(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/transaction", {}, options);
  }

  /** `POST /transaction` — create a transaction transferring Ether between accounts. */
  createTransaction(options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/transaction", {}, options);
  }

  /** `GET /transaction/{hash}` — transaction information by hash. */
  getTransaction(hash: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/transaction/{hash}", { hash }, options);
  }

  /** `OPTIONS /transaction/{hash}` — CORS preflight for a single transaction. */
  optionsTransactionByHash(hash: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/transaction/{hash}", { hash }, options);
  }

  /** `GET /transaction/{hash}/receipt` — receipt detail information. */
  getTransactionReceipt(hash: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/transaction/{hash}/receipt", { hash }, options);
  }

  /** `OPTIONS /transaction/{hash}/receipt` — CORS preflight for a receipt. */
  optionsTransactionReceipt(hash: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/transaction/{hash}/receipt", { hash }, options);
  }

  /** `GET /version` — API version information. */
  getVersion(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/version", {}, options);
  }

  /** `OPTIONS /version` — CORS preflight for the version endpoint. */
  optionsVersion(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/version", {}, options);
  }

  /** `GET /wallet` — current account balance. */
  getWallet(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/wallet", {}, options);
  }

  /** `OPTIONS /wallet` — CORS preflight for the wallet. */
  optionsWallet(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/wallet", {}, options);
  }

  /** `POST /wallet` — create a personal wallet. */
  createWallet(options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/wallet", {}, options);
  }

  /** `GET /wallet/account` — accounts held by the wallet. */
  getWalletAccounts(options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/wallet/account", {}, options);
  }

  /** `OPTIONS /wallet/account` — CORS preflight for wallet accounts. */
  optionsWalletAccount(options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/wallet/account", {}, options);
  }

  /** `POST /wallet/account` — create a wallet account. */
  createWalletAccount(options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/wallet/account", {}, options);
  }

  /** `GET /wallet/account/{id}` — balance of a wallet account. */
  getWalletAccount(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", "/wallet/account/{id}", { id }, options);
  }

  /** `OPTIONS /wallet/account/{id}` — CORS preflight for a wallet account. */
  optionsWalletAccountById(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/wallet/account/{id}", { id }, options);
  }

  /** `POST /wallet/account/{id}/contract` — deploy a contract from a wallet account. */
  deployWalletContract(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/wallet/account/{id}/contract", { id }, options);
  }

  /** `POST /wallet/account/{id}/erc20` — deploy an ERC-20 token from a wallet account. */
  deployWalletErc20(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/wallet/account/{id}/erc20", { id }, options);
  }

  /** `OPTIONS /wallet/account/{id}/pay` — CORS preflight for wallet payments. */
  optionsWalletPay(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("OPTIONS", "/wallet/account/{id}/pay", { id }, options);
  }

  /** `POST /wallet/account/{id}/pay` — send payment from the account held in the wallet. */
  pay(id: string, options: RequestOptions = {}): Promise<unknown> {
    return this.request("POST", "/wallet/account/{id}/pay", { id }, options);
  }

  private async request(
    method: string,
    template: string,
    params: PathParams,
    options: RequestOptions
  ): Promise<unknown> {
    const path = fillPath(template, params);
    const url = this.buildUrl(path, options.query);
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
          headers.set("X-Api-Key", sanitizeHeaderValue(this.apiKey));
        }

        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined && method !== "GET" && method !== "OPTIONS") {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(options.body);
        }

        const response = await this.fetchFn(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${template}`, response.status, parsed);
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
    throw new Error(`Request failed: ${method} ${template}`);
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
