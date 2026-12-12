/**
 * The typed method surface of the client: one camelCase method per operation
 * id, returning that operation's response type.
 */
import type { JsonObject, RequestOptions } from "./transport";
import type { OperationId } from "./operations";
import type { OperationResponses } from "./wire";

export type OperationSurface = {
  [K in OperationId as Uncapitalize<K>]: (
    body?: JsonObject,
    options?: RequestOptions
  ) => Promise<K extends keyof OperationResponses ? OperationResponses[K] : unknown>;
};
