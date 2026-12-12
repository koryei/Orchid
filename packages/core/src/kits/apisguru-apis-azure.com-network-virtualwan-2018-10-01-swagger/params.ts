/**
 * Zod input schemas of the VirtualWAN MCP tools: one vocabulary of path
 * parameter schemas assembled per endpoint, plus the body schemas of the write
 * operations.
 */
import { z } from "zod";

/** Path parameter vocabulary: placeholder name to schema. */
const VOCAB: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription."),
  resourceGroupName: z.string().min(1).describe("The name of the resource group."),
  gatewayName: z.string().min(1).describe("The name of the gateway."),
  virtualHubName: z.string().min(1).describe("The name of the VirtualHub."),
  connectionName: z.string().min(1).describe("The name of the connection."),
  VirtualWANName: z.string().min(1).describe("The name of the VirtualWAN."),
  virtualWANName: z.string().min(1).describe("The name of the VirtualWAN."),
  virtualWanName: z.string().min(1).describe("The name of the VirtualWan."),
  p2SVpnServerConfigurationName: z.string().min(1).describe("The name of the P2SVpnServerConfiguration."),
  vpnSiteName: z.string().min(1).describe("The name of the VpnSite."),
};

const apiVersion = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-10-01.");

/**
 * Builds the strict input schema of one tool from the `{placeholders}` of its
 * path template, plus an optional `body` field for write operations.
 */
export function toolInputSchema(names: readonly string[], body?: z.ZodTypeAny): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = { apiVersion };
  for (const name of names) {
    shape[name] = VOCAB[name] ?? z.string().min(1).describe(`The ${name} path parameter.`);
  }
  if (body !== undefined) {
    shape.body = body;
  }
  return z.object(shape).strict();
}

/** Tags body accepted by every PATCH operation. */
export const TAGS_BODY: z.ZodTypeAny = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags.") })
  .strict()
  .describe("Tags object for patch operations.");

/** Free-form resource body accepted by PUT operations. */
export const RESOURCE_BODY: z.ZodTypeAny = z.record(z.unknown());

/** Bodies of the POST operations, which are not resource updates. */
export const POST_BODIES: Readonly<Record<string, z.ZodTypeAny>> = {
  P2sVpnGateways_GenerateVpnProfile: z
    .object({
      authenticationMethod: z
        .enum(["EAPTLS", "EAPMSCHAPv2"])
        .optional()
        .describe("VPN client authentication method."),
    })
    .strict()
    .describe("Vpn client parameters for package generation."),
  VpnSitesConfiguration_Download: z
    .object({
      outputBlobSasUrl: z.string().optional().describe("The sas-url to download the configurations for vpn-sites."),
      vpnSites: z.array(z.string()).optional().describe("List of resource-ids of the vpn-sites to configure."),
    })
    .strict()
    .describe("Parameters supplied to download vpn-sites configuration."),
};

/** Body schema of one operation, or `undefined` when it sends no body. */
export function bodySchema(method: string, operationId: string): z.ZodTypeAny | undefined {
  if (method === "PATCH") {
    return TAGS_BODY;
  }
  if (method === "PUT") {
    return RESOURCE_BODY;
  }
  if (method === "POST") {
    return POST_BODIES[operationId] ?? RESOURCE_BODY;
  }
  return undefined;
}
