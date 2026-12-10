/**
 * Parameter requirement checks shared by the MCP tool handlers.
 */
import type { OperationDef, OperationInput } from "./client";

/** Names of parameters that a call still lacks, given a default subscription id. */
export function missingParams(
  operation: OperationDef,
  input: OperationInput,
  defaultSubscriptionId: string | undefined
): string[] {
  const missing: string[] = [];
  for (const name of operation.pathParams) {
    if (name === "subscriptionId") {
      if (!input.subscriptionId && !defaultSubscriptionId) {
        missing.push(name);
      }
    } else if (!input[name]) {
      missing.push(name);
    }
  }
  for (const name of operation.requiredQuery) {
    if (!input[name]) {
      missing.push(name);
    }
  }
  if (operation.hasBody && input.body === undefined) {
    missing.push("body");
  }
  return missing;
}
