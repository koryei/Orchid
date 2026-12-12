/**
 * Bounded Zod schemas for the MCP surface of the DRS SDK.
 *
 * Every schema bounds its strings and collections, every record rejects
 * prototype polluting keys, and the tool schema of an operation is assembled
 * from its path parameters plus its registered body fields, so no schema is
 * typed out by hand twice.
 */
import { z } from "zod";
import { isControlFree } from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/guards";
import { pathParamNames } from "./client";
import type { EndpointSpec } from "@factory/core/kits/apisguru-apis-amazonaws.com-drs-2020-02-26-openapi/types";

/** A bounded string that carries no CRLF / NUL characters. */
export function safeString(max: number, label: string): z.ZodType<string> {
  return z
    .string()
    .max(max)
    .refine(isControlFree, `${label} must not contain control characters`);
}

const DANGEROUS_KEYS: readonly string[] = ["__proto__", "constructor", "prototype"];

export const sourceServerIDSchema = z
  .string()
  .max(64)
  .regex(/^s-[0-9a-zA-Z]{17}$/)
  .describe("Source Server ID, for example s-1234567890abcdef0.");

export const recoveryInstanceIDSchema = z
  .string()
  .max(64)
  .regex(/^i-[0-9a-fA-F]{8,}$/)
  .describe("Recovery Instance ID (an EC2 instance id), for example i-0123456789abcdef0.");

export const sourceNetworkIDSchema = z
  .string()
  .max(64)
  .regex(/^sn-[0-9a-zA-Z]{17}$/)
  .describe("Source Network ID, for example sn-1234567890abcdef0.");

export const jobIDSchema = z
  .string()
  .max(64)
  .regex(/^drsjob-[0-9a-zA-Z]{17}$/)
  .describe("Job ID, for example drsjob-1234567890abcdef0.");

export const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:.{16,2044}$/)
  .refine(isControlFree, "ARN must not contain control characters")
  .describe("Amazon Resource Name of a DRS resource.");

export const launchConfigurationTemplateIDSchema = z
  .string()
  .max(64)
  .regex(/^lct-[0-9a-zA-Z]{17}$/)
  .describe("Launch Configuration Template ID, for example lct-1234567890abcdef0.");

export const replicationConfigurationTemplateIDSchema = z
  .string()
  .max(64)
  .regex(/^rct-[0-9a-zA-Z]{17}$/)
  .describe("Replication Configuration Template ID, for example rct-1234567890abcdef0.");

export const accountIDSchema = z
  .string()
  .max(12)
  .regex(/^[0-9]{12}$/)
  .describe("12 digit AWS account ID.");

export const awsRegionSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-z0-9-]+$/)
  .describe("AWS region name, for example us-east-1.");

const tagKeySchema = z
  .string()
  .max(256)
  .refine(isControlFree, "Tag key must not contain control characters")
  .refine((key) => !DANGEROUS_KEYS.includes(key), "Unsafe tag key");

export const tagsMapSchema = z
  .record(tagKeySchema, safeString(256, "Tag value"))
  .refine((tags) => Object.keys(tags).length <= 100, "Too many tags")
  .describe("Map of tag key to tag value.");

export const nextTokenSchema = z
  .string()
  .max(2048)
  .refine(isControlFree, "Pagination token must not contain control characters")
  .describe("Opaque pagination token from a previous truncated response.");

export const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return in this page.");

const timestampSchema = safeString(64, "Timestamp").describe("ISO-8601 timestamp.");

const launchDispositionSchema = z
  .enum(["STOPPED", "STARTED"])
  .describe("State of the Recovery Instance in EC2 after the recovery operation.");

const rightSizingSchema = z
  .enum(["NONE", "BASIC", "IN_AWS"])
  .describe("Target instance type right-sizing method.");

const dataPlaneRoutingSchema = z.enum(["PRIVATE_IP", "PUBLIC_IP"]);
const stagingDiskTypeSchema = z.enum(["GP2", "GP3", "ST1", "AUTO"]);
const ebsEncryptionSchema = z.enum(["DEFAULT", "CUSTOM", "NONE"]);

const licensingSchema = z
  .object({ osByol: z.boolean().optional().describe("Whether to bring your own license.") })
  .describe("Configuration of a machine's license.");

