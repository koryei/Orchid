/**
 * Zero-dependency TypeScript SDK for Amazon Redshift Serverless (2021-04-21).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is a JSON POST whose path selects the
 * operation through the `X-Amz-Target` header, matching the OpenAPI document
 * at `specs/valid/apisguru-apis-amazonaws.com-redshift-serverless-2021-04-21-openapi.json`.
 *
 * The operation surface is table-driven: {@link OPERATION_IDS} is the single
 * registry and every client method is installed from it, which keeps the
 * minified bundle tiny while preserving one typed method per operation.
 */
import {
  RETRYABLE_STATUS,
  appendQuery,
  backoffMs,
  parseBody,
  queryOf,
  resolveSameOrigin,
  sleep,
} from "./transport";
import { assertSafeHeader, errorDetail, sanitizeObject } from "./sanitize";
import type { ApiResult, JsonObject, QueryParams } from "./types";

export type * from "./types";
export { appendQuery, resolveSameOrigin } from "./transport";
export { InvalidInputError } from "./sanitize";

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

/** Configuration for {@link RedshiftServerlessClient}. */
export interface ClientConfig extends RequestOptions {
  baseUrl?: string;
  region?: string;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
}

/** Error thrown for every non-2xx response. */
export class RedshiftServerlessApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "RedshiftServerlessApiError";
    this.status = status;
    this.body = body;
  }
}

export const SERVICE_TARGET = "RedshiftServerless";
export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://redshift-serverless.${DEFAULT_REGION}.amazonaws.com`;

/** Every operation identifier declared by the OpenAPI document. */
export type OperationId =
  | "ConvertRecoveryPointToSnapshot"
  | "CreateEndpointAccess"
  | "CreateNamespace"
  | "CreateSnapshot"
  | "CreateUsageLimit"
  | "CreateWorkgroup"
  | "DeleteEndpointAccess"
  | "DeleteNamespace"
  | "DeleteResourcePolicy"
  | "DeleteSnapshot"
  | "DeleteUsageLimit"
  | "DeleteWorkgroup"
  | "GetCredentials"
  | "GetEndpointAccess"
  | "GetNamespace"
  | "GetRecoveryPoint"
  | "GetResourcePolicy"
  | "GetSnapshot"
  | "GetTableRestoreStatus"
  | "GetUsageLimit"
  | "GetWorkgroup"
  | "ListEndpointAccess"
  | "ListNamespaces"
  | "ListRecoveryPoints"
  | "ListSnapshots"
  | "ListTableRestoreStatus"
  | "ListTagsForResource"
  | "ListUsageLimits"
  | "ListWorkgroups"
  | "PutResourcePolicy"
  | "RestoreFromRecoveryPoint"
  | "RestoreFromSnapshot"
  | "RestoreTableFromSnapshot"
  | "TagResource"
  | "UntagResource"
  | "UpdateEndpointAccess"
  | "UpdateNamespace"
  | "UpdateSnapshot"
  | "UpdateUsageLimit"
  | "UpdateWorkgroup";

/**
 * The compact operation registry.
 *
 * One space-separated string is cheaper than an array literal, both in source
 * and after minification, and it is the only place operation names live.
 */
const OPERATION_TABLE =
  "ConvertRecoveryPointToSnapshot CreateEndpointAccess CreateNamespace CreateSnapshot CreateUsageLimit CreateWorkgroup DeleteEndpointAccess DeleteNamespace DeleteResourcePolicy DeleteSnapshot DeleteUsageLimit DeleteWorkgroup GetCredentials GetEndpointAccess GetNamespace GetRecoveryPoint GetResourcePolicy GetSnapshot GetTableRestoreStatus GetUsageLimit GetWorkgroup ListEndpointAccess ListNamespaces ListRecoveryPoints ListSnapshots ListTableRestoreStatus ListTagsForResource ListUsageLimits ListWorkgroups PutResourcePolicy RestoreFromRecoveryPoint RestoreFromSnapshot RestoreTableFromSnapshot TagResource UntagResource UpdateEndpointAccess UpdateNamespace UpdateSnapshot UpdateUsageLimit UpdateWorkgroup";

/** Every operation identifier, in OpenAPI document order. */
export const OPERATION_IDS = OPERATION_TABLE.split(" ") as OperationId[];

/** The request path that selects `operationId` on the wire. */
export function endpointPath(operationId: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET}.${operationId}`;
}

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: EndpointSpec[] = OPERATION_IDS.map((operationId) => ({
  method: "POST",
  path: endpointPath(operationId),
  operationId,
}));

/** Signature shared by every generated operation method. */
export type OperationMethod = (body?: JsonObject, options?: RequestOptions) => Promise<ApiResult>;

/** The generated method surface, one camelCase method per operation. */
export type Operations = {
  [K in OperationId as Uncapitalize<K>]: OperationMethod;
};

/** Merges `extra` into `base`, refusing CRLF and malformed header names. */
function mergeHeaders(
  base: Record<string, string>,
  extra?: Record<string, string>
): Record<string, string> {
  const merged: Record<string, string> = { ...base };
  for (const [name, value] of Object.entries(extra ?? {})) {
    assertSafeHeader(name, value);
    merged[name] = value;
  }
  return merged;
}

/**
 * Client for Amazon Redshift Serverless.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, input
 * hardening) live in one place so each endpoint method stays a thin, typed
 * wrapper installed from {@link OPERATION_IDS}.
 */
export class RedshiftServerlessClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://redshift-serverless.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = mergeHeaders(
      { "Content-Type": "application/json", Accept: "application/json" },
      config.headers
    );
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string, query?: QueryParams): string {
    return resolveSameOrigin(this.baseUrl, appendQuery(path, query));
  }

  /** Sends one operation request, retrying transient failures. */
  async request(
    operationId: OperationId,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResult> {
    const safeBody = sanitizeObject(body);
    const url = this.buildUrl(endpointPath(operationId), queryOf(safeBody));
    const payload = JSON.stringify(safeBody);
    const headerEntries = Object.entries(
      mergeHeaders(
        { ...this.defaultHeaders, "X-Amz-Target": `${SERVICE_TARGET}.${operationId}` },
        options?.headers
      )
    );
    const external = options?.signal ?? this.signal;

    for (let attempt = 0; ; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      try {
        const response = await this.fetchImpl(url, {
          method: "POST",
          headers: new Headers(headerEntries),
          body: payload,
          signal: controller.signal,
        });
        const parsed = parseBody(await response.text());
        if (response.ok) {
          return parsed as ApiResult;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        const detail = errorDetail(parsed);
        throw new RedshiftServerlessApiError(
          `HTTP ${response.status} for ${operationId}${detail === "" ? "" : `: ${detail}`}`,
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof RedshiftServerlessApiError || attempt >= this.maxRetries) {
          throw error;
        }
        await sleep(backoffMs(attempt, null));
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
  }
}

/** The generated operation methods of {@link RedshiftServerlessClient}. */
export interface RedshiftServerlessClient extends Operations {}

for (const operationId of OPERATION_IDS) {
  const method = operationId.charAt(0).toLowerCase() + operationId.slice(1);
  Object.defineProperty(RedshiftServerlessClient.prototype, method, {
    value: function (
      this: RedshiftServerlessClient,
      body: JsonObject = {},
      options?: RequestOptions
    ): Promise<ApiResult> {
      return this.request(operationId, body, options);
    },
    writable: true,
    configurable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: ClientConfig = {}): RedshiftServerlessClient {
  return new RedshiftServerlessClient(config);
}
