/**
 * Zero-dependency TypeScript SDK for the Amazon Managed Blockchain Query API
 * (2023-05-04).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a thin typed wrapper over one shared
 * transport that resolves the OpenAPI path template, query parameters and
 * JSON body described by
 * `specs/valid/apisguru-apis-amazonaws.com-managedblockchain-query-2023-05-04-openapi.json`.
 */
import { appendQuery, fillPath, resolveSameOrigin, type QueryParams } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ManagedBlockchainQueryClient}. */
export interface ManagedBlockchainQueryClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ManagedBlockchainQueryApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ManagedBlockchainQueryApiError";
    this.status = status;
    this.body = body;
  }
}

/** Default AWS region used when none is configured. */
export const DEFAULT_REGION = "us-east-1";
/** Default service endpoint for {@link DEFAULT_REGION}. */
export const DEFAULT_BASE_URL = `https://managedblockchain-query.${DEFAULT_REGION}.amazonaws.com`;

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Blockchain network queried by the service. */
export type QueryNetwork = "ETHEREUM_MAINNET" | "BITCOIN_MAINNET";
/** Wallet or contract address, `[-A-Za-z0-9]{13,74}`. */
export type ChainAddress = string;
/** Unique token identifier, `[a-zA-Z0-9]{1,66}`. */
export type QueryTokenId = string;
/** Transaction hash, `0x`-prefixed or bare 64 hex characters. */
export type QueryTransactionHash = string;
/** Block hash, `0x`-prefixed or bare 64 hex characters. */
export type BlockHash = string;
/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Opaque pagination token. */
export type NextToken = string;
/** Arbitrary string primitive. */
export type StringValue = string;
/** Integer primitive. */
export type Integer = number;
/** Long integer primitive. */
export type Long = number;
/** Status of a transaction. */
export type QueryTransactionStatus = "FINAL" | "FAILED";
/** Kind of transaction event. */
export type QueryTransactionEventType =
  | "ERC20_TRANSFER"
  | "ERC20_MINT"
  | "ERC20_BURN"
  | "ERC20_DEPOSIT"
  | "ERC20_WITHDRAWAL"
  | "ERC721_TRANSFER"
  | "ERC1155_TRANSFER"
  | "BITCOIN_VIN"
  | "BITCOIN_VOUT"
  | "INTERNAL_ETH_TRANSFER"
  | "ETH_TRANSFER";
/** Sort field for transaction listings. */
export type ListTransactionsSortBy = "TRANSACTION_TIMESTAMP";
/** Sort direction. */
export type SortOrder = "ASCENDING" | "DESCENDING";
/** Error category returned by a failed batch item. */
export type ErrorType = "VALIDATION_EXCEPTION" | "RESOURCE_NOT_FOUND_EXCEPTION";

/** Container for time. */
export interface BlockchainInstant {
  time?: Timestamp;
}

/** Identifier for a token, including its blockchain network. */
export interface TokenIdentifier {
  network: QueryNetwork;
  contractAddress?: ChainAddress;
  tokenId?: QueryTokenId;
}

/** Identifier of the owner of a token. */
export interface OwnerIdentifier {
  address: ChainAddress;
}

/** Input for getting a token balance. */
export interface GetTokenBalanceInput {
  tokenIdentifier: TokenIdentifier;
  ownerIdentifier: OwnerIdentifier;
  atBlockchainInstant?: BlockchainInstant;
}

/** One item of a batch token balance request. */
export interface BatchGetTokenBalanceInputItem {
  tokenIdentifier: TokenIdentifier;
  ownerIdentifier: OwnerIdentifier;
  atBlockchainInstant?: BlockchainInstant;
}

/** Request body of BatchGetTokenBalance. */
export interface BatchGetTokenBalanceInput {
  getTokenBalanceInputs?: BatchGetTokenBalanceInputItem[];
}

/** One successful entry of a batch token balance response. */
export interface BatchGetTokenBalanceOutputItem {
  ownerIdentifier?: OwnerIdentifier;
  tokenIdentifier?: TokenIdentifier;
  balance: StringValue;
  atBlockchainInstant: BlockchainInstant;
  lastUpdatedTime?: BlockchainInstant;
}

