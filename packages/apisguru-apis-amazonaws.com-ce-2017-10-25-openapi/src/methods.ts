/**
 * Dynamic method lookup on a table-driven client.
 *
 * The SDK installs one method per operation row on the client instance, so a
 * caller that only holds an operation id resolves the method at runtime
 * instead of repeating a 38-arm switch.
 */
import type { CostExplorerClient, JsonObject } from "./client";

/** Calls the SDK method named after `operationId` with one JSON body. */
export function operationMethod(
  client: CostExplorerClient,
  operationId: string,
  input: JsonObject
): Promise<unknown> {
  const table = client as unknown as Record<string, unknown>;
  const method = table[operationId.charAt(0).toLowerCase() + operationId.slice(1)];
  if (typeof method !== "function") {
    throw new Error(`Unsupported operation: ${operationId}`);
  }
  return (method as (body: JsonObject) => Promise<unknown>)(input);
}
