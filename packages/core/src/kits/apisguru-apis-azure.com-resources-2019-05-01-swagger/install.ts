/**
 * Installs one camelCase method per endpoint-table row on a client instance, so
 * the SDK surface is derived from data instead of hand-written per operation.
 */
import type { ClientCall } from "./dispatch";
import type { OperationSpec } from "./table";

/** Callback the generated method delegates to. */
export type OperationRunner = (
  spec: OperationSpec,
  args: readonly unknown[]
) => Promise<unknown>;

/** Installs every operation of `operations` on `target`. */
export function installMethods<T extends object>(
  target: T,
  operations: readonly OperationSpec[],
  run: OperationRunner
): T {
  const table = target as unknown as Record<string, ClientCall>;
  for (const spec of operations) {
    table[spec.methodName] = (...args: unknown[]) => run(spec, args);
  }
  return target;
}