const pitPolicyRuleSchema = z
  .object({
    enabled: z.boolean().optional().describe("Whether this rule is enabled."),
    interval: z.number().int().min(1).describe("How often, in the chosen units, a snapshot is taken."),
    retentionDuration: z.number().int().min(1).describe("How long a snapshot is retained, in the chosen units."),
    ruleID: z.number().int().min(0).optional().describe("ID of the rule."),
    units: z.enum(["MINUTE", "HOUR", "DAY"]).describe("Units of the interval and retention duration."),
  })
  .describe("A rule of the point-in-time snapshot policy.");

const pitPolicySchema = z
  .array(pitPolicyRuleSchema)
  .min(1)
  .max(10)
  .describe("Point-in-time snapshot policy rules.");

const replicatedDiskSchema = z
  .object({
    deviceName: safeString(256, "Device name").optional().describe("Name of the device."),
    iops: z.number().int().min(0).optional().describe("Requested IOPS."),
    isBootDisk: z.boolean().optional().describe("Whether this disk is the boot disk."),
    stagingDiskType: z
      .enum(["AUTO", "GP2", "GP3", "IO1", "SC1", "ST1", "STANDARD"])
      .optional()
      .describe("Staging disk EBS volume type."),
    throughput: z.number().int().min(0).optional().describe("Throughput in MiB/s for gp3 volumes."),
  })
  .describe("Configuration of a disk to replicate.");

const securityGroupIDsSchema = z
  .array(z.string().max(64).regex(/^sg-[0-9a-fA-F]{8,}$/))
  .max(32)
  .describe("Security group IDs used by the replication server.");

const subnetIDSchema = z
  .string()
  .max(64)
  .regex(/^subnet-[0-9a-fA-F]{8,}$/)
  .describe("Subnet used by the replication staging area.");

const instanceTypeSchema = safeString(255, "Instance type").describe(
  "EC2 instance type of the replication server."
);

const paginationFields = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

/** Schema of every `{param}` placeholder, by parameter name. */
const PARAM_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  resourceArn: arnSchema,
};

