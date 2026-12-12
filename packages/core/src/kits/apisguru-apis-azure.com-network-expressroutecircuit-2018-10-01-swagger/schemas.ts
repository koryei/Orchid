/**
 * Zod input schemas of the ExpressRoute circuit MCP tools.
 *
 * Scope schemas are assembled from the path parameters of each row, so every
 * tool validates exactly the placeholders its endpoint declares.
 */
import { z } from "zod";
import { rowHasBody } from "./endpoints";
import type { ExpressRouteRow } from "./types";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");
const resourceGroupNameSchema = z.string().min(1).describe("The name of the resource group.");
const circuitNameSchema = z.string().min(1).describe("The name of the express route circuit.");
const authorizationNameSchema = z.string().min(1).describe("The name of the authorization.");
const peeringNameSchema = z.string().min(1).describe("The name of the peering.");
const connectionNameSchema = z.string().min(1).describe("The name of the express route circuit connection.");
const devicePathSchema = z.string().min(1).describe("The path of the device.");
const apiVersionSchema = z.string().optional().describe("Client API version override; defaults to 2018-10-01.");

/** Description of every path parameter of the OpenAPI document. */
const PATH_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  circuitName: circuitNameSchema,
  authorizationName: authorizationNameSchema,
  peeringName: peeringNameSchema,
  connectionName: connectionNameSchema,
  devicePath: devicePathSchema,
};

const subResourceSchema = z.object({ id: z.string().optional().describe("Resource ID.") }).strict();

const circuitStatsSchema = z
  .object({
    primarybytesIn: z.number().optional(),
    primarybytesOut: z.number().optional(),
    secondarybytesIn: z.number().optional(),
    secondarybytesOut: z.number().optional(),
  })
  .strict();

const peeringConfigSchema = z
  .object({
    advertisedCommunities: z.array(z.string()).optional(),
    advertisedPublicPrefixes: z.array(z.string()).optional(),
    advertisedPublicPrefixesState: z.string().optional(),
    customerASN: z.number().optional(),
    legacyMode: z.number().optional(),
    routingRegistryName: z.string().optional(),
  })
  .strict();

const connectionPropertiesSchema = z
  .object({
    addressPrefix: z
      .string()
      .optional()
      .describe("/29 IP address space to carve out Customer addresses for tunnels."),
    authorizationKey: z.string().optional().describe("The authorization key."),
    expressRouteCircuitPeering: subResourceSchema.optional(),
    peerExpressRouteCircuitPeering: subResourceSchema.optional(),
  })
  .strict();

const circuitAuthorizationSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        authorizationKey: z.string().optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
        provisioningState: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const circuitPeeringSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: z
      .object({
        azureASN: z.number().optional(),
        connections: z
          .array(
            z
              .object({
                etag: z.string().optional(),
                id: z.string().optional(),
                name: z.string().optional(),
                properties: connectionPropertiesSchema.optional(),
              })
              .strict()
          )
          .optional(),
        expressRouteConnection: subResourceSchema.optional(),
        gatewayManagerEtag: z.string().optional(),
        ipv6PeeringConfig: z
          .object({
            microsoftPeeringConfig: peeringConfigSchema.optional(),
            primaryPeerAddressPrefix: z.string().optional(),
            secondaryPeerAddressPrefix: z.string().optional(),
            state: z.enum(["Disabled", "Enabled"]).optional(),
          })
          .strict()
          .optional(),
        lastModifiedBy: z.string().optional(),
        microsoftPeeringConfig: peeringConfigSchema.optional(),
        peerASN: z.number().optional(),
        peeringType: z.enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"]).optional(),
        primaryAzurePort: z.string().optional(),
        primaryPeerAddressPrefix: z.string().optional(),
        provisioningState: z.string().optional(),
        secondaryAzurePort: z.string().optional(),
        secondaryPeerAddressPrefix: z.string().optional(),
        sharedKey: z.string().optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        stats: circuitStatsSchema.optional(),
        vlanId: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const circuitConnectionSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    name: z.string().optional(),
    properties: connectionPropertiesSchema.optional(),
  })
  .strict();

const circuitSchema = z
  .object({
    etag: z.string().optional(),
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    sku: z
      .object({
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
        name: z.string().optional(),
        tier: z.enum(["Standard", "Premium", "Basic"]).optional(),
      })
      .strict()
      .optional(),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        allowGlobalReach: z.boolean().optional(),
        authorizations: z.array(circuitAuthorizationSchema).optional(),
        bandwidthInGbps: z.number().optional(),
        circuitProvisioningState: z.string().optional(),
        expressRoutePort: subResourceSchema.optional(),
        gatewayManagerEtag: z.string().optional(),
        peerings: z.array(circuitPeeringSchema).optional(),
        provisioningState: z.string().optional(),
        serviceKey: z.string().optional(),
        serviceProviderNotes: z.string().optional(),
        serviceProviderProperties: z
          .object({
            bandwidthInMbps: z.number().optional(),
            peeringLocation: z.string().optional(),
            serviceProviderName: z.string().optional(),
          })
          .strict()
          .optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
        stag: z.number().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const tagsObjectSchema = z.object({ tags: z.record(z.string()).optional().describe("Resource tags.") }).strict();

/** Body schema of every operation that accepts a JSON payload. */
const BODY_SCHEMAS: ReadonlyMap<string, z.ZodTypeAny> = new Map<string, z.ZodTypeAny>([
  ["ExpressRouteCircuits_UpdateTags", tagsObjectSchema.describe("Tags object for patch operations.")],
  [
    "ExpressRouteCircuits_CreateOrUpdate",
    circuitSchema.describe("Parameters supplied to the create or update express route circuit operation."),
  ],
  [
    "ExpressRouteCircuitAuthorizations_CreateOrUpdate",
    circuitAuthorizationSchema.describe("Parameters supplied to create or update an authorization."),
  ],
  [
    "ExpressRouteCircuitPeerings_CreateOrUpdate",
    circuitPeeringSchema.describe("Parameters supplied to create or update a peering."),
  ],
  [
    "ExpressRouteCircuitConnections_CreateOrUpdate",
    circuitConnectionSchema.describe("Parameters supplied to create or update a circuit connection."),
  ],
]);

/** Input schema of one table row: path scope, optional api version and body. */
export function rowSchema(row: ExpressRouteRow): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of [...row[1].matchAll(/\{([^}]+)\}/g)]) {
    const key = name[1] ?? "";
    const schema = PATH_SCHEMAS[key];
    if (schema !== undefined) {
      shape[key] = schema;
    }
  }
  shape["apiVersion"] = apiVersionSchema;
  if (rowHasBody(row)) {
    shape["body"] = BODY_SCHEMAS.get(row[2]) ?? z.unknown();
  }
  return z.object(shape).strict();
}
