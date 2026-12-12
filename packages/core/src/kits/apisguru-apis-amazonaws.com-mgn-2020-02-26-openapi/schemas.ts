/**
 * Zod schemas of the MGN MCP tools.
 *
 * Every schema is strict about the fields the service documents, bounded on
 * the collections it accepts and derived from the identifier shapes of the
 * OpenAPI document, so a hostile payload is rejected before it reaches the
 * network.
 */
import { z } from "zod";
import type { JsonObject, QueryOptions } from "./types";

export const accountIDSchema = z
  .string()
  .regex(/^[0-9]{12,}$/)
  .describe("AWS account ID, for example 123456789012.");

export const applicationIDSchema = z
  .string()
  .regex(/^app-[0-9a-zA-Z]{17}$/)
  .describe("Application ID, for example app-1234567890abcdef0.");

export const waveIDSchema = z
  .string()
  .regex(/^wave-[0-9a-zA-Z]{17}$/)
  .describe("Wave ID, for example wave-1234567890abcdef0.");

export const sourceServerIDSchema = z
  .string()
  .regex(/^s-[0-9a-zA-Z]{17}$/)
  .describe("Source Server ID, for example s-1234567890abcdef0.");

export const launchConfigurationTemplateIDSchema = z
  .string()
  .regex(/^lct-[0-9a-zA-Z]{17}$/)
  .describe("Launch Configuration Template ID, for example lct-1234567890abcdef0.");

export const replicationConfigurationTemplateIDSchema = z
  .string()
  .regex(/^rct-[0-9a-zA-Z]{17}$/)
  .describe("Replication Configuration Template ID, for example rct-1234567890abcdef0.");

export const jobIDSchema = z
  .string()
  .regex(/^mgnjob-[0-9a-zA-Z]{17}$/)
  .describe("Job ID, for example mgnjob-1234567890abcdef0.");

export const exportIDSchema = z
  .string()
  .regex(/^export-[0-9a-zA-Z]{17}$/)
  .describe("Export ID, for example export-1234567890abcdef0.");

export const importIDSchema = z
  .string()
  .regex(/^import-[0-9a-zA-Z]{17}$/)
  .describe("Import ID, for example import-1234567890abcdef0.");

export const vcenterClientIDSchema = z
  .string()
  .regex(/^vcc-[0-9a-zA-Z]{17}$/)
  .describe("vCenter client ID, for example vcc-1234567890abcdef0.");

export const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name of an MGN resource.");

export const tagsMapSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 50, { message: "at most 50 tags" })
  .describe("Map of tag key to tag value, at most 50 entries.");

export const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("Opaque pagination token from a previous truncated response.");

export const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return in this page.");

export const sourceServerIDsSchema = z
  .array(sourceServerIDSchema)
  .min(1)
  .max(200)
  .describe("Source Server IDs to act upon.");

export const paginationFields = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

export const launchDispositionSchema = z
  .enum(["STOPPED", "STARTED"])
  .describe("Whether the target instance is stopped or started after launch.");

export const rightSizingSchema = z
  .enum(["NONE", "BASIC"])
  .describe("Target instance type right-sizing method.");

export const licensingSchema = z
  .object({ osByol: z.boolean().optional().describe("Bring your own license.") })
  .describe("Configuration of a machine's license.");

export const postLaunchActionsSchema = z
  .object({
    deployment: z.enum(["TEST_AND_CUTOVER", "CUTOVER_ONLY", "TEST_ONLY"]).optional(),
    s3LogBucket: z.string().min(3).max(63).optional(),
    s3OutputKeyPrefix: z.string().max(256).optional(),
    cloudWatchLogGroupName: z.string().min(1).max(512).optional(),
    ssmDocuments: z
      .array(
        z.object({
          actionName: z.string().max(256),
          ssmDocumentName: z.string().min(3).max(172),
          mustSucceedForCutover: z.boolean().optional(),
          timeoutSeconds: z.number().int().min(1).optional(),
        })
      )
      .max(10)
      .optional(),
  })
  .describe("Post launch actions executed on the Test or Cutover instance.");

export const launchTemplateDiskConfSchema = z
  .object({
    iops: z.number().int().min(100).max(64000).optional(),
    throughput: z.number().int().min(125).max(1000).optional(),
    volumeType: z.enum(["io1", "io2", "gp3", "gp2", "st1", "sc1", "standard"]).optional(),
  })
  .describe("Launch template disk configuration.");

export const replicatedDiskSchema = z
  .object({
    deviceName: z.string().max(256).optional(),
    iops: z.number().int().min(0).optional(),
    isBootDisk: z.boolean().optional(),
    stagingDiskType: z
      .enum(["AUTO", "GP2", "IO1", "SC1", "ST1", "STANDARD", "GP3", "IO2"])
      .optional(),
    throughput: z.number().int().min(0).optional(),
  })
  .describe("Configuration of a disk to replicate.");

export const securityGroupIDsSchema = z
  .array(z.string().regex(/^sg-[0-9a-fA-F]{8,}$/))
  .max(32)
  .describe("Security group IDs used by the replication server.");

export const subnetIDSchema = z
  .string()
  .regex(/^subnet-[0-9a-fA-F]{8,}$/)
  .describe("Subnet ID of the replication staging area.");

export const replicationServerInstanceTypeSchema = z
  .string()
  .max(255)
  .describe("EC2 instance type of the replication server.");

export const dataPlaneRoutingSchema = z.enum(["PRIVATE_IP", "PUBLIC_IP"]);
export const stagingDiskTypeSchema = z.enum(["GP2", "ST1", "GP3"]);
export const ebsEncryptionSchema = z.enum(["DEFAULT", "CUSTOM"]);

/** Bucket name accepted by the export and import operations. */
export const s3BucketSchema = z.string().regex(/^[a-zA-Z0-9.\-_]{1,255}$/);
/** Object key accepted by the export and import operations. */
export const s3KeySchema = z.string().regex(/^[^\x00]{1,1020}\.csv$/);

/** Action categories shared by the two post-migration action operations. */
export const actionCategorySchema = z.enum([
  "DISASTER_RECOVERY",
  "OPERATING_SYSTEM",
  "LICENSE_AND_SUBSCRIPTION",
  "VALIDATION",
  "OBSERVABILITY",
  "SECURITY",
  "NETWORKING",
  "CONFIGURATION",
  "BACKUP",
  "OTHER",
]);

/** Pulls pagination and tag values out of a validated tool input. */
export function queryOf(input: JsonObject): QueryOptions {
  const query: QueryOptions = {};
  if (typeof input.maxResults === "number") {
    query.maxResults = input.maxResults;
  }
  if (typeof input.nextToken === "string") {
    query.nextToken = input.nextToken;
  }
  if (Array.isArray(input.tagKeys)) {
    query.tagKeys = input.tagKeys.map((key) => String(key));
  }
  return query;
}
