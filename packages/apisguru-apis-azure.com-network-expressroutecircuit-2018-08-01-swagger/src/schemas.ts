import { z } from "zod";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_DEPTH = 16;
const MAX_NODES = 5000;
const MAX_STRING = 8192;
const MAX_ARRAY = 1000;
const MAX_KEYS = 100;

/** Path-parameter schema that refuses traversal, encoded separators and control chars. */
export function segment(label: string, description: string) {
  return z
    .string()
    .min(1)
    .max(256)
    .refine((value) => !CONTROL_CHARS.test(value), {
      message: `Invalid control character in ${label}`,
    })
    .refine((value) => !value.includes("..") && !/%2e|%2f|%5c/i.test(value), {
      message: `Path traversal sequence rejected in ${label}`,
    })
    .describe(description);
}

/**
 * Inspect untrusted tool input before Zod walks it: bounded depth, bounded node
 * count, bounded strings, no cycles and no prototype-pollution keys.
 */
export function inspectInput(value: unknown): string | null {
  const seen = new Set<object>();
  let nodes = 0;
  const walk = (node: unknown, depth: number): string | null => {
    if (typeof node === "string") {
      return node.length > MAX_STRING ? `input string longer than ${MAX_STRING}` : null;
    }
    if (node === null || typeof node !== "object") {
      return null;
    }
    if (depth > MAX_DEPTH) {
      return `input nesting deeper than ${MAX_DEPTH}`;
    }
    nodes += 1;
    if (nodes > MAX_NODES) {
      return `input larger than ${MAX_NODES} nodes`;
    }
    if (seen.has(node)) {
      return "cyclic input rejected";
    }
    seen.add(node);
    if (Array.isArray(node)) {
      if (node.length > MAX_ARRAY) {
        return `input array longer than ${MAX_ARRAY}`;
      }
      for (const item of node) {
        const problem = walk(item, depth + 1);
        if (problem !== null) return problem;
      }
      return null;
    }
    const keys = Object.keys(node);
    if (keys.length > MAX_KEYS) {
      return `input object has more than ${MAX_KEYS} keys`;
    }
    for (const key of keys) {
      if (FORBIDDEN_KEYS.has(key)) {
        return `prototype pollution key rejected: ${key}`;
      }
      const problem = walk((node as Record<string, unknown>)[key], depth + 1);
      if (problem !== null) return problem;
    }
    return null;
  };
  return walk(value, 0);
}

/**
 * Wrap any tool schema with the pre-parse hostile-input guard. The guard reports a
 * single custom issue so `safeParse` never throws and `parse` raises a ZodError.
 */
export function guardedValue(schema: z.ZodTypeAny): z.ZodTypeAny {
  return z
    .unknown()
    .superRefine((value, ctx) => {
      const problem = inspectInput(value);
      if (problem !== null) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: [], message: problem });
        return;
      }
      const parsed = schema.safeParse(value);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue(issue);
        }
      }
    })
    .transform((value) => schema.parse(value));
}

const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !CONTROL_CHARS.test(value) && !value.includes(".."), {
    message: "Invalid api-version",
  })
  .optional()
  .describe("Client API version query parameter, e.g. 2018-08-01");

const subscriptionIdSchema = segment(
  "subscriptionId",
  "Subscription credentials which uniquely identify the Microsoft Azure subscription"
);

const resourceGroupNameSchema = segment("resourceGroupName", "The name of the resource group");

const circuitNameSchema = segment("circuitName", "The name of the express route circuit");

const peeringNameSchema = segment("peeringName", "The name of the peering");

const devicePathSchema = segment("devicePath", "The path of the device");

const tagsSchema = z.record(z.string()).describe("Resource tags");

export const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

export const resourceGroupSchema = subscriptionSchema.extend({
  resourceGroupName: resourceGroupNameSchema,
});

export const circuitSchema = resourceGroupSchema.extend({ circuitName: circuitNameSchema });

export const authorizationSchema = circuitSchema.extend({
  authorizationName: segment("authorizationName", "The name of the authorization"),
});

export const peeringSchema = circuitSchema.extend({ peeringName: peeringNameSchema });

export const devicePathParamsSchema = peeringSchema.extend({ devicePath: devicePathSchema });

export const connectionSchema = peeringSchema.extend({
  connectionName: segment("connectionName", "The name of the express route circuit connection"),
});

