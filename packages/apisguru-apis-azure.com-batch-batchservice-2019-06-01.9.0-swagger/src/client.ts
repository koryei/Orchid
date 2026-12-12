/**
 * Zero-dependency TypeScript SDK for the Azure Batch service
 * (`apisguru-apis-azure.com-batch-batchservice-2019-06-01.9.0-swagger`).
 *
 * Every operation is one short row of `./endpoints/table`; the typed methods,
 * `SDK_ENDPOINTS` and the MCP tool metadata are all derived from that table, so
 * an operation costs one row instead of a hand-written method. The transport,
 * the hostile-input guards and the OData helpers live in `@factory/core`.
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */
import { BatchClient as CoreBatchClient } from "@factory/core/batch-transport";
import { batchMethodName } from "@factory/core/batch-kit";
import type {
  BatchOptions,
  BatchResponse,
  ClientOptions,
  EndpointSpec,
  RequestOptions,
} from "@factory/core/batch-kit";
import type { BatchMethods } from "@factory/core/batch-surface";
import { SDK_ENDPOINTS, TABLE_ROWS, type OperationRow } from "./endpoints/table";

export type {
  BatchOptions,
  BatchResponse,
  CallSpec,
  ClientOptions,
  CredentialRefresh,
  EndpointSpec,
  FetchLike,
  ListOptions,
  PathParams,
  QueryValue,
  RequestOptions,
} from "@factory/core/batch-kit";
export { ApiError, redact } from "@factory/core/batch-kit";
export { SDK_ENDPOINTS };

/** Client API version of the pinned OpenAPI document. */
export const API_VERSION = "2019-06-01.9.0";

/** Runtime shape of one generated operation method. */
type OperationMethod = (...args: unknown[]) => Promise<BatchResponse<unknown>>;

const HAS_BODY: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);
const PATH_PARAM = /\{([^}]+)\}/g;

/**
 * Typed client for the Azure Batch service.
 *
 * Transport concerns (origin locking, payload guards, header injection checks,
 * single-flight credential refresh, timeouts, abort signals and retry with
 * backoff) are inherited from the shared core transport.
 */
export class BatchClient extends CoreBatchClient {
  /** Every operation exposed by this client. */
  readonly endpoints: readonly EndpointSpec[];

  constructor(options: ClientOptions = {}) {
    super(options, API_VERSION);
    this.endpoints = SDK_ENDPOINTS;
  }

  /** Run one table row; positional arguments follow path, body, options order. */
  dispatch(row: OperationRow, args: readonly unknown[]): Promise<BatchResponse<unknown>> {
    const [method, template] = row;
    const pathParams: Record<string, string> = {};
    let index = 0;
    for (const match of template.matchAll(PATH_PARAM)) {
      const name = match[1] ?? "";
      pathParams[name] = String(args[index] ?? "");
      index += 1;
    }
    const hasBody = HAS_BODY.has(method);
    const body = hasBody ? args[index++] : undefined;
    const options = (args[index++] ?? {}) as BatchOptions;
    const request = (args[index] ?? {}) as RequestOptions;
    return this.invoke(method, template, pathParams, options, request, hasBody, body);
  }
}

/** Typed method surface: one camelCase method per OpenAPI operation. */
export interface BatchClient extends BatchMethods {}

const methodTable = BatchClient.prototype as unknown as Record<string, OperationMethod>;
for (const row of TABLE_ROWS) {
  methodTable[batchMethodName(row[2])] = function (this: BatchClient, ...args: unknown[]): Promise<BatchResponse<unknown>> {
    return this.dispatch(row, args);
  };
}

/** Convenience factory mirroring `new BatchClient(options)`. */
export function createClient(options: ClientOptions = {}): BatchClient {
  return new BatchClient(options);
}

/** Look up the endpoint manifest entry for an operation id. */
export function findEndpoint(operationId: string): EndpointSpec | undefined {
  return SDK_ENDPOINTS.find((endpoint) => endpoint.operationId === operationId);
}
