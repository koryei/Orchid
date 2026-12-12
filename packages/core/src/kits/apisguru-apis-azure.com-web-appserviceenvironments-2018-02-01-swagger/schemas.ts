/** Zod input schemas for the App Service Environments MCP tools. */
import { z } from "zod";

const NAME_MAX = 90;
const TEXT_MAX = 1_024;

/** Azure subscription identifier. */
export const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Your Azure subscription ID (GUID-formatted string)");

/** Resource group name. */
export const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(NAME_MAX)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group to which the resource belongs");

/** App Service Environment name. */
export const environmentNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the App Service Environment");

/** Worker pool name. */
export const workerPoolNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the worker pool");

/** Instance name inside a worker pool. */
export const instanceNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the instance in the worker pool");

/** Diagnostics item name. */
export const diagnosticsNameSchema = z.string().min(1).max(NAME_MAX).describe("Name of the diagnostics item");

/** API version override. */
export const apiVersionSchema = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[0-9]{4}-[0-9]{2}-[0-9]{2}(-preview)?$/)
  .describe("API version override (defaults to 2018-02-01)");

/** Include instance details flag. */
export const detailsSchema = z.boolean().describe("Specify true to include instance details");

/** OData filter expression. */
export const filterSchema = z
  .string()
  .min(1)
  .max(TEXT_MAX)
  .describe("OData filter, e.g. (name.value eq 'Metric1') and startTime eq 2014-01-01T00:00:00Z");

/** Comma separated property list. */
export const propertiesToIncludeSchema = z
  .string()
  .min(1)
  .max(TEXT_MAX)
  .describe("Comma separated list of app properties to include");

/** Metrics query timestamp. */
export const timestampSchema = z.string().min(1).max(64).describe("Metrics query timestamp");

/** Metrics time grain. */
export const timeGrainSchema = z.string().min(1).max(64).describe("Time granularity of the metrics query");

/** Force delete flag. */
export const forceDeleteSchema = z.boolean().describe("Force the deletion even if resources remain");

const shortTextSchema = z.string().max(TEXT_MAX);

const nameValuePairSchema = z.object({ name: shortTextSchema.optional(), value: shortTextSchema.optional() }).strict();

/** Virtual network profile input. */
export const virtualNetworkSchema = z
  .object({
    id: shortTextSchema.optional().describe("Resource id of the Virtual Network"),
    name: shortTextSchema.optional(),
    subnet: shortTextSchema.optional(),
    type: shortTextSchema.optional(),
  })
  .strict();

/** Worker pool input. */
export const workerPoolSchema = z
  .object({
    computeMode: z.enum(["Shared", "Dedicated", "Dynamic"]).optional(),
    instanceNames: z.array(z.string().max(NAME_MAX)).max(1_000).optional(),
    workerCount: z.number().int().optional().describe("Number of instances in the worker pool"),
    workerSize: shortTextSchema.optional().describe("VM size of the worker pool instances"),
    workerSizeId: z.number().int().optional(),
  })
  .strict();

const skuSchema = z
  .object({
    capacity: z.number().int().optional(),
    family: shortTextSchema.optional(),
    locations: z.array(z.string().max(NAME_MAX)).max(1_000).optional(),
    name: shortTextSchema.optional(),
    size: shortTextSchema.optional(),
    tier: shortTextSchema.optional(),
  })
  .strict();

/** Worker pool ARM resource input. */
export const workerPoolResourceSchema = z
  .object({
    id: shortTextSchema.optional(),
    kind: shortTextSchema.optional(),
    name: shortTextSchema.optional(),
    type: shortTextSchema.optional(),
    properties: workerPoolSchema.optional(),
    sku: skuSchema.optional(),
  })
  .strict();

const environmentPropertiesSchema = z
  .object({
    apiManagementAccountId: shortTextSchema.optional(),
    clusterSettings: z.array(nameValuePairSchema).max(1_000).optional(),
    dnsSuffix: shortTextSchema.optional(),
    dynamicCacheEnabled: z.boolean().optional(),
    frontEndScaleFactor: z.number().int().optional(),
    hasLinuxWorkers: z.boolean().optional(),
    internalLoadBalancingMode: z.enum(["None", "Web", "Publishing"]).optional(),
    ipsslAddressCount: z.number().int().optional(),
    multiRoleCount: z.number().int().optional(),
    multiSize: shortTextSchema.optional(),
    name: shortTextSchema.optional(),
    sslCertKeyVaultId: shortTextSchema.optional(),
    sslCertKeyVaultSecretName: shortTextSchema.optional(),
    suspended: z.boolean().optional(),
    userWhitelistedIpRanges: z.array(z.string().max(NAME_MAX)).max(1_000).optional(),
    virtualNetwork: virtualNetworkSchema.optional(),
    vnetName: shortTextSchema.optional(),
    vnetResourceGroupName: shortTextSchema.optional(),
    vnetSubnetName: shortTextSchema.optional(),
    workerPools: z.array(workerPoolSchema).max(100).optional(),
  })
  .strict();

/** Full App Service Environment resource input. */
export const environmentResourceSchema = z
  .object({
    id: shortTextSchema.optional(),
    kind: shortTextSchema.optional(),
    location: z.string().min(1).max(NAME_MAX).describe("Resource Location"),
    name: shortTextSchema.optional(),
    tags: z.record(z.string().max(TEXT_MAX)).optional(),
    type: shortTextSchema.optional(),
    properties: environmentPropertiesSchema.optional(),
  })
  .strict();

/** Patch payload for an App Service Environment. */
export const environmentPatchSchema = z
  .object({
    id: shortTextSchema.optional(),
    kind: shortTextSchema.optional(),
    name: shortTextSchema.optional(),
    type: shortTextSchema.optional(),
    properties: environmentPropertiesSchema.optional(),
  })
  .strict();