export const circuitBodySchema = z
  .object({
    location: z.string().max(MAX_STRING).optional().describe("Resource location"),
    tags: tagsSchema.optional(),
    sku: z
      .object({
        family: z.enum(["UnlimitedData", "MeteredData"]).optional(),
        name: z.string().max(MAX_STRING).optional(),
        tier: z.enum(["Standard", "Premium", "Basic"]).optional(),
      })
      .optional()
      .describe("Contains SKU in an ExpressRouteCircuit"),
    properties: z
      .object({
        allowClassicOperations: z.boolean().optional(),
        allowGlobalReach: z.boolean().optional(),
        bandwidthInGbps: z.number().optional(),
        circuitProvisioningState: z.string().max(MAX_STRING).optional(),
        serviceKey: z.string().max(MAX_STRING).optional(),
        serviceProviderNotes: z.string().max(MAX_STRING).optional(),
        serviceProviderProperties: z
          .object({
            bandwidthInMbps: z.number().int().optional(),
            peeringLocation: z.string().max(MAX_STRING).optional(),
            serviceProviderName: z.string().max(MAX_STRING).optional(),
          })
          .optional(),
        serviceProviderProvisioningState: z
          .enum(["NotProvisioned", "Provisioning", "Provisioned", "Deprovisioning"])
          .optional(),
      })
      .optional()
      .describe("Properties of ExpressRouteCircuit"),
  })
  .strict()
  .describe("ExpressRouteCircuit resource payload");

export const tagsBodySchema = z
  .object({ tags: tagsSchema.optional() })
  .strict()
  .describe("Tags object for patch operations");

const peeringConfigSchema = z
  .object({
    advertisedCommunities: z.array(z.string().max(MAX_STRING)).max(64).optional(),
    advertisedPublicPrefixes: z.array(z.string().max(MAX_STRING)).max(64).optional(),
    advertisedPublicPrefixesState: z
      .enum(["NotConfigured", "Configuring", "Configured", "ValidationNeeded"])
      .optional(),
    customerASN: z.number().int().optional(),
    legacyMode: z.number().int().optional(),
    routingRegistryName: z.string().max(MAX_STRING).optional(),
  })
  .strict();

export const authorizationBodySchema = z
  .object({
    name: z.string().max(MAX_STRING).optional(),
    properties: z
      .object({
        authorizationKey: z.string().max(MAX_STRING).optional(),
        authorizationUseStatus: z.enum(["Available", "InUse"]).optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("ExpressRouteCircuitAuthorization resource payload");

export const peeringBodySchema = z
  .object({
    name: z.string().max(MAX_STRING).optional(),
    properties: z
      .object({
        azureASN: z.number().int().optional(),
        gatewayManagerEtag: z.string().max(MAX_STRING).optional(),
        lastModifiedBy: z.string().max(MAX_STRING).optional(),
        microsoftPeeringConfig: peeringConfigSchema.optional(),
        peerASN: z.number().int().min(1).max(4294967295).optional(),
        peeringType: z
          .enum(["AzurePublicPeering", "AzurePrivatePeering", "MicrosoftPeering"])
          .optional(),
        primaryAzurePort: z.string().max(MAX_STRING).optional(),
        primaryPeerAddressPrefix: z.string().max(MAX_STRING).optional(),
        secondaryAzurePort: z.string().max(MAX_STRING).optional(),
        secondaryPeerAddressPrefix: z.string().max(MAX_STRING).optional(),
        sharedKey: z.string().max(MAX_STRING).optional(),
        state: z.enum(["Disabled", "Enabled"]).optional(),
        vlanId: z.number().int().optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("ExpressRouteCircuitPeering resource payload");

export const connectionBodySchema = z
  .object({
    name: z.string().max(MAX_STRING).optional(),
    properties: z
      .object({
        addressPrefix: z.string().max(MAX_STRING).optional(),
        authorizationKey: z.string().max(MAX_STRING).optional(),
        expressRouteCircuitPeering: z
          .object({ id: z.string().max(MAX_STRING).optional() })
          .strict()
          .optional(),
        peerExpressRouteCircuitPeering: z
          .object({ id: z.string().max(MAX_STRING).optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("ExpressRouteCircuitConnection resource payload");
