/**
 * Generic table-driven client of the CloudFront SDK.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff, token
 * single-flight) live in {@link sendRequest}; this class only turns one
 * operation of the table plus its parameter values into a request.
 */
import { buildOperationHeaders, buildOperationPath } from "./dispatch";
import { assertSafeHeader, assertSafeJson } from "./hardening";
import { SharedTokenSource, sendRequest, type TransportConfig } from "./transport";
import type {
  CallRequest,
  CloudFrontClientConfig,
  JsonObject,
  OperationSpec,
  RequestOptions,
} from "./types";
import { resolveSameOrigin } from "./url";

/** Package-specific defaults of one client. */
export interface ClientDefaults {
  readonly baseUrl: string;
  readonly operations: ReadonlyMap<string, OperationSpec>;
}

/** Client for one table-driven CloudFront API. */
export class TableDrivenClient {
  private readonly transport: TransportConfig;
  private readonly operations: ReadonlyMap<string, OperationSpec>;

  constructor(config: CloudFrontClientConfig, defaults: ClientDefaults) {
    const baseUrl = (config.baseUrl ?? defaults.baseUrl).replace(/\/+$/, "");
    const headers: Record<string, string> = { Accept: "application/json", ...config.headers };
    for (const [name, value] of Object.entries(headers)) {
      assertSafeHeader(name, value);
    }
    const provider = config.tokenProvider;
    const tokens = provider === undefined ? undefined : new SharedTokenSource(provider);
    this.operations = defaults.operations;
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

  /** Looks up one operation, rejecting unknown ids. */
  lookup(operationId: string): OperationSpec {
    const spec = this.operations.get(operationId);
    if (spec === undefined) {
      throw new Error(`unknown operation: ${operationId}`);
    }
    return spec;
  }

  /**
   * Invokes one OpenAPI operation by `operationId`.
   *
   * `params` holds path, query and header parameters by their OpenAPI names;
   * `body` is serialized as JSON when the operation takes a request body.
   */
  async call<T = JsonObject>(request: CallRequest): Promise<T> {
    const op = this.lookup(request.operationId);
    if (request.body !== undefined && !op.hasBody) {
      throw new Error(`operation ${op.operationId} does not accept a request body`);
    }
    const path = buildOperationPath(op, request.params);
    const headerParams = buildOperationHeaders(op, request.params);
    const url = this.buildUrl(path);
    if (request.body !== undefined && typeof request.body !== "string") {
      assertSafeJson(request.body, "request body");
    }
    const headers: Record<string, string> = { ...headerParams, ...request.headers };
    for (const [name, value] of Object.entries(headers)) {
      assertSafeHeader(name, value);
    }
    const options: RequestOptions = { headers };
    if (request.signal !== undefined) options.signal = request.signal;
    return sendRequest<T>(this.transport, op.operationId, op.method, url, request.body, options);
  }
}
