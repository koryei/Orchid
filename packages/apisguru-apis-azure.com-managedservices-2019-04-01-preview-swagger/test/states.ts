import type { ProvisioningState } from "../src/client";

/** Every provisioning state enumerated by the OpenAPI document. */
export const PROVISIONING_STATES: readonly ProvisioningState[] = [
  "NotSpecified",
  "Accepted",
  "Running",
  "Ready",
  "Creating",
  "Created",
  "Deleting",
  "Deleted",
  "Canceled",
  "Failed",
  "Succeeded",
  "Updating",
];

/** Narrow an arbitrary string to a known provisioning state. */
export function isProvisioningState(value: string): value is ProvisioningState {
  return (PROVISIONING_STATES as readonly string[]).includes(value);
}
