/**
 * Registers the operation list with the guard that rejects unknown ids.
 */
import { OrchidClient } from "./operations";
import { SDK_ENDPOINTS } from "./client";

/** Operation ids of the manifest, in declaration order. */
export const OPERATION_IDS: readonly string[] = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);

/** True when `operationId` is one of the manifest entries. */
export function isKnownOperation(operationId: string): boolean {
  return OPERATION_IDS.includes(operationId);
}

/** Client that refuses to dispatch an operation outside the manifest. */
export class StrictOrchidClient extends OrchidClient {
  async strictCall<T = unknown>(operationId: string, values: Record<string, unknown> = {}): Promise<T> {
    if (!isKnownOperation(operationId)) {
      throw new Error(`Unknown operation: ${operationId}`);
    }
    return this.call<T>(operationId, values);
  }
}
