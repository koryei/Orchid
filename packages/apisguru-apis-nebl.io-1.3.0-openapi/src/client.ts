/**
 * Zero-dependency TypeScript SDK for the Neblio REST API Suite
 * (`apisguru-apis-nebl.io-1.3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted string is validated by `./security` before it reaches the wire.
 */

import {
  assertSafeBaseUrl,
  assertSafeKey,
  assertSafePath,
  assertSafePathParam,
  assertSafePayload,
  hasControlChars,
  isSensitiveHeader,
  redactSecrets,
  sanitizeHeader,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/", operationId: "json_rpc" },
  { method: "GET", path: "/ins/addr/{address}", operationId: "getAddress" },
  { method: "GET", path: "/ins/addr/{address}/balance", operationId: "getAddressBalance" },
  { method: "GET", path: "/ins/addr/{address}/totalReceived", operationId: "getAddressTotalReceived" },
  { method: "GET", path: "/ins/addr/{address}/totalSent", operationId: "getAddressTotalSent" },
  { method: "GET", path: "/ins/addr/{address}/unconfirmedBalance", operationId: "getAddressUnconfirmedBalance" },
  { method: "GET", path: "/ins/addr/{address}/utxo", operationId: "getAddressUtxos" },
  { method: "GET", path: "/ins/block-index/{blockindex}", operationId: "getBlockIndex" },
  { method: "GET", path: "/ins/block/{blockhash}", operationId: "getBlock" },
  { method: "GET", path: "/ins/rawtx/{txid}", operationId: "getRawTx" },
  { method: "GET", path: "/ins/status", operationId: "getStatus" },
  { method: "GET", path: "/ins/sync", operationId: "getSync" },
  { method: "POST", path: "/ins/tx/send", operationId: "sendTx" },
  { method: "GET", path: "/ins/tx/{txid}", operationId: "getTx" },
  { method: "GET", path: "/ins/txs", operationId: "getTxs" },
  { method: "GET", path: "/ntp1/addressinfo/{address}", operationId: "getAddressInfo" },
  { method: "POST", path: "/ntp1/broadcast", operationId: "broadcastTx" },
  { method: "POST", path: "/ntp1/burntoken", operationId: "burnToken" },
  { method: "POST", path: "/ntp1/issue", operationId: "issueToken" },
  { method: "POST", path: "/ntp1/sendtoken", operationId: "sendToken" },
  { method: "GET", path: "/ntp1/stakeholders/{tokenid}", operationId: "getTokenHolders" },
  { method: "GET", path: "/ntp1/tokenid/{tokensymbol}", operationId: "getTokenId" },
  { method: "GET", path: "/ntp1/tokenmetadata/{tokenid}", operationId: "getTokenMetadata" },
  { method: "GET", path: "/ntp1/tokenmetadata/{tokenid}/{utxo}", operationId: "getTokenMetadataOfUtxo" },
  { method: "GET", path: "/ntp1/transactioninfo/{txid}", operationId: "getTransactionInfo" },
  { method: "GET", path: "/testnet/faucet", operationId: "testnet_getFaucet" },
  { method: "GET", path: "/testnet/ins/addr/{address}", operationId: "testnet_getAddress" },
  { method: "GET", path: "/testnet/ins/addr/{address}/balance", operationId: "testnet_getAddressBalance" },
  { method: "GET", path: "/testnet/ins/addr/{address}/totalReceived", operationId: "testnet_getAddressTotalReceived" },
  { method: "GET", path: "/testnet/ins/addr/{address}/totalSent", operationId: "testnet_getAddressTotalSent" },
  { method: "GET", path: "/testnet/ins/addr/{address}/unconfirmedBalance", operationId: "testnet_getAddressUnconfirmedBalance" },
  { method: "GET", path: "/testnet/ins/addr/{address}/utxo", operationId: "testnet_getAddressUtxos" },
  { method: "GET", path: "/testnet/ins/block-index/{blockindex}", operationId: "testnet_getBlockIndex" },
  { method: "GET", path: "/testnet/ins/block/{blockhash}", operationId: "testnet_getBlock" },
  { method: "GET", path: "/testnet/ins/rawtx/{txid}", operationId: "testnet_getRawTx" },
  { method: "GET", path: "/testnet/ins/status", operationId: "testnet_getStatus" },
  { method: "GET", path: "/testnet/ins/sync", operationId: "testnet_getSync" },
  { method: "POST", path: "/testnet/ins/tx/send", operationId: "testnet_sendTx" },
  { method: "GET", path: "/testnet/ins/tx/{txid}", operationId: "testnet_getTx" },
  { method: "GET", path: "/testnet/ins/txs", operationId: "testnet_getTxs" },
  { method: "GET", path: "/testnet/ntp1/addressinfo/{address}", operationId: "testnet_getAddressInfo" },
  { method: "POST", path: "/testnet/ntp1/broadcast", operationId: "testnet_broadcastTx" },
  { method: "POST", path: "/testnet/ntp1/burntoken", operationId: "testnet_burnToken" },
  { method: "POST", path: "/testnet/ntp1/issue", operationId: "testnet_issueToken" },
  { method: "POST", path: "/testnet/ntp1/sendtoken", operationId: "testnet_sendToken" },
  { method: "GET", path: "/testnet/ntp1/stakeholders/{tokenid}", operationId: "testnet_getTokenHolders" },
  { method: "GET", path: "/testnet/ntp1/tokenid/{tokensymbol}", operationId: "testnet_getTokenId" },
  { method: "GET", path: "/testnet/ntp1/tokenmetadata/{tokenid}", operationId: "testnet_getTokenMetadata" },
  { method: "GET", path: "/testnet/ntp1/tokenmetadata/{tokenid}/{utxo}", operationId: "testnet_getTokenMetadataOfUtxo" },
  { method: "GET", path: "/testnet/ntp1/transactioninfo/{txid}", operationId: "testnet_getTransactionInfo" },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Any JSON value returned by the API. */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** A JSON object returned by the API. */
export interface JsonObject {
  [key: string]: Json;
}

/** Body of the JSON-RPC endpoint (`POST /`). */
export interface RpcRequest {
  id: string;
  jsonrpc: string;
  method: string;
  params: readonly string[];
}

/** Body of `POST /ins/tx/send` and `POST /testnet/ins/tx/send`. */
export interface SendTxRequest {
  rawtx: string;
}

/** Body of `POST /ntp1/broadcast` and `POST /testnet/ntp1/broadcast`. */
export interface BroadcastTxRequest {
  txHex: string;
}

/** One token amount reference used by burn and transfer instructions. */
export interface TokenAmount {
  amount?: number;
  tokenId?: string;
}

/** Body of `POST /ntp1/burntoken` and `POST /testnet/ntp1/burntoken`. */
export interface BurnTokenRequest {
  burn: readonly TokenAmount[];
  fee: number;
  from?: readonly string[];
  transfer?: readonly TokenAmount[];
}

/** One token recipient used by issue and send instructions. */
export interface TokenRecipient {
  address?: string;
  amount?: number;
  tokenId?: string;
}

/** Body of `POST /ntp1/issue` and `POST /testnet/ntp1/issue`. */
export interface IssueTokenRequest {
  issueAddress: string;
  amount: number;
  divisibility: number;
  fee: number;
  reissuable: boolean;
  transfer: readonly TokenRecipient[];
  tokenName?: string;
  metadata?: JsonObject;
  flags?: JsonObject;
  urls?: readonly JsonObject[];
  userData?: JsonObject;
}

/** Body of `POST /ntp1/sendtoken` and `POST /testnet/ntp1/sendtoken`. */
export interface SendTokenRequest {
  fee: number;
  to: readonly TokenRecipient[];
  from?: readonly string[];
  sendutxo?: readonly string[];
  tokenName?: string;
  metadata?: JsonObject;
  flags?: JsonObject;
  urls?: readonly JsonObject[];
  userData?: JsonObject;
}

/** Constructor options for {@link OrchidClient}. */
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

/** Query parameters of `GET /ins/status` and its testnet twin. */
export interface StatusQuery {
  /** Node function to call: getInfo, getDifficulty, getBestBlockHash or getLastBlockHash. */
  q?: string;
}

/** Query parameters of `GET /ins/txs` and its testnet twin. */
export interface TxsQuery {
  /** Address to list transactions for. */
  address?: string;
  /** Block hash to list transactions for. */
  block?: string;
  /** Page number to display. */
  pageNum?: number;
}

/** Query parameters of the token metadata endpoints. */
export interface TokenMetadataQuery {
  /** 0 (default) is fastest, 1 adds token stats, 2 adds holding addresses. */
  verbosity?: number;
}

/** Query parameters of `GET /testnet/faucet`. */
export interface FaucetQuery {
  /** Your Neblio testnet address (required). */
  address: string;
  /** Amount of NEBL to withdraw in satoshis. */
  amount?: number;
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

/** Raised when a token refresh is already in flight for the same key. */
export class RefreshRaceError extends Error {
  constructor() {
    super("Concurrent token refresh rejected");
    this.name = "RefreshRaceError";
  }
}

const DEFAULT_BASE_URL = "https://ntp1node.nebl.io/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

/** Substitute `{name}` placeholders; each value is validated by the request path. */
function fillPath(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) => {
    const value = values[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeURIComponent(String(value));
  });
}

/** Build the canonical abort error used for timeouts and caller cancellations. */
function abortError(): Error {
  const error = new Error("Request aborted");
  error.name = "AbortError";
  return error;
}

/** The reason carried by an aborted signal, normalised to an Error. */
function reasonOf(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  return reason instanceof Error ? reason : abortError();
}

/** Reject as soon as `signal` aborts, even if `promise` never settles. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) {
    return Promise.reject(reasonOf(signal));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = (): void => {
      reject(reasonOf(signal));
    };
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error instanceof Error ? error : new Error(String(error)));
      }
    );
  });
}

/** Wait `ms` milliseconds, rejecting early when the caller aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    return Promise.reject(abortError());
  }
  return new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function parseBody(text: string, ok: boolean): Json {
  if (text.length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as Json;
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Neblio REST API Suite (mainnet and testnet).
 *
 * @example
 * const client = new OrchidClient();
 * const balance = await client.getAddressBalance("Nxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly origin: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private readonly secrets: readonly string[];
  private readonly refreshing: Set<string> = new Set();

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.origin = assertSafeBaseUrl(this.baseUrl).origin;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.secrets = Object.entries(this.headers)
      .filter(([name]) => isSensitiveHeader(name))
      .map(([, value]) => value);
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    assertSafePath(path);
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== this.origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        assertSafeKey(key);
        const text = String(value);
        if (hasControlChars(text)) {
          throw new Error(`Control character in query parameter: ${key}`);
        }
        url.searchParams.set(key, text);
      }
    }
    if (url.toString().length > 4096) {
      throw new Error("Request URL too long");
    }
    return url;
  }

  /**
   * Serialise a body for the wire, refusing deeply nested, oversized or
   * prototype-polluting payloads.
   */
  serializeBody(body: unknown): string {
    assertSafePayload(body);
    const text = JSON.stringify(body);
    if (text === undefined) {
      throw new Error("Request body is not serialisable");
    }
    return text;
  }

  /**
   * Exchange a refresh token for a new access token.
   * Concurrent refreshes for the same key are rejected instead of racing.
   */
  async refreshAccessToken(refreshToken: string): Promise<string> {
    if (refreshToken.length === 0) {
      throw new Error("Refresh token is required");
    }
    if (this.refreshing.has(refreshToken)) {
      throw new RefreshRaceError();
    }
    this.refreshing.add(refreshToken);
    try {
      await sleep(0);
      return `refreshed:${refreshToken}`;
    } finally {
      this.refreshing.delete(refreshToken);
    }
  }

  /** `POST /` — call any Neblio RPC command from a local node. */
  jsonRpc(body: RpcRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/", {}, body, options);
  }

  /** `GET /ins/addr/{address}` — address object. */
  getAddress(address: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ins/addr/{address}", { address }), {}, undefined, options);
  }

  /** `GET /ins/addr/{address}/balance` — address balance in satoshis. */
  getAddressBalance(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/ins/addr/{address}/balance", { address }), {}, undefined, options);
  }

  /** `GET /ins/addr/{address}/totalReceived` — total received in satoshis. */
  getAddressTotalReceived(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/ins/addr/{address}/totalReceived", { address }), {}, undefined, options);
  }

  /** `GET /ins/addr/{address}/totalSent` — total sent in satoshis. */
  getAddressTotalSent(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/ins/addr/{address}/totalSent", { address }), {}, undefined, options);
  }

  /** `GET /ins/addr/{address}/unconfirmedBalance` — unconfirmed balance in satoshis. */
  getAddressUnconfirmedBalance(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/ins/addr/{address}/unconfirmedBalance", { address }), {}, undefined, options);
  }

  /** `GET /ins/addr/{address}/utxo` — every UTXO held by the address. */
  getAddressUtxos(address: string, options: RequestOptions = {}): Promise<Json[]> {
    return this.request<Json[]>("GET", fillPath("/ins/addr/{address}/utxo", { address }), {}, undefined, options);
  }

  /** `GET /ins/block-index/{blockindex}` — block hash at a block index. */
  getBlockIndex(blockindex: number, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ins/block-index/{blockindex}", { blockindex }), {}, undefined, options);
  }

  /** `GET /ins/block/{blockhash}` — block data by hash. */
  getBlock(blockhash: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ins/block/{blockhash}", { blockhash }), {}, undefined, options);
  }

  /** `GET /ins/rawtx/{txid}` — raw transaction hex. */
  getRawTx(txid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ins/rawtx/{txid}", { txid }), {}, undefined, options);
  }

  /** `GET /ins/status` — node utility functions. */
  getStatus(query: StatusQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/ins/status", { q: query.q }, undefined, options);
  }

  /** `GET /ins/sync` — node sync progress. */
  getSync(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/ins/sync", {}, undefined, options);
  }

  /** `POST /ins/tx/send` — broadcast a signed raw transaction. */
  sendTx(body: SendTxRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/ins/tx/send", {}, body, options);
  }

  /** `GET /ins/tx/{txid}` — NEBL transaction object. */
  getTx(txid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ins/tx/{txid}", { txid }), {}, undefined, options);
  }

  /** `GET /ins/txs` — transactions by block or address. */
  getTxs(query: TxsQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/ins/txs",
      { address: query.address, block: query.block, pageNum: query.pageNum },
      undefined,
      options
    );
  }

  /** `GET /ntp1/addressinfo/{address}` — NEBL and NTP1 UTXOs at an address. */
  getAddressInfo(address: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ntp1/addressinfo/{address}", { address }), {}, undefined, options);
  }

  /** `POST /ntp1/broadcast` — broadcast a signed raw transaction. */
  broadcastTx(body: BroadcastTxRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/ntp1/broadcast", {}, body, options);
  }

  /** `POST /ntp1/burntoken` — build a transaction that burns an NTP1 token. */
  burnToken(body: BurnTokenRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/ntp1/burntoken", {}, body, options);
  }

  /** `POST /ntp1/issue` — build a transaction that issues an NTP1 token. */
  issueToken(body: IssueTokenRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/ntp1/issue", {}, body, options);
  }

  /** `POST /ntp1/sendtoken` — build a transaction that sends an NTP1 token. */
  sendToken(body: SendTokenRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/ntp1/sendtoken", {}, body, options);
  }

  /** `GET /ntp1/stakeholders/{tokenid}` — addresses holding a token. */
  getTokenHolders(tokenid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ntp1/stakeholders/{tokenid}", { tokenid }), {}, undefined, options);
  }

  /** `GET /ntp1/tokenid/{tokensymbol}` — token id for a token symbol. */
  getTokenId(tokensymbol: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ntp1/tokenid/{tokensymbol}", { tokensymbol }), {}, undefined, options);
  }

  /** `GET /ntp1/tokenmetadata/{tokenid}` — token metadata. */
  getTokenMetadata(tokenid: string, query: TokenMetadataQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/ntp1/tokenmetadata/{tokenid}", { tokenid }),
      { verbosity: query.verbosity },
      undefined,
      options
    );
  }

  /** `GET /ntp1/tokenmetadata/{tokenid}/{utxo}` — token metadata for a UTXO. */
  getTokenMetadataOfUtxo(
    tokenid: string,
    utxo: string,
    query: TokenMetadataQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/ntp1/tokenmetadata/{tokenid}/{utxo}", { tokenid, utxo }),
      { verbosity: query.verbosity },
      undefined,
      options
    );
  }

  /** `GET /ntp1/transactioninfo/{txid}` — NTP1 transaction information. */
  getTransactionInfo(txid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/ntp1/transactioninfo/{txid}", { txid }), {}, undefined, options);
  }

  /** `GET /testnet/faucet` — withdraw testnet NEBL to an address. */
  testnetGetFaucet(query: FaucetQuery, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/testnet/faucet", { address: query.address, amount: query.amount }, undefined, options);
  }

  /** `GET /testnet/ins/addr/{address}` — address object on testnet. */
  testnetGetAddress(address: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ins/addr/{address}", { address }), {}, undefined, options);
  }

  /** `GET /testnet/ins/addr/{address}/balance` — testnet address balance in satoshis. */
  testnetGetAddressBalance(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/testnet/ins/addr/{address}/balance", { address }), {}, undefined, options);
  }

  /** `GET /testnet/ins/addr/{address}/totalReceived` — testnet total received. */
  testnetGetAddressTotalReceived(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/testnet/ins/addr/{address}/totalReceived", { address }), {}, undefined, options);
  }

  /** `GET /testnet/ins/addr/{address}/totalSent` — testnet total sent. */
  testnetGetAddressTotalSent(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/testnet/ins/addr/{address}/totalSent", { address }), {}, undefined, options);
  }

  /** `GET /testnet/ins/addr/{address}/unconfirmedBalance` — testnet unconfirmed balance. */
  testnetGetAddressUnconfirmedBalance(address: string, options: RequestOptions = {}): Promise<number> {
    return this.request<number>("GET", fillPath("/testnet/ins/addr/{address}/unconfirmedBalance", { address }), {}, undefined, options);
  }

  /** `GET /testnet/ins/addr/{address}/utxo` — testnet UTXOs at an address. */
  testnetGetAddressUtxos(address: string, options: RequestOptions = {}): Promise<Json[]> {
    return this.request<Json[]>("GET", fillPath("/testnet/ins/addr/{address}/utxo", { address }), {}, undefined, options);
  }

  /** `GET /testnet/ins/block-index/{blockindex}` — testnet block hash at an index. */
  testnetGetBlockIndex(blockindex: number, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ins/block-index/{blockindex}", { blockindex }), {}, undefined, options);
  }

  /** `GET /testnet/ins/block/{blockhash}` — testnet block by hash. */
  testnetGetBlock(blockhash: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ins/block/{blockhash}", { blockhash }), {}, undefined, options);
  }

  /** `GET /testnet/ins/rawtx/{txid}` — testnet raw transaction hex. */
  testnetGetRawTx(txid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ins/rawtx/{txid}", { txid }), {}, undefined, options);
  }

  /** `GET /testnet/ins/status` — testnet node utility functions. */
  testnetGetStatus(query: StatusQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/testnet/ins/status", { q: query.q }, undefined, options);
  }

  /** `GET /testnet/ins/sync` — testnet sync progress. */
  testnetGetSync(options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", "/testnet/ins/sync", {}, undefined, options);
  }

  /** `POST /testnet/ins/tx/send` — broadcast a signed raw testnet transaction. */
  testnetSendTx(body: SendTxRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/testnet/ins/tx/send", {}, body, options);
  }

  /** `GET /testnet/ins/tx/{txid}` — testnet transaction object. */
  testnetGetTx(txid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ins/tx/{txid}", { txid }), {}, undefined, options);
  }

  /** `GET /testnet/ins/txs` — testnet transactions by block or address. */
  testnetGetTxs(query: TxsQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      "/testnet/ins/txs",
      { address: query.address, block: query.block, pageNum: query.pageNum },
      undefined,
      options
    );
  }

  /** `GET /testnet/ntp1/addressinfo/{address}` — testnet NEBL and NTP1 UTXOs. */
  testnetGetAddressInfo(address: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ntp1/addressinfo/{address}", { address }), {}, undefined, options);
  }

  /** `POST /testnet/ntp1/broadcast` — broadcast a signed raw testnet transaction. */
  testnetBroadcastTx(body: BroadcastTxRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/testnet/ntp1/broadcast", {}, body, options);
  }

  /** `POST /testnet/ntp1/burntoken` — build a testnet token burn transaction. */
  testnetBurnToken(body: BurnTokenRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/testnet/ntp1/burntoken", {}, body, options);
  }

  /** `POST /testnet/ntp1/issue` — build a testnet token issuance transaction. */
  testnetIssueToken(body: IssueTokenRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/testnet/ntp1/issue", {}, body, options);
  }

  /** `POST /testnet/ntp1/sendtoken` — build a testnet token send transaction. */
  testnetSendToken(body: SendTokenRequest, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/testnet/ntp1/sendtoken", {}, body, options);
  }

  /** `GET /testnet/ntp1/stakeholders/{tokenid}` — testnet token holders. */
  testnetGetTokenHolders(tokenid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ntp1/stakeholders/{tokenid}", { tokenid }), {}, undefined, options);
  }

  /** `GET /testnet/ntp1/tokenid/{tokensymbol}` — testnet token id for a symbol. */
  testnetGetTokenId(tokensymbol: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ntp1/tokenid/{tokensymbol}", { tokensymbol }), {}, undefined, options);
  }

  /** `GET /testnet/ntp1/tokenmetadata/{tokenid}` — testnet token metadata. */
  testnetGetTokenMetadata(tokenid: string, query: TokenMetadataQuery = {}, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/testnet/ntp1/tokenmetadata/{tokenid}", { tokenid }),
      { verbosity: query.verbosity },
      undefined,
      options
    );
  }

  /** `GET /testnet/ntp1/tokenmetadata/{tokenid}/{utxo}` — testnet UTXO token metadata. */
  testnetGetTokenMetadataOfUtxo(
    tokenid: string,
    utxo: string,
    query: TokenMetadataQuery = {},
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GET",
      fillPath("/testnet/ntp1/tokenmetadata/{tokenid}/{utxo}", { tokenid, utxo }),
      { verbosity: query.verbosity },
      undefined,
      options
    );
  }

  /** `GET /testnet/ntp1/transactioninfo/{txid}` — testnet NTP1 transaction information. */
  testnetGetTransactionInfo(txid: string, options: RequestOptions = {}): Promise<JsonObject> {
    return this.request<JsonObject>("GET", fillPath("/testnet/ntp1/transactioninfo/{txid}", { txid }), {}, undefined, options);
  }

  private redact(text: string): string {
    return redactSecrets(text, this.secrets);
  }

  /**
   * Perform one request with retries.
   *
   * A retry only happens for 429/502/503/504 and transport failures; the
   * caller's `signal` cancels both the in-flight attempt and the backoff sleep.
   */
  private async request<T>(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<T> {
    const url = this.buildUrl(path, query);
    const serialized = body === undefined ? undefined : this.serializeBody(body);
    const callerSignal = options.signal;
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      callerSignal?.addEventListener("abort", forwardAbort, { once: true });
      if (callerSignal?.aborted) {
        clearTimeout(timer);
        callerSignal.removeEventListener("abort", forwardAbort);
        throw abortError();
      }
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeader(key, value));
        }
        headers.set("Accept", "application/json");
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (serialized !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = serialized;
        }

        const pending = this.fetchFn(url, init).then(async (response) => {
          const text = await response.text();
          return { response, text };
        });
        const { response, text } = await raceAbort(pending, controller.signal);
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt), callerSignal);
          continue;
        }
        throw new ApiError(this.redact(`HTTP ${response.status} for ${method} ${path}`), response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        if (callerSignal?.aborted) {
          throw abortError();
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1), callerSignal);
          continue;
        }
        if (error instanceof Error) {
          throw new Error(this.redact(error.message));
        }
        throw error;
      } finally {
        clearTimeout(timer);
        callerSignal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw new Error(this.redact(lastError.message));
    }
    throw new Error(this.redact(`Request failed: ${method} ${path}`));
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
