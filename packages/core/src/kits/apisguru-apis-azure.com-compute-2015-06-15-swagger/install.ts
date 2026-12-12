import { type ArmClient, makeDispatch } from "./arm-client";
import type { OperationRow } from "./types";

/** Install one dispatch per table row under both its operationId and its method name. */
export function installMethods(clientClass: { prototype: object }, rows: readonly OperationRow[]): void {
  const generated = clientClass.prototype as unknown as Record<string, (this: ArmClient, ...args: unknown[]) => Promise<unknown>>;
  for (const [method, path, operationId, name] of rows) {
    const dispatch = makeDispatch(method, path);
    generated[name] = dispatch;
    generated[operationId] = dispatch;
  }
}
