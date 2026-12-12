/**
 * Zero-dependency TypeScript SDK for the Amazon CloudFront API (2019-03-26).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation is one row of the endpoint table in
 * `@factory/core`, and one generic request engine drives them all, so the
 * client stays small while covering the whole documented surface.
 *
 * Hardening: paths are pinned to the configured origin, path parameters are
 * traversal-checked, headers are CRLF-checked, JSON payloads are scanned for
 * prototype-pollution keys and unbounded nesting, response bodies are size
 * capped, error messages are redacted, and concurrent token refreshes are
 * single-flighted.
 */
import {
  ENDPOINTS,
  OPERATIONS,
  type OperationId,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/table";
import {
  methodName,
  planRequest,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/dispatch";
import { normalizeCall } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/normalize";
import {
  assertSafeHeader,
  assertSafeJson,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/hardening";
import {
  SharedTokenSource,
  sendRequest,
  type TransportConfig,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/transport";
import { resolveSameOrigin } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/url";
import type { JsonObject, RequestOptions, TokenProvider } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/types";

export { CloudFrontApiError } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/transport";
export {
  appendQuery,
  assertSafePathValue,
  expandPath,
  resolveSameOrigin,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/url";
export {
  assertSafeHeader,
  assertSafeJson,
  checkSafeJson,
  redactSecrets,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/hardening";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/table";
export type {
  EndpointSpec,
  JsonObject,
  RequestOptions,
  TokenProvider,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-cloudfront-2019-03-26-openapi/types";

export const DEFAULT_BASE_URL = "https://cloudfront.amazonaws.com";
export const API_VERSION = "2019-03-26";

/** Configuration for {@link CloudFrontClient}. */
export interface CloudFrontClientConfig {
  baseUrl?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  maxBodyBytes?: number;
  tokenProvider?: TokenProvider;
  signal?: AbortSignal;
}

/** A JSON payload or transport options, accepted as an operation's tail argument. */
export type OperationArguments = JsonObject & RequestOptions;

/** Drops the API version suffix from an operation id. */
type Versionless<S extends string> = S extends `${infer Head}2019_03_26` ? Head : S;

/** Typed operation methods, one per row of the endpoint table. */
export type CloudFrontOperations = {
  [K in OperationId as Uncapitalize<Versionless<K>>]: (
    input?: JsonObject,
    bodyOrOptions?: OperationArguments,
    options?: RequestOptions
  ) => Promise<JsonObject>;
};

/**
 * Client for the Amazon CloudFront API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in
 * `@factory/core`, so each operation method is a thin wrapper around
 * {@link CloudFrontClient.call}.
 */
export class CloudFrontClient {
  private readonly transport: TransportConfig;

  constructor(config: CloudFrontClientConfig = {}) {
    const baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
    const headers: Record<string, string> = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(headers)) {
      assertSafeHeader(name, value);
    }
    const provider = config.tokenProvider;
    const tokens = provider === undefined ? undefined : new SharedTokenSource(provider);
    this.transport = {
      baseUrl,
      headers,
      fetch: config.fetch ?? globalThis.fetch,
      timeoutMs: config.timeoutMs ?? 15_000,
      maxRetries: config.maxRetries ?? 2,
      maxBodyBytes: config.maxBodyBytes ?? 8 * 1024 * 1024,
      signal: config.signal,
      authHeader: tokens === undefined ? undefined : () => tokens.header(),
    };
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.transport.baseUrl, path);
  }

  /**
   * Sends one operation from an already flat input object.
   *
   * Path, query and header problems throw synchronously, before any promise
   * exists; payload and network problems reject.
   */
  invoke(operationId: string, input: JsonObject = {}, options: RequestOptions = {}): Promise<JsonObject> {
    const spec = OPERATIONS.get(operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const planned = planRequest(spec, input);
    const url = this.buildUrl(planned.path);
    const extra = options.headers ?? {};
    for (const [name, value] of Object.entries(extra)) {
      assertSafeHeader(name, value);
    }
    const headers = { ...planned.headers, ...extra };
    return (async (): Promise<JsonObject> => {
      if (planned.body !== undefined) {
        assertSafeJson(planned.body, "request body");
      }
      return sendRequest<JsonObject>(this.transport, operationId, planned.method, url, planned.body, {
        signal: options.signal,
        headers,
      });
    })();
  }

  /** Sends one operation using the documented `(params, body, options)` call shape. */
  call(
    operationId: string,
    input: JsonObject = {},
    bodyOrOptions?: OperationArguments,
    options?: RequestOptions
  ): Promise<JsonObject> {
    const spec = OPERATIONS.get(operationId);
    if (spec === undefined) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    const normalized = normalizeCall(spec, input, bodyOrOptions, options);
    return this.invoke(operationId, normalized.input, normalized.options);
  }
}

/** {@link CloudFrontClient} plus one typed method per documented operation. */
export interface CloudFrontClient extends CloudFrontOperations {}

for (const [, , operationId] of ENDPOINTS) {
  Object.defineProperty(CloudFrontClient.prototype, methodName(operationId), {
    value: function (
      this: CloudFrontClient,
      input?: JsonObject,
      bodyOrOptions?: OperationArguments,
      options?: RequestOptions
    ): Promise<JsonObject> {
      return this.call(operationId, input, bodyOrOptions, options);
    },
    configurable: true,
    writable: true,
  });
}

/** Creates a client with the given configuration. */
export function createClient(config: CloudFrontClientConfig = {}): CloudFrontClient {
  return new CloudFrontClient(config);
}

let sharedClient: CloudFrontClient | null = null;

/** Lazily created default client used when an MCP handler gets no explicit one. */
export function getSharedClient(): CloudFrontClient {
  if (sharedClient === null) {
    sharedClient = new CloudFrontClient();
  }
  return sharedClient;
}
