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
import { appendQuery, resolveSameOrigin } from "./url";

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

/** Configuration for {@link LakeFormationClient}. */
export interface LakeFormationClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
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

/** Builds the regional Lake Formation endpoint URL. */
export function regionEndpoint(region: string = DEFAULT_REGION): string {
  return `https://lakeformation.${region}.amazonaws.com`;
}

export const DEFAULT_BASE_URL = regionEndpoint();

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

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

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for the AWS Lake Formation API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place; every endpoint method is installed from {@link OPERATION_IDS}.
 */
export class LakeFormationClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: LakeFormationClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? regionEndpoint(config.region ?? DEFAULT_REGION)).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    const methods = this as unknown as Record<
      string,
      (input?: JsonObject, options?: RequestOptions) => Promise<JsonObject>
    >;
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

  private async invoke(
    operationId: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const url = this.buildUrl(`/${operationId}`, options?.query);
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
        headers.set("Content-Type", JSON_CONTENT_TYPE);
        headers.set("X-Amz-Target", `${TARGET_PREFIX}.${operationId}`);
        for (const [key, value] of Object.entries(options?.headers ?? {})) {
          headers.set(key, value);
        }
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers,
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return (parsed ?? {}) as JsonObject;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new LakeFormationApiError(
          `HTTP ${response.status} for ${operationId}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof LakeFormationApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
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
}

/** Creates a client with the given configuration. */
export function createClient(config: LakeFormationClientConfig = {}): LakeFormationClient {
  return new LakeFormationClient(config);
}