/** One failed entry of a batch token balance response. */
export interface BatchGetTokenBalanceErrorItem {
  tokenIdentifier?: TokenIdentifier;
  ownerIdentifier?: OwnerIdentifier;
  atBlockchainInstant?: BlockchainInstant;
  errorCode: StringValue;
  errorMessage: StringValue;
  errorType: ErrorType;
}

/** Response body of BatchGetTokenBalance. */
export interface BatchGetTokenBalanceOutput {
  tokenBalances: BatchGetTokenBalanceOutputItem[];
  errors: BatchGetTokenBalanceErrorItem[];
}

/** Request body of GetTokenBalance. */
export interface GetTokenBalanceInputBody {
  tokenIdentifier: TokenIdentifier;
  ownerIdentifier: OwnerIdentifier;
  atBlockchainInstant?: BlockchainInstant;
}

/** Response body of GetTokenBalance. */
export interface GetTokenBalanceOutput {
  ownerIdentifier?: OwnerIdentifier;
  tokenIdentifier?: TokenIdentifier;
  balance: StringValue;
  atBlockchainInstant: BlockchainInstant;
  lastUpdatedTime?: BlockchainInstant;
}

/** Request body of GetTransaction. */
export interface GetTransactionInput {
  transactionHash: QueryTransactionHash;
  network: QueryNetwork;
}

/** A blockchain transaction. */
export interface Transaction {
  network: QueryNetwork;
  blockHash?: BlockHash;
  transactionHash: QueryTransactionHash;
  blockNumber?: StringValue;
  transactionTimestamp: Timestamp;
  transactionIndex: Long;
  numberOfTransactions: Long;
  status: QueryTransactionStatus;
  to: ChainAddress;
  from?: ChainAddress;
  contractAddress?: ChainAddress;
  gasUsed?: StringValue;
  cumulativeGasUsed?: StringValue;
  effectiveGasPrice?: StringValue;
  signatureV?: Integer;
  signatureR?: StringValue;
  signatureS?: StringValue;
  transactionFee?: StringValue;
  transactionId?: StringValue;
}

/** Response body of GetTransaction. */
export interface GetTransactionOutput {
  transaction: Transaction;
}

/** Owner filter for token balance listing. */
export interface OwnerFilter {
  address: ChainAddress;
}

/** Token filter for token balance listing. */
export interface TokenFilter {
  network: QueryNetwork;
  contractAddress?: ChainAddress;
  tokenId?: QueryTokenId;
}

/** Request body of ListTokenBalances. */
export interface ListTokenBalancesInput {
  ownerFilter?: OwnerFilter;
  tokenFilter: TokenFilter;
  nextToken?: NextToken;
  maxResults?: number;
}

/** Balance of one token for one owner. */
export interface TokenBalance {
  ownerIdentifier?: OwnerIdentifier;
  tokenIdentifier?: TokenIdentifier;
  balance: StringValue;
  atBlockchainInstant: BlockchainInstant;
  lastUpdatedTime?: BlockchainInstant;
}

/** Response body of ListTokenBalances. */
export interface ListTokenBalancesOutput {
  tokenBalances: TokenBalance[];
  nextToken?: NextToken;
}

/** Request body of ListTransactionEvents. */
export interface ListTransactionEventsInput {
  transactionHash: QueryTransactionHash;
  network: QueryNetwork;
  nextToken?: NextToken;
  maxResults?: number;
}

/** One event emitted by a transaction. */
export interface TransactionEvent {
  network: QueryNetwork;
  transactionHash: QueryTransactionHash;
  eventType: QueryTransactionEventType;
  from?: ChainAddress;
  to?: ChainAddress;
  value?: StringValue;
  contractAddress?: ChainAddress;
  tokenId?: QueryTokenId;
  transactionId?: StringValue;
  voutIndex?: Integer;
}

/** Response body of ListTransactionEvents. */
export interface ListTransactionEventsOutput {
  events: TransactionEvent[];
  nextToken?: NextToken;
}

/** Sort specification for transaction listings. */
export interface ListTransactionsSort {
  sortBy?: ListTransactionsSortBy;
  sortOrder?: SortOrder;
}

/** Request body of ListTransactions. */
export interface ListTransactionsInput {
  address: ChainAddress;
  network: QueryNetwork;
  fromBlockchainInstant?: BlockchainInstant;
  toBlockchainInstant?: BlockchainInstant;
  sort?: ListTransactionsSort;
  nextToken?: NextToken;
  maxResults?: number;
}

