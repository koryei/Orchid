/**
 * Zero-dependency TypeScript SDK for AWS Lake Formation (2017-03-31).
 *
 * Uses only Web Standards: fetch, URL, Headers and AbortController. Lake
 * Formation speaks the AWS JSON protocol: every operation is an HTTP POST
 * whose action is named by the `X-Amz-Target` header. Each operation maps 1:1
 * to an entry of the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-lakeformation-2017-03-31-openapi.json`.
 *
 * The operation surface is table driven: `OPERATION_IDS` is the single source
 * of truth for the endpoint manifest, the client methods (installed lazily in
 * the constructor) and the MCP tool table. That keeps the minified bundle small
 * while preserving 100% endpoint parity.
 */
import { redactSecrets, safeBody } from "./guard";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  requestJson,
  type RetryPolicy,
} from "./transport";
import { appendQuery, resolveSameOrigin, setSafeHeader } from "./url";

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

/** Query parameters accepted by an operation. */
export type QueryParams = Record<string, string | number | boolean | undefined>;

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  query?: QueryParams;
  signal?: AbortSignal;
}

/** A short lived bearer credential plus the instant it stops being valid. */
export interface AuthToken {
  token: string;
  expiresAt: number;
}

/**
 * Supplies credentials for each request. Implementations are expected to
 * refresh lazily; {@link LakeFormationClient} guarantees that concurrent calls
 * share a single in-flight refresh.
 */
export interface TokenProvider {
  getToken(): Promise<AuthToken>;
}

/** Configuration for {@link LakeFormationClient}. */
export interface LakeFormationClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
  tokenProvider?: TokenProvider;
}

/** Error thrown for every non-2xx response from Lake Formation. */
export class LakeFormationApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "LakeFormationApiError";
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const JSON_CONTENT_TYPE = "application/x-amz-json-1.1";
export const TARGET_PREFIX = "AWSLakeFormation";

/** Header carrying the credential returned by a {@link TokenProvider}. */
export const AUTHORIZATION_HEADER = "Authorization";

/** Builds the regional Lake Formation endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://lakeformation.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

/** Operation ids in OpenAPI document order. */
export const OPERATION_IDS = [
  "AddLFTagsToResource",
  "AssumeDecoratedRoleWithSAML",
  "BatchGrantPermissions",
  "BatchRevokePermissions",
  "CancelTransaction",
  "CommitTransaction",
  "CreateDataCellsFilter",
  "CreateLFTag",
  "DeleteDataCellsFilter",
  "DeleteLFTag",
  "DeleteObjectsOnCancel",
  "DeregisterResource",
  "DescribeResource",
  "DescribeTransaction",
  "ExtendTransaction",
  "GetDataCellsFilter",
  "GetDataLakeSettings",
  "GetEffectivePermissionsForPath",
  "GetLFTag",
  "GetQueryState",
  "GetQueryStatistics",
  "GetResourceLFTags",
  "GetTableObjects",
  "GetTemporaryGluePartitionCredentials",
  "GetTemporaryGlueTableCredentials",
  "GetWorkUnitResults",
  "GetWorkUnits",
  "GrantPermissions",
  "ListDataCellsFilter",
  "ListLFTags",
  "ListPermissions",
  "ListResources",
  "ListTableStorageOptimizers",
  "ListTransactions",
  "PutDataLakeSettings",
  "RegisterResource",
  "RemoveLFTagsFromResource",
  "RevokePermissions",
  "SearchDatabasesByLFTags",
  "SearchTablesByLFTags",
  "StartQueryPlanning",
  "StartTransaction",
  "UpdateDataCellsFilter",
  "UpdateLFTag",
  "UpdateResource",
  "UpdateTableObjects",
  "UpdateTableStorageOptimizer",
] as const;

/** An operation id supported by this SDK. */
export type LakeFormationOperation = (typeof OPERATION_IDS)[number];

/** Returns the OpenAPI path for an operation id. */
export function targetPath(operationId: string): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: ReadonlyArray<EndpointSpec> = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: `/${operationId}`,
  operationId,
}));

export type SdkEndpoint = EndpointSpec;

/** Typed response payloads for the operations whose fields callers read. */
interface Responses {
  GetDataLakeSettings: {
    DataLakeSettings?: { DataLakeAdmins?: Array<{ DataLakePrincipalIdentifier?: string }> };
  };
  GetTableObjects: { NextToken?: string };
  StartTransaction: { TransactionId?: string };
  CommitTransaction: { TransactionStatus?: string };
  GetTemporaryGlueTableCredentials: { AccessKeyId?: string; Expiration?: string };
  GetWorkUnits: { QueryId: string; WorkUnitRanges: unknown[] };
  GetQueryState: { State: string };
}

