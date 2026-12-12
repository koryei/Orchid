/**
 * Zero-dependency TypeScript SDK for AWS Application Migration Service (MGN).
 *
 * Uses only Web Standards: `fetch`, `URL`, `URLSearchParams`, `Headers` and
 * `AbortController`. Every operation of
 * `specs/valid/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi.json` is
 * exposed as a typed method and listed in {@link SDK_ENDPOINTS}. The wire
 * method, path and argument shape of each operation live once in the shared
 * `OPS` table; methods are installed from that table, so the minified bundle
 * carries one short row per endpoint instead of one function per endpoint.
 * Transport, hardening and retry semantics come from `@factory/core`.
 */
import {
  DEFAULT_BASE_URL,
  DEFAULT_MAX_RETRIES,
  DEFAULT_REGION,
  DEFAULT_TIMEOUT_MS,
  MgnApiError,
  MgnHttpClient,
  RETRYABLE_STATUS,
  buildRequestUrl,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/transport";
import {
  OPS,
  SDK_ENDPOINTS as OPERATION_ENDPOINTS,
  methodName,
  type OperationId,
  type OperationRow,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/endpoints";
import { dispatchOperation } from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/requests";
import type {
  EndpointSpec,
  JsonObject,
  MgnClientConfig,
  QueryOptions,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/types";

export type * from "@factory/core/kits/apisguru-apis-amazonaws.com-mgn-2020-02-26-openapi/types";

export {
  DEFAULT_BASE_URL,
  DEFAULT_MAX_RETRIES,
  DEFAULT_REGION,
  DEFAULT_TIMEOUT_MS,
  MgnApiError,
  RETRYABLE_STATUS,
  buildRequestUrl,
};

export type { OperationId, OperationRow };

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = OPERATION_ENDPOINTS;

/**
 * Client for AWS Application Migration Service.
 *
 * Transport concerns (origin locking, header validation, payload bounds,
 * timeouts, abort signals and retry with backoff) live in `@factory/core` so
 * every endpoint method stays a thin wrapper over the shared dispatcher. The
 * wrappers themselves are installed from {@link OPS} on the prototype.
 */
export class MgnClient extends MgnHttpClient {}

const proto = MgnClient.prototype as unknown as Record<string, unknown>;

for (const operationId of Object.keys(OPS) as OperationId[]) {
  proto[methodName(operationId)] = function (
    this: MgnClient,
    ...args: unknown[]
  ): Promise<unknown> {
    return dispatchOperation(this, operationId, args);
  };
}

/** Turns `PascalCase` operation IDs into `camelCase` method names. */
type MethodName<K extends string> = K extends `${infer Head}${infer Rest}`
  ? `${Lowercase<Head>}${Rest}`
  : K;

/** Signature of an operation that only takes a JSON body and query options. */
type BodyMethod = (
  body?: JsonObject,
  query?: QueryOptions,
  options?: RequestOptions
) => Promise<JsonObject>;
/** Signature of an operation that only takes query options. */
type QueryMethod = (query?: QueryOptions, options?: RequestOptions) => Promise<JsonObject>;
/** Signature of an operation that only takes transport options. */
type OptionsMethod = (options?: RequestOptions) => Promise<JsonObject>;
/** Signature of an operation that takes one path parameter. */
type PathMethod = (value: string, options?: RequestOptions) => Promise<JsonObject>;
/** Signature of an operation that takes one path parameter and a body. */
type PathBodyMethod = (
  value: string,
  body?: JsonObject,
  options?: RequestOptions
) => Promise<JsonObject>;
/** Signature of an operation that takes one path parameter and a query list. */
type PathQueryMethod = (
  value: string,
  tagKeys: string[],
  options?: RequestOptions
) => Promise<JsonObject>;

type OptionsOnlyOp = "InitializeService";
type QueryOnlyOp = "DescribeVcenterClients";
type PathOp = "ListTagsForResource";
type PathBodyOp = "TagResource";
type PathQueryOp = "UntagResource";
type BodyOp = Exclude<
  OperationId,
  OptionsOnlyOp | QueryOnlyOp | PathOp | PathBodyOp | PathQueryOp
>;

/**
 * Every operation of the service as a method, installed from {@link OPS}.
 *
 * The declarations below are compile-time only: at runtime each method is the
 * prototype function created by the table loop above.
 */
export interface MgnClient
  extends Record<MethodName<OptionsOnlyOp>, OptionsMethod>,
    Record<MethodName<QueryOnlyOp>, QueryMethod>,
    Record<MethodName<PathOp>, PathMethod>,
    Record<MethodName<PathBodyOp>, PathBodyMethod>,
    Record<MethodName<PathQueryOp>, PathQueryMethod>,
    Record<MethodName<BodyOp>, BodyMethod> {}

/** Creates a client with the given configuration. */
export function createClient(config: MgnClientConfig = {}): MgnClient {
  return new MgnClient(config);
}
