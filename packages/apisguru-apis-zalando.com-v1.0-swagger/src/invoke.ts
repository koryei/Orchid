import type { OrchidClient } from "./client";

/** Call a table-generated client method by operation id. */
export function invoke(client: OrchidClient, operationId: string, args: readonly unknown[]): Promise<unknown> {
  const methods = client as unknown as Record<string, ((...rest: readonly unknown[]) => Promise<unknown>) | undefined>;
  const method = methods[operationId];
  if (!method) {
    return Promise.reject(new Error(`Unknown operation ${operationId}`));
  }
  return method(...args);
}