/** One transaction in a listing response. */
export interface TransactionOutputItem {
  transactionHash: QueryTransactionHash;
  network: QueryNetwork;
  transactionTimestamp: Timestamp;
}

/** Response body of ListTransactions. */
export interface ListTransactionsOutput {
  transactions: TransactionOutputItem[];
  nextToken?: NextToken;
}

interface CallOptions {
  pathParams?: Record<string, string | number | boolean | undefined>;
  query?: QueryParams;
  body?: JsonObject;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "POST", path: "/batch-get-token-balance", operationId: "BatchGetTokenBalance" },
  { method: "POST", path: "/get-token-balance", operationId: "GetTokenBalance" },
  { method: "POST", path: "/get-transaction", operationId: "GetTransaction" },
  { method: "POST", path: "/list-token-balances", operationId: "ListTokenBalances" },
  { method: "POST", path: "/list-transaction-events", operationId: "ListTransactionEvents" },
  { method: "POST", path: "/list-transactions", operationId: "ListTransactions" },
];

/** One entry of {@link SDK_ENDPOINTS}. */
export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, baseDelayMs: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return baseDelayMs * (attempt + 1);
}

/**
 * Client for the Amazon Managed Blockchain Query API.
 *
 * Transport concerns (origin locking, timeouts, abort signals, retry with
 * backoff) live in one place so each endpoint method stays a thin, typed
 * wrapper.
 */
export class ManagedBlockchainQueryClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ManagedBlockchainQueryClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (
      config.baseUrl ?? `https://managedblockchain-query.${region}.amazonaws.com`
    ).replace(/\/+$/, "");
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a concrete request path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query ?? {}));
  }

  private async request<T>(
    method: string,
    operationId: string,
    template: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(
      fillPath(template, options.pathParams ?? {}),
      options.query ?? {}
    );
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new ManagedBlockchainQueryApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ManagedBlockchainQueryApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Gets the token balance for a batch of tokens. */
  batchGetTokenBalance(
    input: BatchGetTokenBalanceInput,
    options?: RequestOptions
  ): Promise<BatchGetTokenBalanceOutput> {
    return this.request("POST", "BatchGetTokenBalance", "/batch-get-token-balance", {
      body: { ...input },
      ...options,
    });
  }

  /** Gets the balance of a specific token for a given address. */
  getTokenBalance(
    input: GetTokenBalanceInputBody,
    options?: RequestOptions
  ): Promise<GetTokenBalanceOutput> {
    return this.request("POST", "GetTokenBalance", "/get-token-balance", {
      body: { ...input },
      ...options,
    });
  }

  /** Gets the details of a transaction. */
  getTransaction(
    input: GetTransactionInput,
    options?: RequestOptions
  ): Promise<GetTransactionOutput> {
    return this.request("POST", "GetTransaction", "/get-transaction", {
      body: { ...input },
      ...options,
    });
  }

  /** Lists token balances by owner, contract or token identifier. */
  listTokenBalances(
    input: ListTokenBalancesInput,
    options?: RequestOptions
  ): Promise<ListTokenBalancesOutput> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListTokenBalances", "/list-token-balances", {
      query: { maxResults, nextToken },
      body: { ...body },
      ...options,
    });
  }

  /** Lists the events emitted by a transaction. */
  listTransactionEvents(
    input: ListTransactionEventsInput,
    options?: RequestOptions
  ): Promise<ListTransactionEventsOutput> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListTransactionEvents", "/list-transaction-events", {
      query: { maxResults, nextToken },
      body: { ...body },
      ...options,
    });
  }

  /** Lists the transactions of a wallet address or contract. */
  listTransactions(
    input: ListTransactionsInput,
    options?: RequestOptions
  ): Promise<ListTransactionsOutput> {
    const { maxResults, nextToken, ...body } = input;
    return this.request("POST", "ListTransactions", "/list-transactions", {
      query: { maxResults, nextToken },
      body: { ...body },
      ...options,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(
  config: ManagedBlockchainQueryClientConfig = {}
): ManagedBlockchainQueryClient {
  return new ManagedBlockchainQueryClient(config);
}
