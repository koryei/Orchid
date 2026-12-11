/**
 * Zero-dependency TypeScript SDK for the Google Cloud Storage JSON API v1.
 *
 * Every operation is a row of {@link ENDPOINT_ROWS}; {@link StorageClient.call}
 * is the single generic request function that executes any row, and
 * {@link SDK_ENDPOINTS} is the machine-readable manifest with 100% parity
 * against `specs/valid/apisguru-apis-googleapis.com-storage-v1-openapi.json`.
 */
import { ENDPOINT_ROWS, pathParamNames } from "./endpoints";
import type { EndpointRow } from "./endpoints";
import { HttpTransport } from "./http";
import type { QueryValue, RequestOptions, TransportOptions } from "./http";

export { buildUrl, HttpTransport, StorageApiError } from "./http";
export type { QueryValue, RequestOptions, TransportOptions } from "./http";

/** A single OpenAPI operation exposed by this SDK. */
export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Arguments accepted by {@link StorageClient.call}. */
export interface CallOptions extends RequestOptions {
  /** Operation id, method or path used to identify the row when it is ambiguous. */
  operationId?: string;
}

/** Typed client for the Google Cloud Storage JSON API v1. */
export class StorageClient extends HttpTransport {
  /**
   * Executes any OpenAPI operation by `(method, pathTemplate)`.
   *
   * Path parameters are substituted from `pathParams`, query parameters are
   * serialised from `query`, and `body` is sent as JSON when provided.
   */
  call<T = unknown>(method: string, pathTemplate: string, opts: CallOptions = {}): Promise<T> {
    const row = findRow(method, pathTemplate, opts.operationId);
    if (!row) {
      throw new Error(`Unknown operation: ${method.toUpperCase()} ${pathTemplate}`);
    }
    return this.request<T>(row[0], row[1], opts);
  }

  /** Executes an operation by its OpenAPI `operationId`. */
  callOperation<T = unknown>(operationId: string, opts: CallOptions = {}): Promise<T> {
    const row = ENDPOINT_ROWS.find((candidate) => candidate[2] === operationId);
    if (!row) {
      throw new Error(`Unknown operationId: ${operationId}`);
    }
    return this.request<T>(row[0], row[1], opts);
  }

  /** Returns the path parameter names required by an operation. */
  static pathParamsOf(pathTemplate: string): string[] {
    return pathParamNames(pathTemplate);
  }
}

function findRow(method: string, pathTemplate: string, operationId?: string): EndpointRow | undefined {
  const upper = method.toUpperCase();
  return ENDPOINT_ROWS.find(
    (row) =>
      row[0] === upper &&
      row[1] === pathTemplate &&
      (operationId === undefined || row[2] === operationId)
  );
}

/**
 * Machine-readable manifest of every operation implemented by this SDK.
 * One entry per `(METHOD, path)` pair in the OpenAPI document.
 */
export const SDK_ENDPOINTS: readonly SdkEndpoint[] = ENDPOINT_ROWS.map((row) => ({
  method: row[0],
  path: row[1],
  operationId: row[2],
}));

/** Convenience index of {@link SDK_ENDPOINTS} by operationId. */
export const SDK_ENDPOINTS_BY_OPERATION_ID: ReadonlyMap<string, SdkEndpoint> = new Map(
  SDK_ENDPOINTS.map((endpoint) => [endpoint.operationId, endpoint])
);

/** Query parameters every Google Cloud Storage JSON API operation accepts. */
export const COMMON_QUERY_PARAMS: readonly string[] = [
  "alt",
  "fields",
  "key",
  "oauth_token",
  "prettyPrint",
  "quotaUser",
  "uploadType",
  "userIp",
];

/** Serialises a query object, dropping undefined values. */
export function toQuery(entries: Record<string, QueryValue> | undefined): Record<string, QueryValue> | undefined {
  if (!entries) return undefined;
  const out: Record<string, QueryValue> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (value !== undefined) out[key] = value;
  }
  return out;
}
