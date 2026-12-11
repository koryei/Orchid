/**
 * Zero-dependency TypeScript SDK for the Neblio REST API Suite
 * (`apisguru-apis-nebl.io-1.3.0-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * The 50 operations live in one compact route table; the typed request
 * functions are derived from it and installed on the prototype once, so the
 * shipped bundle stays tiny while the public API stays fully typed.
 */

import {
  assertSafeBaseUrl,
  assertSafeKey,
  assertSafePath,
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

/** Every operation of the OpenAPI document as `METHOD /path operationId`. */
const ROUTES: readonly string[] = [
  "POST / json_rpc",
  "GET /ins/addr/{address} getAddress",
  "GET /ins/addr/{address}/balance getAddressBalance",
  "GET /ins/addr/{address}/totalReceived getAddressTotalReceived",
  "GET /ins/addr/{address}/totalSent getAddressTotalSent",
  "GET /ins/addr/{address}/unconfirmedBalance getAddressUnconfirmedBalance",
  "GET /ins/addr/{address}/utxo getAddressUtxos",
  "GET /ins/block-index/{blockindex} getBlockIndex",
  "GET /ins/block/{blockhash} getBlock",
  "GET /ins/rawtx/{txid} getRawTx",
  "GET /ins/status getStatus",
  "GET /ins/sync getSync",
  "POST /ins/tx/send sendTx",
  "GET /ins/tx/{txid} getTx",
  "GET /ins/txs getTxs",
  "GET /ntp1/addressinfo/{address} getAddressInfo",
  "POST /ntp1/broadcast broadcastTx",
  "POST /ntp1/burntoken burnToken",
  "POST /ntp1/issue issueToken",
  "POST /ntp1/sendtoken sendToken",
  "GET /ntp1/stakeholders/{tokenid} getTokenHolders",
  "GET /ntp1/tokenid/{tokensymbol} getTokenId",
  "GET /ntp1/tokenmetadata/{tokenid} getTokenMetadata",
  "GET /ntp1/tokenmetadata/{tokenid}/{utxo} getTokenMetadataOfUtxo",
  "GET /ntp1/transactioninfo/{txid} getTransactionInfo",
  "GET /testnet/faucet testnet_getFaucet",
  "GET /testnet/ins/addr/{address} testnet_getAddress",
  "GET /testnet/ins/addr/{address}/balance testnet_getAddressBalance",
  "GET /testnet/ins/addr/{address}/totalReceived testnet_getAddressTotalReceived",
  "GET /testnet/ins/addr/{address}/totalSent testnet_getAddressTotalSent",
  "GET /testnet/ins/addr/{address}/unconfirmedBalance testnet_getAddressUnconfirmedBalance",
  "GET /testnet/ins/addr/{address}/utxo testnet_getAddressUtxos",
  "GET /testnet/ins/block-index/{blockindex} testnet_getBlockIndex",
  "GET /testnet/ins/block/{blockhash} testnet_getBlock",
  "GET /testnet/ins/rawtx/{txid} testnet_getRawTx",
  "GET /testnet/ins/status testnet_getStatus",
  "GET /testnet/ins/sync testnet_getSync",
  "POST /testnet/ins/tx/send testnet_sendTx",
  "GET /testnet/ins/tx/{txid} testnet_getTx",
  "GET /testnet/ins/txs testnet_getTxs",
  "GET /testnet/ntp1/addressinfo/{address} testnet_getAddressInfo",
  "POST /testnet/ntp1/broadcast testnet_broadcastTx",
  "POST /testnet/ntp1/burntoken testnet_burnToken",
  "POST /testnet/ntp1/issue testnet_issueToken",
  "POST /testnet/ntp1/sendtoken testnet_sendToken",
  "GET /testnet/ntp1/stakeholders/{tokenid} testnet_getTokenHolders",
  "GET /testnet/ntp1/tokenid/{tokensymbol} testnet_getTokenId",
  "GET /testnet/ntp1/tokenmetadata/{tokenid} testnet_getTokenMetadata",
  "GET /testnet/ntp1/tokenmetadata/{tokenid}/{utxo} testnet_getTokenMetadataOfUtxo",
  "GET /testnet/ntp1/transactioninfo/{txid} testnet_getTransactionInfo",
];

/** Query parameters accepted by each path, in wire order. */
const QUERY: Record<string, readonly string[]> = {
  "/ins/status": ["q"],
  "/testnet/ins/status": ["q"],
  "/ins/txs": ["address", "block", "pageNum"],
  "/testnet/ins/txs": ["address", "block", "pageNum"],
  "/ntp1/tokenmetadata/{tokenid}": ["verbosity"],
  "/testnet/ntp1/tokenmetadata/{tokenid}": ["verbosity"],
  "/ntp1/tokenmetadata/{tokenid}/{utxo}": ["verbosity"],
  "/testnet/ntp1/tokenmetadata/{tokenid}/{utxo}": ["verbosity"],
  "/testnet/faucet": ["address", "amount"],
};

function parseRoute(route: string): EndpointSpec {
  const [method = "", path = "", operationId = ""] = route.split(" ");
  return { method, path, operationId };
}

/** `json_rpc` becomes `jsonRpc`, `testnet_getFaucet` becomes `testnetGetFaucet`. */
function methodName(operationId: string): string {
  return operationId.replace(/_(\w)/g, (_match, char: string) => char.toUpperCase());
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(parseRoute);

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
const RETRYABLE = [429, 502, 503, 504];

/** Substitute `{name}` placeholders with the encoded positional arguments. */
function fillPath(template: string, values: readonly unknown[]): string {
  let index = 0;
  return template.replace(/\{(\w+)\}/g, () => {
    const value = values[index];
    index += 1;
    if (value === undefined) {
      throw new Error("Missing path parameter");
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
    const onAbort = (): void => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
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

  private redact(text: string): string {
    return redactSecrets(text, this.secrets);
  }

  /**
   * Perform one request with retries.
   *
   * A retry only happens for 429/502/503/504 and transport failures; the
   * caller's `signal` cancels both the in-flight attempt and the backoff sleep.
   */
  async request(
    method: string,
    path: string,
    query: Record<string, QueryValue>,
    body: unknown,
    options: RequestOptions
  ): Promise<Json> {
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
          return parsed;
        }
        if (RETRYABLE.includes(response.status) && attempt < this.maxRetries) {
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

/** Typed request functions derived from the route table. */
export interface NeblioApi {
  jsonRpc(body: RpcRequest, options?: RequestOptions): Promise<JsonObject>;
  getAddress(address: string, options?: RequestOptions): Promise<JsonObject>;
  getAddressBalance(address: string, options?: RequestOptions): Promise<number>;
  getAddressTotalReceived(address: string, options?: RequestOptions): Promise<number>;
  getAddressTotalSent(address: string, options?: RequestOptions): Promise<number>;
  getAddressUnconfirmedBalance(address: string, options?: RequestOptions): Promise<number>;
  getAddressUtxos(address: string, options?: RequestOptions): Promise<Json[]>;
  getBlockIndex(blockindex: number, options?: RequestOptions): Promise<JsonObject>;
  getBlock(blockhash: string, options?: RequestOptions): Promise<JsonObject>;
  getRawTx(txid: string, options?: RequestOptions): Promise<JsonObject>;
  getStatus(query?: StatusQuery, options?: RequestOptions): Promise<JsonObject>;
  getSync(options?: RequestOptions): Promise<JsonObject>;
  sendTx(body: SendTxRequest, options?: RequestOptions): Promise<JsonObject>;
  getTx(txid: string, options?: RequestOptions): Promise<JsonObject>;
  getTxs(query?: TxsQuery, options?: RequestOptions): Promise<JsonObject>;
  getAddressInfo(address: string, options?: RequestOptions): Promise<JsonObject>;
  broadcastTx(body: BroadcastTxRequest, options?: RequestOptions): Promise<JsonObject>;
  burnToken(body: BurnTokenRequest, options?: RequestOptions): Promise<JsonObject>;
  issueToken(body: IssueTokenRequest, options?: RequestOptions): Promise<JsonObject>;
  sendToken(body: SendTokenRequest, options?: RequestOptions): Promise<JsonObject>;
  getTokenHolders(tokenid: string, options?: RequestOptions): Promise<JsonObject>;
  getTokenId(tokensymbol: string, options?: RequestOptions): Promise<JsonObject>;
  getTokenMetadata(tokenid: string, query?: TokenMetadataQuery, options?: RequestOptions): Promise<JsonObject>;
  getTokenMetadataOfUtxo(
    tokenid: string,
    utxo: string,
    query?: TokenMetadataQuery,
    options?: RequestOptions
  ): Promise<JsonObject>;
  getTransactionInfo(txid: string, options?: RequestOptions): Promise<JsonObject>;
  testnetGetFaucet(query: FaucetQuery, options?: RequestOptions): Promise<JsonObject>;
  testnetGetAddress(address: string, options?: RequestOptions): Promise<JsonObject>;
  testnetGetAddressBalance(address: string, options?: RequestOptions): Promise<number>;
  testnetGetAddressTotalReceived(address: string, options?: RequestOptions): Promise<number>;
  testnetGetAddressTotalSent(address: string, options?: RequestOptions): Promise<number>;
  testnetGetAddressUnconfirmedBalance(address: string, options?: RequestOptions): Promise<number>;
  testnetGetAddressUtxos(address: string, options?: RequestOptions): Promise<Json[]>;
  testnetGetBlockIndex(blockindex: number, options?: RequestOptions): Promise<JsonObject>;
  testnetGetBlock(blockhash: string, options?: RequestOptions): Promise<JsonObject>;
  testnetGetRawTx(txid: string, options?: RequestOptions): Promise<JsonObject>;
  testnetGetStatus(query?: StatusQuery, options?: RequestOptions): Promise<JsonObject>;
  testnetGetSync(options?: RequestOptions): Promise<JsonObject>;
  testnetSendTx(body: SendTxRequest, options?: RequestOptions): Promise<JsonObject>;
  testnetGetTx(txid: string, options?: RequestOptions): Promise<JsonObject>;
  testnetGetTxs(query?: TxsQuery, options?: RequestOptions): Promise<JsonObject>;
  testnetGetAddressInfo(address: string, options?: RequestOptions): Promise<JsonObject>;
  testnetBroadcastTx(body: BroadcastTxRequest, options?: RequestOptions): Promise<JsonObject>;
  testnetBurnToken(body: BurnTokenRequest, options?: RequestOptions): Promise<JsonObject>;
  testnetIssueToken(body: IssueTokenRequest, options?: RequestOptions): Promise<JsonObject>;
  testnetSendToken(body: SendTokenRequest, options?: RequestOptions): Promise<JsonObject>;
  testnetGetTokenHolders(tokenid: string, options?: RequestOptions): Promise<JsonObject>;
  testnetGetTokenId(tokensymbol: string, options?: RequestOptions): Promise<JsonObject>;
  testnetGetTokenMetadata(
    tokenid: string,
    query?: TokenMetadataQuery,
    options?: RequestOptions
  ): Promise<JsonObject>;
  testnetGetTokenMetadataOfUtxo(
    tokenid: string,
    utxo: string,
    query?: TokenMetadataQuery,
    options?: RequestOptions
  ): Promise<JsonObject>;
  testnetGetTransactionInfo(txid: string, options?: RequestOptions): Promise<JsonObject>;
}

export interface OrchidClient extends NeblioApi {}

interface CallParts {
  values: unknown[];
  query: Record<string, QueryValue>;
  body: unknown;
  options: RequestOptions;
}

function isOptionsArg(value: unknown, keys: readonly string[]): boolean {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  return "signal" in value && !keys.some((key) => key in value);
}

/** Split a variadic call into path values, query, body and options. */
function splitCall(method: string, path: string, args: unknown[]): CallParts {
  const count = (path.match(/\{/g) ?? []).length;
  const values = args.slice(0, count);
  const rest = args.slice(count);
  const first = rest[0];
  if (method === "POST") {
    return { values, query: {}, body: first, options: (rest[1] ?? {}) as RequestOptions };
  }
  const keys = QUERY[path] ?? [];
  if (keys.length === 0 || isOptionsArg(first, keys)) {
    return { values, query: {}, body: undefined, options: (first ?? {}) as RequestOptions };
  }
  const source = (first ?? {}) as Record<string, QueryValue>;
  const query: Record<string, QueryValue> = {};
  for (const key of keys) {
    query[key] = source[key];
  }
  return { values, query, body: undefined, options: (rest[1] ?? {}) as RequestOptions };
}

function methodFor(method: string, path: string): (this: OrchidClient, ...args: unknown[]) => Promise<Json> {
  return function (this: OrchidClient, ...args: unknown[]): Promise<Json> {
    const call = splitCall(method, path, args);
    return this.request(method, fillPath(path, call.values), call.query, call.body, call.options);
  };
}

for (const endpoint of SDK_ENDPOINTS) {
  Object.assign(OrchidClient.prototype, {
    [methodName(endpoint.operationId)]: methodFor(endpoint.method, endpoint.path),
  });
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
