/**
 * Zero-dependency TypeScript SDK for the Amazon QLDB Session data plane
 * (2019-07-11).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. The single
 * OpenAPI operation is a JSON POST whose path selects the operation through the
 * `X-Amz-Target` header, matching the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-qldb-session-2019-07-11-openapi.json`.
 */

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

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link QldbSessionClient}. */
export interface QldbSessionClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class QldbSessionApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "QldbSessionApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";

/** AWS partition suffix for a region (`amazonaws.com` or `amazonaws.com.cn`). */
export function endpointSuffix(region: string): string {
  return region.startsWith("cn-") ? "amazonaws.com.cn" : "amazonaws.com";
}

/** Service endpoint for a region. */
export function endpointForRegion(region: string = DEFAULT_REGION): string {
  return `https://session.qldb.${region}.${endpointSuffix(region)}`;
}

export const DEFAULT_BASE_URL = endpointForRegion(DEFAULT_REGION);

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

const FOREIGN_ORIGIN = "Refusing to send a request to a foreign origin";

/**
 * Resolves `path` against `baseUrl`, refusing protocol-relative, absolute or
 * backslash-smuggled paths that would escape the base origin (SSRF guard).
 */
export function resolveSameOrigin(baseUrl: string, path: string): string {
  const base = new URL(baseUrl);
  const relative = path.startsWith("/") ? path : `/${path}`;
  if (relative.startsWith("//") || relative.includes("\\")) {
    throw new Error(FOREIGN_ORIGIN);
  }
  const url = new URL(`${base.origin}${relative}`);
  if (url.origin !== base.origin || url.protocol !== base.protocol) {
    throw new Error(FOREIGN_ORIGIN);
  }
  return url.toString();
}

/** Transaction identifier: exactly 22 base-62 style characters. */
export type TransactionId = string;
/** Digest of the committed transaction, computed by the client. */
export type CommitDigest = string;
/** Amazon Ion binary payload, base64 encoded. */
export type IonBinary = string;
/** Amazon Ion plaintext payload. */
export type IonText = string;
/** Ledger name, 1 to 32 characters. */
export type LedgerName = string;
/** Opaque page token returned by QLDB. */
export type PageToken = string;
/** Opaque session token returned by StartSession. */
export type SessionToken = string;
/** Statement text, 1 to 100000 characters. */
export type Statement = string;
/** Server-side processing time in milliseconds. */
export type ProcessingTimeMilliseconds = number;
/** Number of read I/O requests a command made. */
export type ReadIOs = number;
/** Number of write I/O requests a command made. */
export type WriteIOs = number;

/** A structure that can contain a value in multiple encoding formats. */
export interface ValueHolder {
  IonBinary?: IonBinary;
  IonText?: IonText;
}

/** List of value holders, one per statement parameter or result column. */
export type ValueHolders = ValueHolder[];

/** Parameters bound to a parameterized statement. */
export type StatementParameters = ValueHolder[];

/** Contains server-side performance information for a command. */
export interface TimingInformation {
  ProcessingTimeMilliseconds?: ProcessingTimeMilliseconds;
}

/** Contains I/O usage metrics for a command that was invoked. */
export interface IOUsage {
  ReadIOs?: ReadIOs;
  WriteIOs?: WriteIOs;
}

/** Contains details of a fetched page. */
export interface Page {
  Values?: ValueHolders;
  NextPageToken?: PageToken;
}

/** Specifies a request to start a new session. */
export interface StartSessionRequest {
  LedgerName: LedgerName;
}

/** Contains the details of the started session. */
export interface StartSessionResult {
  SessionToken?: SessionToken;
  TimingInformation?: TimingInformation;
}

/** Specifies a request to start a transaction. */
export interface StartTransactionRequest {}

/** Contains the details of the started transaction. */
export interface StartTransactionResult {
  TransactionId?: TransactionId;
  TimingInformation?: TimingInformation;
}

