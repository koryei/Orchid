/** Shared operation typings derived from the endpoint table. */
import type { OperationMeta } from "./endpoints";

/** Any OpenAPI `operationId` of the Compute document. */
export type OperationId = string;

/** One operation entry of {@link OPERATIONS}. */
export type ComputeOperation = OperationMeta;

/** The operation whose `operationId` is `Id`. */
export type OperationOf<Id extends OperationId> = Extract<ComputeOperation, { operationId: Id }>;

/** Names of the `{placeholders}` contained in a path template. */
type PathParamNames<P extends string> = P extends `${string}{${infer K}}${infer Rest}`
  ? K | PathParamNames<Rest>
  : never;

/** Typed path parameters derived from a path template. */
export type PathParams<P extends string> = { readonly [K in PathParamNames<P>]: string };
