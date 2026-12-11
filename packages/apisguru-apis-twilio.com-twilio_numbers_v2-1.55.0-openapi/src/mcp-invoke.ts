/**
 * Dynamic dispatch helper for the table-generated client methods.
 */
import type { NumbersClient } from "./client";

/** Invokable view of the table-generated client methods. */
export type ClientMethod = (...args: unknown[]) => Promise<unknown>;

/** Resolves the generated client method of one operation, refusing unknown ids. */
export function clientMethod(client: NumbersClient, operationId: string): ClientMethod {
  const method = (client as unknown as Record<string, ClientMethod>)[operationId];
  if (!method) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return method;
}
