import type { JsonObject, RequestOptions } from "./transport";
import type { OperationId } from "./operations";
import type { OperationResponses } from "./wire";

/** Typed operation surface, one method per operation id. */
export type WorkspacesClientMethods = {
  [K in OperationId as Uncapitalize<K>]: (
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<K extends OperationResponses ? OperationResponses[K & keyof OperationResponses] : unknown>;
};
