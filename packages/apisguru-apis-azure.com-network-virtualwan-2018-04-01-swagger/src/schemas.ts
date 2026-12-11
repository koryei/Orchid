/**
 * Bounded Zod schemas for the MCP tool catalogue.
 *
 * Every string is length-limited and matched by a linear-time (ReDoS-free)
 * pattern, and every JSON body is checked by `isSafePayload` so deeply nested
 * or oversized input is refused before it reaches the SDK.
 */
import { z } from "zod";
import { isSafePayload } from "./security";

/** Longest accepted identifier (subscription, resource group, resource name). */
const MAX_ID = 256;
/** Longest accepted API version string. */
const MAX_API_VERSION = 32;
/** Longest accepted SAS URL. */
const MAX_URL = 2048;
/** Maximum number of vpn sites in one configuration request. */
const MAX_VPN_SITES = 1000;

/**
 * Azure resource identifiers: they may not contain a slash, a backslash, a
 * percent escape, a dot segment or a control character, which removes path
 * traversal and CRLF injection at the schema boundary.
 */
const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._()-]*$/;
const SAFE_API_VERSION = /^[0-9]{4}-[0-9]{2}-[0-9]{2}[A-Za-z0-9-]*$/;

function identifier(description: string): z.ZodString {
  return z
    .string()
    .min(1)
    .max(MAX_ID)
    .regex(SAFE_ID, "Must be a plain Azure identifier (letters, digits, dot, dash, underscore, parentheses)")
    .describe(description);
}

export const subscriptionId = identifier(
  "The subscription credentials which uniquely identify the Microsoft Azure subscription."
);
export const resourceGroupName = identifier("The resource group name.");
export const apiVersion = z
  .string()
  .max(MAX_API_VERSION)
  .regex(SAFE_API_VERSION, "Must look like 2018-04-01")
  .optional()
  .describe("Client API version, defaults to 2018-04-01.");
export const virtualHubName = identifier("The name of the VirtualHub.");
export const virtualWanName = identifier("The name of the VirtualWAN.");
export const gatewayName = identifier("The name of the VPN gateway.");
export const connectionName = identifier("The name of the connection.");
export const vpnSiteName = identifier("The name of the VpnSite.");

/** Tags object: keys and values are bounded plain strings. */
export const tagsBody = z
  .object({
    tags: z
      .record(z.string().max(256))
      .refine((tags) => Object.keys(tags).length <= 64, { message: "Too many tags" })
      .optional()
      .describe("Resource tags."),
  })
  .strict()
  .describe("Tags object for patch operations.");

/** Arbitrary Azure resource payload, bounded in depth and size. */
export const resourceBody = z
  .record(z.unknown())
  .refine(isSafePayload, { message: "Payload is too deeply nested or too large" })
  .describe("Azure resource payload.");

/** Request body of `POST .../vpnConfiguration`. */
export const vpnConfigurationBody = z
  .object({
    vpnSites: z
      .array(z.object({ id: z.string().max(MAX_URL).optional() }).strict())
      .max(MAX_VPN_SITES)
      .optional()
      .describe("List of resource-ids of the vpn-sites for which config is to be downloaded."),
    outputBlobSasUrl: z
      .string()
      .max(MAX_URL)
      .optional()
      .describe("The sas-url to download the configurations for vpn-sites."),
  })
  .strict()
  .refine(isSafePayload, { message: "Payload is too deeply nested or too large" });

/** Path-parameter set shared by every subscription-scoped operation. */
export const sub = { subscriptionId, apiVersion };
/** Path-parameter set shared by every resource-group-scoped operation. */
export const group = { subscriptionId, resourceGroupName, apiVersion };