/** Specifies a request to end the session. */
export interface EndSessionRequest {}

/** Contains the details of the ended session. */
export interface EndSessionResult {
  TimingInformation?: TimingInformation;
}

/** Contains the details of the transaction to commit. */
export interface CommitTransactionRequest {
  TransactionId: TransactionId;
  CommitDigest: CommitDigest;
}

/** Contains the details of the committed transaction. */
export interface CommitTransactionResult {
  TransactionId?: TransactionId;
  CommitDigest?: CommitDigest;
  TimingInformation?: TimingInformation;
  ConsumedIOs?: IOUsage;
}

/** Contains the details of the transaction to abort. */
export interface AbortTransactionRequest {}

/** Contains the details of the aborted transaction. */
export interface AbortTransactionResult {
  TimingInformation?: TimingInformation;
}

/** Specifies a request to execute a statement. */
export interface ExecuteStatementRequest {
  TransactionId: TransactionId;
  Statement: Statement;
  Parameters?: StatementParameters;
}

/** Contains the details of the executed statement. */
export interface ExecuteStatementResult {
  FirstPage?: Page;
  TimingInformation?: TimingInformation;
  ConsumedIOs?: IOUsage;
}

/** Specifies the details of the page to be fetched. */
export interface FetchPageRequest {
  TransactionId: TransactionId;
  NextPageToken: PageToken;
}

/** Contains the page that was fetched. */
export interface FetchPageResult {
  Page?: Page;
  TimingInformation?: TimingInformation;
  ConsumedIOs?: IOUsage;
}

/** Parameters for the SendCommand operation. */
export interface SendCommandRequest extends JsonObject {
  SessionToken?: SessionToken;
  StartSession?: StartSessionRequest;
  StartTransaction?: StartTransactionRequest;
  EndSession?: EndSessionRequest;
  CommitTransaction?: CommitTransactionRequest;
  AbortTransaction?: AbortTransactionRequest;
  ExecuteStatement?: ExecuteStatementRequest;
  FetchPage?: FetchPageRequest;
}

/** Results returned by the SendCommand operation. */
export interface SendCommandResult extends JsonObject {
  StartSession?: StartSessionResult;
  StartTransaction?: StartTransactionResult;
  EndSession?: EndSessionResult;
  CommitTransaction?: CommitTransactionResult;
  AbortTransaction?: AbortTransactionResult;
  ExecuteStatement?: ExecuteStatementResult;
  FetchPage?: FetchPageResult;
}

/** Documented 4xx/5xx error payloads returned by SendCommand. */
export interface QldbErrorBody extends JsonObject {
  Message?: string;
  __type?: string;
}

/** Wire path split into the HTTP request path and the `X-Amz-Target` value. */
export interface TargetPath {
  readonly requestPath: string;
  readonly target?: string;
}

const TARGET_PREFIX = "X-Amz-Target=";

/**
 * Splits an OpenAPI JSON-RPC style path such as
 * `/#X-Amz-Target=QLDBSession.SendCommand` into the path sent on the wire plus
 * the value of the `X-Amz-Target` header.
 */
export function splitTarget(path: string): TargetPath {
  const hashAt = path.indexOf("#");
  if (hashAt < 0) {
    return { requestPath: path };
  }
  const fragment = path.slice(hashAt + 1);
  if (!fragment.startsWith(TARGET_PREFIX)) {
    return { requestPath: path };
  }
  const head = path.slice(0, hashAt);
  return {
    requestPath: head.length === 0 ? "/" : head,
    target: fragment.slice(TARGET_PREFIX.length),
  };
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  {
    method: "POST",
    path: "/#X-Amz-Target=QLDBSession.SendCommand",
    operationId: "SendCommand",
  },
] as const;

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
 * Client for the Amazon QLDB Session data plane.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so the endpoint method stays a thin, typed wrapper.
 */
