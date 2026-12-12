/**
 * Zero-dependency TypeScript SDK for the Azure Network Management API
 * (Virtual Network Gateway, api-version 2019-06-01).
 *
 * Every operation is one row of the endpoint table shipped by
 * `@factory/core`; this file only wires the table to the shared transport.
 */
import {
  gatewayBodyMode,
  gatewayEndpoints,
  gatewayQueryParams,
  templateParams,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-06-01-swagger/endpoints";
import { gatewayRow } from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-06-01-swagger/row-index";
import {
  buildUrl,
  fillPath,
  send,
  type TransportConfig,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-06-01-swagger/transport";
import type {
  ClientOptions,
  FetchLike,
  PathArgs,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-06-01-swagger/types";

export * from "@factory/core/kits/apisguru-apis-azure.com-network-virtualnetworkgateway-2019-06-01-swagger/types";
export { fillPath };

/** Azure Resource Manager root from the OpenAPI document `servers` entry. */
export const DEFAULT_BASE_URL = "https://management.azure.com";

/** Default value of the required `api-version` query parameter. */
export const DEFAULT_API_VERSION = "2019-06-01";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = gatewayEndpoints();

/** Typed client for the Azure Network Management Virtual Network Gateway API. */
export class AzureClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly subscriptionId: string | undefined;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.subscriptionId = options.subscriptionId;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    return buildUrl(this.baseUrl, path, query);
  }

  /**
   * Executes one OpenAPI operation by id.
   *
   * `input` is flat: `{placeholder}` names of the operation path, its query
   * parameters, and an optional `body` sent as JSON.
   */
  async invoke<T = unknown>(
    operationId: string,
    input: Record<string, unknown> = {},
    options: RequestOptions = {}
  ): Promise<T> {
    const [method, template] = gatewayRow(operationId);
    const pathArgs: PathArgs = {};
    for (const name of templateParams(template)) {
      const raw = input[name];
      pathArgs[name] =
        typeof raw === "string" ? raw : name === "subscriptionId" ? this.subscriptionId : undefined;
    }
    const query: Record<string, QueryValue> = {};
    for (const name of gatewayQueryParams(operationId)) {
      const value = input[name];
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        query[name] = value;
      }
    }
    return send<T>(this.transport(), {
      method,
      template,
      pathArgs,
      query,
      body: input.body,
      signal: options.signal,
      mode: gatewayBodyMode(operationId),
    });
  }

  private transport(): TransportConfig {
    return {
      baseUrl: this.baseUrl,
      apiVersion: this.apiVersion,
      subscriptionId: this.subscriptionId,
      token: this.token,
      headers: this.headers,
      timeoutMs: this.timeoutMs,
      maxRetries: this.maxRetries,
      baseDelayMs: this.baseDelayMs,
      fetchFn: this.fetchFn,
    };
  }
}

/** Convenience factory mirroring `new AzureClient(options)`. */
export function createClient(options: ClientOptions = {}): AzureClient {
  return new AzureClient(options);
}
