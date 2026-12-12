/**
 * Client and per-operation methods of the Amazon Lookout for Equipment SDK.
 *
 * The manifest is turned into one camelCased method per operation, so the
 * transport, the retry policy and the origin lock stay generic.
 */
import { assertSafeBaseUrl, assertSafeHeader, SingleFlightToken } from "./security";
import { appendQuery, resolveSameOrigin } from "./url";
import {
  sendJsonRequest,
  type ApiResponse,
  type AwsJsonServiceConfig,
  type EndpointRow,
  type JsonObject,
  type LookoutEquipmentClientConfig,
  type RequestOptions,
} from "./client-core";

/** camelCase method name of an operation id. */
export function methodName(operationId: string): string {
  return operationId.charAt(0).toLowerCase() + operationId.slice(1);
}

/** Operation methods of a manifest, keyed by camelCased operation id. */
export type ManifestMethods<Rows extends readonly EndpointRow[]> = {
  [K in Rows[number]["operationId"] as Uncapitalize<K>]: (
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<ApiResponse>;
};

/** Pagination fields forwarded into the query string of a list operation. */
export type PagingKeys = readonly string[];

/**
 * Client for one AWS JSON API.
 *
 * Transport concerns (origin locking, header validation, timeouts, abort
 * signals, retry with backoff) live in the shared request function so each
 * endpoint method stays a thin, typed wrapper over the manifest.
 */
export class TableJsonClient {
  readonly baseUrl: string;
  private readonly targetPrefix: string;
  private readonly defaultHeaders: ReadonlyArray<readonly [string, string]>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;
  private readonly token: SingleFlightToken | null;

  constructor(service: AwsJsonServiceConfig, config: LookoutEquipmentClientConfig = {}) {
    const region = config.region ?? service.region;
    const rawBase = config.baseUrl ?? service.endpointHost(region);
    this.baseUrl = assertSafeBaseUrl(rawBase.replace(/\/+$/, "")).origin;
    this.targetPrefix = service.targetPrefix;
    const headers: Array<readonly [string, string]> = [
      ["Content-Type", "application/json"],
      ["Accept", "application/json"],
    ];
    for (const [name, value] of Object.entries(config.headers ?? {})) {
      assertSafeHeader(name, value);
      headers.push([name, value]);
    }
    this.defaultHeaders = headers;
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
    this.token =
      config.tokenProvider === undefined ? null : new SingleFlightToken(config.tokenProvider);
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  /** Runs one operation of the manifest and decodes its JSON response. */
  call(
    operationId: string,
    path: string,
    body: JsonObject,
    options?: RequestOptions
  ): Promise<ApiResponse> {
    return sendJsonRequest(
      {
        baseUrl: this.baseUrl,
        headers: this.defaultHeaders,
        fetchImpl: this.fetchImpl,
        policy: { maxRetries: this.maxRetries, timeoutMs: this.timeoutMs },
        signal: this.signal,
        token: this.token,
      },
      this.targetPrefix,
      operationId,
      path,
      body,
      options
    ) as Promise<ApiResponse>;
  }
}

/**
 * Installs one method per manifest row on `client`. List operations append
 * their pagination fields to the query string, keeping them out of the body.
 */
export function attachManifestMethods<Rows extends readonly EndpointRow[]>(
  client: TableJsonClient,
  rows: Rows,
  pagingKeys: PagingKeys,
  pagingOperations: ReadonlySet<string>
): ManifestMethods<Rows> {
  const methods: Record<string, unknown> = {};
  for (const row of rows) {
    methods[methodName(row.operationId)] = (
      body: JsonObject = {},
      options?: RequestOptions
    ): Promise<ApiResponse> => {
      let path = row.path;
      if (pagingOperations.has(row.operationId)) {
        const query: Record<string, string | number | undefined> = {};
        for (const key of pagingKeys) {
          const value = body[key];
          if (typeof value === "string" || typeof value === "number") {
            query[key] = value;
          }
        }
        path = appendQuery(path, query);
      }
      return client.call(row.operationId, path, body, options);
    };
  }
  return methods as ManifestMethods<Rows>;
}