export class QldbSessionClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: QldbSessionClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? endpointForRegion(region)).replace(/\/+$/, "");
    this.defaultHeaders = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...config.headers,
    };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** URL actually used on the wire for an endpoint (target header removed). */
  requestUrl(path: string): string {
    return this.buildUrl(splitTarget(path).requestPath);
  }

  private async request<T>(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<T> {
    const { requestPath, target } = splitTarget(path);
    const url = this.buildUrl(requestPath);
    const payload = JSON.stringify(body);
    const external = options?.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const headers = new Headers(this.defaultHeaders);
        headers.set("X-Amz-Target", target ?? operationId);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, 50, response.headers.get("Retry-After")));
          continue;
        }
        throw new QldbSessionApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof QldbSessionApiError) {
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

  /**
   * Sends one command to an Amazon QLDB ledger.
   *
   * A session starts with `StartSession`, then each transaction is a sequence
   * of `StartTransaction`, `ExecuteStatement`/`FetchPage` and finally
   * `CommitTransaction` or `AbortTransaction`, closed by `EndSession`.
   */
  sendCommand(
    body: SendCommandRequest,
    options?: RequestOptions
  ): Promise<SendCommandResult> {
    return this.request<SendCommandResult>(
      "SendCommand",
      SDK_ENDPOINTS[0].path,
      body,
      options
    );
  }

  /** Starts a session against a ledger and returns its session token. */
  startSession(ledgerName: LedgerName, options?: RequestOptions): Promise<SendCommandResult> {
    return this.sendCommand({ StartSession: { LedgerName: ledgerName } }, options);
  }

  /** Starts a transaction inside the current session. */
  startTransaction(sessionToken: SessionToken, options?: RequestOptions): Promise<SendCommandResult> {
    return this.sendCommand(
      { SessionToken: sessionToken, StartTransaction: {} },
      options
    );
  }

  /** Executes a statement inside the given transaction. */
  executeStatement(
    sessionToken: SessionToken,
    transactionId: TransactionId,
    statement: Statement,
    parameters?: StatementParameters,
    options?: RequestOptions
  ): Promise<SendCommandResult> {
    return this.sendCommand(
      {
        SessionToken: sessionToken,
        ExecuteStatement: {
          TransactionId: transactionId,
          Statement: statement,
          ...(parameters === undefined ? {} : { Parameters: parameters }),
        },
      },
      options
    );
  }

  /** Fetches the next page of a statement result. */
  fetchPage(
    sessionToken: SessionToken,
    transactionId: TransactionId,
    nextPageToken: PageToken,
    options?: RequestOptions
  ): Promise<SendCommandResult> {
    return this.sendCommand(
      {
        SessionToken: sessionToken,
        FetchPage: { TransactionId: transactionId, NextPageToken: nextPageToken },
      },
      options
    );
  }

  /** Commits a transaction with the client-computed commit digest. */
  commitTransaction(
    sessionToken: SessionToken,
    transactionId: TransactionId,
    commitDigest: CommitDigest,
    options?: RequestOptions
  ): Promise<SendCommandResult> {
    return this.sendCommand(
      {
        SessionToken: sessionToken,
        CommitTransaction: { TransactionId: transactionId, CommitDigest: commitDigest },
      },
      options
    );
  }

  /** Aborts a transaction inside the current session. */
  abortTransaction(
    sessionToken: SessionToken,
    options?: RequestOptions
  ): Promise<SendCommandResult> {
    return this.sendCommand(
      { SessionToken: sessionToken, AbortTransaction: {} },
      options
    );
  }

  /** Ends the current session. */
  endSession(sessionToken: SessionToken, options?: RequestOptions): Promise<SendCommandResult> {
    return this.sendCommand({ SessionToken: sessionToken, EndSession: {} }, options);
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: QldbSessionClientConfig = {}): QldbSessionClient {
  return new QldbSessionClient(config);
}
