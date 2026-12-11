/** Shared fixtures for the chaos suites. */
import type { CapacityPool } from "../src/client";

/** A valid Premium capacity pool resource used by transport and MCP chaos tests. */
export const PREMIUM_POOL: CapacityPool = {
  location: "eastus",
  properties: { serviceLevel: "Premium", size: 4_398_046_511_104 },
};

/** Azure scope used across the chaos suites. */
export const CHAOS_SCOPE = {
  subscriptionId: "11111111-2222-3333-4444-555555555555",
  resourceGroupName: "rg-netapp",
  accountName: "account1",
} as const;