/** Body fields of the operations that carry a structured payload. */
const BODY_SCHEMAS: Readonly<Record<string, Record<string, z.ZodTypeAny>>> = {
  AssociateSourceNetworkStack: {
    cfnStackName: safeString(128, "Stack name"),
    sourceNetworkID: sourceNetworkIDSchema,
  },
  CreateExtendedSourceServer: { sourceServerArn: arnSchema, tags: tagsMapSchema.optional() },
  CreateLaunchConfigurationTemplate: {
    copyPrivateIp: z.boolean().optional(),
    copyTags: z.boolean().optional(),
    exportBucketArn: arnSchema.optional(),
    launchDisposition: launchDispositionSchema.optional(),
    licensing: licensingSchema.optional(),
    tags: tagsMapSchema.optional(),
    targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
  },
  CreateReplicationConfigurationTemplate: {
    associateDefaultSecurityGroup: z.boolean(),
    autoReplicateNewDisks: z.boolean().optional(),
    bandwidthThrottling: z.number().int().min(0),
    createPublicIP: z.boolean(),
    dataPlaneRouting: dataPlaneRoutingSchema,
    defaultLargeStagingDiskType: stagingDiskTypeSchema,
    ebsEncryption: ebsEncryptionSchema,
    ebsEncryptionKeyArn: arnSchema.optional(),
    pitPolicy: pitPolicySchema,
    replicationServerInstanceType: instanceTypeSchema,
    replicationServersSecurityGroupsIDs: securityGroupIDsSchema,
    stagingAreaSubnetId: subnetIDSchema,
    stagingAreaTags: tagsMapSchema,
    tags: tagsMapSchema.optional(),
    useDedicatedReplicationServer: z.boolean(),
  },
  CreateSourceNetwork: {
    originAccountID: accountIDSchema,
    originRegion: awsRegionSchema,
    tags: tagsMapSchema.optional(),
    vpcID: z.string().max(64).regex(/^vpc-[0-9a-fA-F]{8,}$/),
  },
  DeleteJob: { jobID: jobIDSchema },
  DeleteLaunchConfigurationTemplate: {
    launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
  },
  DeleteRecoveryInstance: { recoveryInstanceID: recoveryInstanceIDSchema },
  DeleteReplicationConfigurationTemplate: {
    replicationConfigurationTemplateID: replicationConfigurationTemplateIDSchema,
  },
  DeleteSourceNetwork: { sourceNetworkID: sourceNetworkIDSchema },
  DeleteSourceServer: { sourceServerID: sourceServerIDSchema },
  DescribeJobLogItems: { jobID: jobIDSchema, ...paginationFields },
  DescribeJobs: {
    filters: z
      .object({
        fromDate: timestampSchema.optional(),
        jobIDs: z.array(jobIDSchema).max(1000).optional(),
        toDate: timestampSchema.optional(),
      })
      .optional(),
    ...paginationFields,
  },
  DescribeLaunchConfigurationTemplates: {
    launchConfigurationTemplateIDs: z.array(launchConfigurationTemplateIDSchema).max(1).optional(),
    ...paginationFields,
  },
  DescribeRecoveryInstances: {
    filters: z
      .object({
        recoveryInstanceIDs: z.array(recoveryInstanceIDSchema).max(200).optional(),
        sourceServerIDs: z.array(sourceServerIDSchema).max(200).optional(),
      })
      .optional(),
    ...paginationFields,
  },
  DescribeRecoverySnapshots: {
    filters: z
      .object({ fromDateTime: timestampSchema.optional(), toDateTime: timestampSchema.optional() })
      .optional(),
    ...paginationFields,
    order: z.enum(["ASC", "DESC"]).optional(),
    sourceServerID: sourceServerIDSchema,
  },
  DescribeReplicationConfigurationTemplates: {
    ...paginationFields,
    replicationConfigurationTemplateIDs: z
      .array(replicationConfigurationTemplateIDSchema)
      .max(200)
      .optional(),
  },
  DescribeSourceNetworks: {
    filters: z
      .object({
        originAccountID: accountIDSchema.optional(),
        originRegion: awsRegionSchema.optional(),
        sourceNetworkIDs: z.array(sourceNetworkIDSchema).max(100).optional(),
      })
      .optional(),
    ...paginationFields,
  },
  DescribeSourceServers: {
    filters: z
      .object({
        hardwareId: safeString(256, "Hardware id").optional(),
        sourceServerIDs: z.array(sourceServerIDSchema).max(200).optional(),
        stagingAccountIDs: z.array(accountIDSchema).max(200).optional(),
      })
      .optional(),
    ...paginationFields,
  },
  DisconnectRecoveryInstance: { recoveryInstanceID: recoveryInstanceIDSchema },
  DisconnectSourceServer: { sourceServerID: sourceServerIDSchema },
  ExportSourceNetworkCfnTemplate: { sourceNetworkID: sourceNetworkIDSchema },
  GetFailbackReplicationConfiguration: { recoveryInstanceID: recoveryInstanceIDSchema },
  GetLaunchConfiguration: { sourceServerID: sourceServerIDSchema },
  GetReplicationConfiguration: { sourceServerID: sourceServerIDSchema },
  ListExtensibleSourceServers: { ...paginationFields, stagingAccountID: accountIDSchema },
  ListStagingAccounts: { ...paginationFields },
  TagResource: { tags: tagsMapSchema },
  RetryDataReplication: { sourceServerID: sourceServerIDSchema },
  ReverseReplication: { recoveryInstanceID: recoveryInstanceIDSchema },
  StartFailbackLaunch: {
    recoveryInstanceIDs: z.array(recoveryInstanceIDSchema).min(1).max(200),
    tags: tagsMapSchema.optional(),
  },
  StartRecovery: {
    isDrill: z.boolean().optional(),
    sourceServers: z
      .array(
        z.object({
          recoverySnapshotID: safeString(256, "Snapshot id").optional(),
          sourceServerID: sourceServerIDSchema,
        })
      )
      .min(1)
      .max(200),
    tags: tagsMapSchema.optional(),
  },
  StartReplication: { sourceServerID: sourceServerIDSchema },
  StartSourceNetworkRecovery: {
    deployAsNew: z.boolean().optional(),
    sourceNetworks: z
      .array(
        z.object({
          cfnStackName: safeString(128, "Stack name").optional(),
          sourceNetworkID: sourceNetworkIDSchema,
        })
      )
      .min(1)
      .max(100),
    tags: tagsMapSchema.optional(),
  },
  StartSourceNetworkReplication: { sourceNetworkID: sourceNetworkIDSchema },
  StopFailback: { recoveryInstanceID: recoveryInstanceIDSchema },
  StopReplication: { sourceServerID: sourceServerIDSchema },
  StopSourceNetworkReplication: { sourceNetworkID: sourceNetworkIDSchema },
  TerminateRecoveryInstances: {
    recoveryInstanceIDs: z.array(recoveryInstanceIDSchema).min(1).max(200),
  },
  UntagResource: {
    tagKeys: z.array(tagKeySchema).min(1).max(50).describe("Tag keys to remove."),
  },
  UpdateFailbackReplicationConfiguration: {
    bandwidthThrottling: z.number().int().min(0).optional(),
    name: safeString(256, "Name").optional(),
    recoveryInstanceID: recoveryInstanceIDSchema,
    usePrivateIP: z.boolean().optional(),
  },
  UpdateLaunchConfiguration: {
    copyPrivateIp: z.boolean().optional(),
    copyTags: z.boolean().optional(),
    launchDisposition: launchDispositionSchema.optional(),
    licensing: licensingSchema.optional(),
    name: safeString(128, "Name").optional(),
    sourceServerID: sourceServerIDSchema,
    targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
  },
  UpdateLaunchConfigurationTemplate: {
    copyPrivateIp: z.boolean().optional(),
    copyTags: z.boolean().optional(),
    exportBucketArn: arnSchema.optional(),
    launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
    launchDisposition: launchDispositionSchema.optional(),
    licensing: licensingSchema.optional(),
    targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
  },
  UpdateReplicationConfiguration: {
    associateDefaultSecurityGroup: z.boolean().optional(),
    autoReplicateNewDisks: z.boolean().optional(),
    bandwidthThrottling: z.number().int().min(0).optional(),
    createPublicIP: z.boolean().optional(),
    dataPlaneRouting: dataPlaneRoutingSchema.optional(),
    defaultLargeStagingDiskType: stagingDiskTypeSchema.optional(),
    ebsEncryption: ebsEncryptionSchema.optional(),
    ebsEncryptionKeyArn: arnSchema.optional(),
    name: safeString(128, "Name").optional(),
    pitPolicy: pitPolicySchema.optional(),
    replicatedDisks: z.array(replicatedDiskSchema).max(60).optional(),
    replicationServerInstanceType: instanceTypeSchema.optional(),
    replicationServersSecurityGroupsIDs: securityGroupIDsSchema.optional(),
    sourceServerID: sourceServerIDSchema,
    stagingAreaSubnetId: subnetIDSchema.optional(),
    stagingAreaTags: tagsMapSchema.optional(),
    useDedicatedReplicationServer: z.boolean().optional(),
  },
  UpdateReplicationConfigurationTemplate: {
    arn: arnSchema.optional(),
    associateDefaultSecurityGroup: z.boolean().optional(),
    autoReplicateNewDisks: z.boolean().optional(),
    bandwidthThrottling: z.number().int().min(0).optional(),
    createPublicIP: z.boolean().optional(),
    dataPlaneRouting: dataPlaneRoutingSchema.optional(),
    defaultLargeStagingDiskType: stagingDiskTypeSchema.optional(),
    ebsEncryption: ebsEncryptionSchema.optional(),
    ebsEncryptionKeyArn: arnSchema.optional(),
    pitPolicy: pitPolicySchema.optional(),
    replicationConfigurationTemplateID: replicationConfigurationTemplateIDSchema,
    replicationServerInstanceType: instanceTypeSchema.optional(),
    replicationServersSecurityGroupsIDs: securityGroupIDsSchema.optional(),
    stagingAreaSubnetId: subnetIDSchema.optional(),
    stagingAreaTags: tagsMapSchema.optional(),
    useDedicatedReplicationServer: z.boolean().optional(),
  },
};

/**
 * Builds the strict input schema of one tool: its path parameters plus the
 * registered body fields of its operation.
 */
export function toolSchema(op: EndpointSpec): z.ZodType<Record<string, unknown>> {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(op.path)) {
    shape[name] = PARAM_SCHEMAS[name] ?? safeString(2048, name);
  }
  const body = BODY_SCHEMAS[op.operationId];
  if (body !== undefined) {
    Object.assign(shape, body);
    return z.object(shape).strict() as unknown as z.ZodType<Record<string, unknown>>;
  }
  const keys = z
    .string()
    .max(256)
    .refine((key) => !DANGEROUS_KEYS.includes(key), "Unsafe field name");
  return z
    .object(shape)
    .catchall(z.unknown())
    .refine((value) => Object.keys(value).every((key) => keys.safeParse(key).success), "Unsafe field name")
    .refine((value) => Object.keys(value).length <= 100, "Too many fields") as unknown as z.ZodType<
    Record<string, unknown>
  >;
}
