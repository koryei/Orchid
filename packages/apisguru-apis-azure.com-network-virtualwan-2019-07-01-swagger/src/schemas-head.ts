import { z } from "zod";

/**
 * Shared Zod primitives for the MCP input schemas: the subscription id and
 * one string schema per path parameter of the Azure VirtualWAN API.
 */
const PARAM_NAMES = [
  "resourceGroupName",
  "gatewayName",
  "virtualHubName",
  "connectionName",
  "VirtualWANName",
  "virtualWANName",
  "p2SVpnServerConfigurationName",
  "linkConnectionName",
  "vpnSiteName",
  "vpnSiteLinkName",
] as const;

/** Optional subscription id, resolved from client defaults when omitted. */
export const subscriptionId = z
  .string()
  .min(1)
  .optional()
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

/** Path parameter schemas keyed by the placeholder found in the path template. */
export const PATH_PARAMS: Readonly<Record<string, z.ZodString>> = Object.fromEntries(
  PARAM_NAMES.map((name) => [name, z.string().min(1).describe(`The ${name} path parameter`)])
);
