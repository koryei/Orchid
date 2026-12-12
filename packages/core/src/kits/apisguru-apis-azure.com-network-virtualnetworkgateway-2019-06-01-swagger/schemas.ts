/**
 * Strict Zod field schemas of the Virtual Network Gateway MCP tools. The
 * per-operation input schema is assembled in `schema-for.ts` from the path
 * template of the endpoint table.
 */
import { z } from "zod";
import { templateParams } from "./endpoints";

const DESCRIPTIONS: Readonly<Record<string, string>> = {
  subscriptionId: "Azure subscription id; falls back to the client default",
  resourceGroupName: "Resource group that holds the resource",
  virtualNetworkGatewayConnectionName: "Virtual network gateway connection name",
  localNetworkGatewayName: "Local network gateway name",
  virtualNetworkGatewayName: "Virtual network gateway name",
};

/** Field schema of one path placeholder. */
function pathField(name: string): z.ZodTypeAny {
  const schema = name === "subscriptionId" ? z.string().min(1).optional() : z.string().min(1);
  const description = DESCRIPTIONS[name];
  return description === undefined ? schema : schema.describe(description);
}

/** Strict object schema holding exactly the path parameters of a template. */
export function scopeSchema(template: string): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of templateParams(template)) {
    shape[name] = pathField(name);
  }
  return z.object(shape).strict();
}

/** Scope schema with extra strict fields (for example a JSON body). */
export function scopeWith(
  template: string,
  extra: Record<string, z.ZodTypeAny>
): z.ZodObject<Record<string, z.ZodTypeAny>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of templateParams(template)) {
    shape[name] = pathField(name);
  }
  return z.object({ ...shape, ...extra }).strict();
}

/** Tags-only patch payload. */
export const tagsSchema = z
  .object({ tags: z.record(z.string()).optional().describe("Resource tags to merge") })
  .strict();

/** Free-form Azure resource payload of a create/update operation. */
export const resourceBodySchema = z
  .record(z.unknown())
  .describe("Azure resource payload (for example the VirtualNetworkGateway or connection body)");

/** Shared key payload of the `sharedkey` operations. */
export const sharedKeySchema = z
  .object({ id: z.string().optional(), value: z.string().min(1).describe("Shared key value") })
  .strict();

/** Reset payload of `sharedkey/reset`. */
export const resetSharedKeySchema = z
  .object({ keyLength: z.number().int().min(1).max(128).describe("New key length, between 1 and 128") })
  .strict();

/** VPN device script generation parameters. */
export const vpnDeviceScriptSchema = z
  .object({
    vendor: z.string().optional().describe("VPN device vendor"),
    deviceFamily: z.string().optional().describe("VPN device family"),
    firmwareVersion: z.string().optional().describe("VPN device firmware version"),
  })
  .strict();

/** VPN client package/profile generation parameters. */
export const vpnClientParametersSchema = z
  .object({
    processorArchitecture: z.enum(["Amd64", "X86"]).optional(),
    authenticationMethod: z.enum(["EAPTLS", "EAPMSCHAPv2"]).optional(),
    radiusServerAuthCertificate: z.string().optional(),
    clientRootCertificates: z.array(z.string()).optional(),
  })
  .strict();

/** IPSec parameters for P2S clients. */
export const ipsecParametersSchema = z
  .object({
    saLifeTimeSeconds: z.number().int().nonnegative(),
    saDataSizeKilobytes: z.number().int().nonnegative(),
    ipsecEncryption: z.string().min(1),
    ipsecIntegrity: z.string().min(1),
    ikeEncryption: z.string().min(1),
    ikeIntegrity: z.string().min(1),
    dhGroup: z.string().min(1),
    pfsGroup: z.string().min(1),
  })
  .strict();