/** Resolved response type of one operation. */
export type OperationResponse<K extends LakeFormationOperation> = K extends keyof Responses
  ? Responses[K]
  : JsonObject;

/** Signature of one generated client method. */
export type SdkCall<K extends LakeFormationOperation> = (
  input?: JsonObject,
  options?: RequestOptions
) => Promise<OperationResponse<K>>;

/** The generated client method surface, keyed by lower-cased operation id. */
export type LakeFormationApi = {
  [K in LakeFormationOperation as Uncapitalize<K>]: SdkCall<K>;
};

/** The SDK client: transport members plus one method per operation. */
export interface LakeFormationClient extends LakeFormationApi {}

type SdkMethod = (input?: JsonObject, options?: RequestOptions) => Promise<JsonObject>;

/**
 * Client for the AWS Lake Formation API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in
 * {@link requestJson}; every endpoint method is installed from
 * {@link OPERATION_IDS}; credential refresh is single-flight. Request bodies go
 * through {@link safeBody} and headers through {@link setSafeHeader}, so
 * prototype pollution, oversized payloads and CRLF injection are refused
 * before anything reaches the network.
 */
export class LakeFormationClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly tokenProvider: TokenProvider | undefined;
  private pendingToken: Promise<AuthToken> | null = null;
  private cachedToken: AuthToken | null = null;

  constructor(config: LakeFormationClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? regionEndpoint(config.region ?? DEFAULT_REGION)).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = config.maxRetries ?? DEFAULT_MAX_RETRIES;
    this.signal = config.signal;
    this.tokenProvider = config.tokenProvider;
    const methods = this as unknown as Record<string, SdkMethod>;
    for (const operationId of OPERATION_IDS) {
      const first = operationId.charAt(0).toLowerCase();
      methods[first + operationId.slice(1)] = (input, options) =>
        this.invoke(operationId, input ?? {}, options);
    }
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    const withQuery = query === undefined ? path : appendQuery(path, query);
    return resolveSameOrigin(this.baseUrl, withQuery);
  }

  /**
   * Returns a valid credential, refreshing at most once for any number of
   * concurrent callers and never caching a rejected refresh.
   */
  getToken(): Promise<AuthToken> {
    const cached = this.cachedToken;
    if (cached !== null && cached.expiresAt > Date.now()) {
      return Promise.resolve(cached);
    }
    if (this.pendingToken !== null) {
      return this.pendingToken;
    }
    const provider = this.tokenProvider;
    if (provider === undefined) {
      return Promise.reject(new Error("No token provider configured"));
    }
    const pending = provider.getToken().then(
      (token) => {
        this.pendingToken = null;
        this.cachedToken = token;
        return token;
      },
      (error: unknown) => {
        this.pendingToken = null;
        throw error;
      }
    );
    this.pendingToken = pending;
    return pending;
  }

  private async invoke(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(`/${operationId}`, options?.query);
    const sanitized = safeBody(body);
    const payload = JSON.stringify(sanitized);
    const headers = new Headers();
    for (const [key, value] of Object.entries(this.defaultHeaders)) {
      setSafeHeader(headers, key, value);
    }
    setSafeHeader(headers, "Content-Type", JSON_CONTENT_TYPE);
    setSafeHeader(headers, "X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
    if (this.tokenProvider !== undefined) {
      const token = await this.getToken();
      setSafeHeader(headers, AUTHORIZATION_HEADER, token.token);
    }
    for (const [key, value] of Object.entries(options?.headers ?? {})) {
      setSafeHeader(headers, key, value);
    }
    const policy: RetryPolicy = {
      fetchImpl: this.fetchImpl,
      maxRetries: this.maxRetries,
      timeoutMs: this.timeoutMs,
      signal: options?.signal ?? this.signal,
      makeError: (status, parsed) =>
        new LakeFormationApiError(redactSecrets(`HTTP ${status} for ${operationId}`), status, parsed),
    };
    const parsed = await requestJson(url, headers, payload, policy);
    return parsed as JsonObject;
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: LakeFormationClientConfig = {}): LakeFormationClient {
  return new LakeFormationClient(config);
}
