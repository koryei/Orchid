/**
 * Semantic MCP server for AWS Elastic Disaster Recovery.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Hostile input hardening: every handler screens its raw input for prototype
 * polluting keys, excessive nesting, oversized strings and unbounded node
 * counts before Zod runs, every schema bounds its strings and collections, and
 * record schemas reject dangerous keys outright.
 */
import { z } from "zod";
import {
  DrsClient,
  type AssociateSourceNetworkStackRequest,
  type CreateExtendedSourceServerRequest,
  type CreateLaunchConfigurationTemplateRequest,
  type CreateReplicationConfigurationTemplateRequest,
  type CreateSourceNetworkRequest,
  type DeleteJobRequest,
  type DeleteLaunchConfigurationTemplateRequest,
  type DeleteReplicationConfigurationTemplateRequest,
  type DeleteSourceNetworkRequest,
  type DescribeJobLogItemsRequest,
  type DescribeJobsRequest,
  type DescribeLaunchConfigurationTemplatesRequest,
  type DescribeRecoveryInstancesRequest,
  type DescribeRecoverySnapshotsRequest,
  type DescribeReplicationConfigurationTemplatesRequest,
  type DescribeSourceNetworksRequest,
  type DescribeSourceServersRequest,
  type ExportSourceNetworkCfnTemplateRequest,
  type JsonObject,
  type ListExtensibleSourceServersRequest,
  type QueryOptions,
  type StartFailbackLaunchRequest,
  type StartRecoveryRequest,
  type StartSourceNetworkRecoveryRequest,
  type StartSourceNetworkReplicationRequest,
  type StopSourceNetworkReplicationRequest,
  type TagResourceRequest,
  type TerminateRecoveryInstancesRequest,
  type UpdateFailbackReplicationConfigurationRequest,
  type UpdateLaunchConfigurationRequest,
  type UpdateLaunchConfigurationTemplateRequest,
  type UpdateReplicationConfigurationRequest,
  type UpdateReplicationConfigurationTemplateRequest,
} from "./client";
import { assertSafeJson, isControlFree, redactSecrets } from "./guards";

/** A bounded string that carries no CRLF / NUL characters. */
function safeString(max: number, label: string): z.ZodType<string> {
  return z
    .string()
    .max(max)
    .refine(isControlFree, `${label} must not contain control characters`);
}

const sourceServerIDSchema = z
  .string()
  .max(64)
  .regex(/^s-[0-9a-zA-Z]{17}$/)
  .describe("Source Server ID, for example s-1234567890abcdef0.");

const recoveryInstanceIDSchema = z
  .string()
  .max(64)
  .regex(/^i-[0-9a-fA-F]{8,}$/)
  .describe("Recovery Instance ID (an EC2 instance id), for example i-0123456789abcdef0.");

const sourceNetworkIDSchema = z
  .string()
  .max(64)
  .regex(/^sn-[0-9a-zA-Z]{17}$/)
  .describe("Source Network ID, for example sn-1234567890abcdef0.");

const jobIDSchema = z
  .string()
  .max(64)
  .regex(/^drsjob-[0-9a-zA-Z]{17}$/)
  .describe("Job ID, for example drsjob-1234567890abcdef0.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:.{16,2044}$/)
  .refine(isControlFree, "ARN must not contain control characters")
  .describe("Amazon Resource Name of a DRS resource.");

const launchConfigurationTemplateIDSchema = z
  .string()
  .max(64)
  .regex(/^lct-[0-9a-zA-Z]{17}$/)
  .describe("Launch Configuration Template ID, for example lct-1234567890abcdef0.");

const replicationConfigurationTemplateIDSchema = z
  .string()
  .max(64)
  .regex(/^rct-[0-9a-zA-Z]{17}$/)
  .describe("Replication Configuration Template ID, for example rct-1234567890abcdef0.");

const accountIDSchema = z
  .string()
  .max(12)
  .regex(/^[0-9]{12}$/)
  .describe("12 digit AWS account ID.");

const awsRegionSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-z0-9-]+$/)
  .describe("AWS region name, for example us-east-1.");

const DANGEROUS_KEYS = ["__proto__", "constructor", "prototype"];

const tagKeySchema = z
  .string()
  .max(256)
  .refine(isControlFree, "Tag key must not contain control characters")
  .refine((key) => !DANGEROUS_KEYS.includes(key), "Unsafe tag key");

const tagsMapSchema = z
  .record(tagKeySchema, safeString(256, "Tag value"))
  .refine((tags) => Object.keys(tags).length <= 100, "Too many tags")
  .describe("Map of tag key to tag value.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .refine(isControlFree, "Pagination token must not contain control characters")
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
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

const replicationServerInstanceTypeSchema = safeString(255, "Instance type").describe(
  "EC2 instance type of the replication server."
);

const paginationFields = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

function queryOf(input: JsonObject): QueryOptions {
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

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DrsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (client: DrsClient, input: JsonObject) => Promise<unknown>;
}

let sharedClient: DrsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DrsClient {
  if (sharedClient === null) {
    sharedClient = new DrsClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: DrsClient): Promise<unknown> => {
      assertSafeJson(input);
      let parsed: JsonObject;
      try {
        parsed = spec.inputSchema.parse(input) as JsonObject;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(redactSecrets(`Invalid input for ${spec.name}: ${message}`));
      }
      return spec.run(client ?? getSharedClient(), parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateSourceNetworkStack",
    description: "Associate a Source Network to an existing CloudFormation Stack.",
    method: "POST",
    path: "/AssociateSourceNetworkStack",
    inputSchema: z.object({
      cfnStackName: z
        .string()
        .min(1)
        .max(128)
        .refine(isControlFree, "Stack name must not contain control characters")
        .describe("CloudFormation template to associate."),
      sourceNetworkID: sourceNetworkIDSchema,
    }),
    run: (client, input) =>
      client.associateSourceNetworkStack(input as AssociateSourceNetworkStackRequest),
  }),
  defineTool({
    name: "CreateExtendedSourceServer",
    description: "Create an extended Source Server in the target account from a staging one.",
    method: "POST",
    path: "/CreateExtendedSourceServer",
    inputSchema: z.object({
      sourceServerArn: arnSchema,
      tags: tagsMapSchema.optional(),
    }),
    run: (client, input) => client.createExtendedSourceServer(input as CreateExtendedSourceServerRequest),
  }),
  defineTool({
    name: "CreateLaunchConfigurationTemplate",
    description: "Create a new Launch Configuration Template.",
    method: "POST",
    path: "/CreateLaunchConfigurationTemplate",
    inputSchema: z.object({
      copyPrivateIp: z.boolean().optional().describe("Copy private IP."),
      copyTags: z.boolean().optional().describe("Copy tags."),
      exportBucketArn: arnSchema.optional(),
      launchDisposition: launchDispositionSchema.optional(),
      licensing: licensingSchema.optional(),
      tags: tagsMapSchema.optional(),
      targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
    }),
    run: (client, input) =>
      client.createLaunchConfigurationTemplate(input as CreateLaunchConfigurationTemplateRequest),
  }),
  defineTool({
    name: "CreateReplicationConfigurationTemplate",
    description: "Create a new Replication Configuration Template.",
    method: "POST",
    path: "/CreateReplicationConfigurationTemplate",
    inputSchema: z.object({
      associateDefaultSecurityGroup: z.boolean().describe("Associate the default DRS security group."),
      autoReplicateNewDisks: z.boolean().optional(),
      bandwidthThrottling: z.number().int().min(0).describe("Outbound bandwidth limit in Mbps."),
      createPublicIP: z.boolean(),
      dataPlaneRouting: z.enum(["PRIVATE_IP", "PUBLIC_IP"]),
      defaultLargeStagingDiskType: z.enum(["GP2", "GP3", "ST1", "AUTO"]),
      ebsEncryption: z.enum(["DEFAULT", "CUSTOM", "NONE"]),
      ebsEncryptionKeyArn: arnSchema.optional(),
      pitPolicy: pitPolicySchema,
      replicationServerInstanceType: replicationServerInstanceTypeSchema,
      replicationServersSecurityGroupsIDs: securityGroupIDsSchema,
      stagingAreaSubnetId: subnetIDSchema,
      stagingAreaTags: tagsMapSchema,
      tags: tagsMapSchema.optional(),
      useDedicatedReplicationServer: z.boolean(),
    }),
    run: (client, input) =>
      client.createReplicationConfigurationTemplate(
        input as CreateReplicationConfigurationTemplateRequest
      ),
  }),
  defineTool({
    name: "CreateSourceNetwork",
    description: "Create a Source Network for a provided VPC ID.",
    method: "POST",
    path: "/CreateSourceNetwork",
    inputSchema: z.object({
      originAccountID: accountIDSchema,
      originRegion: awsRegionSchema,
      tags: tagsMapSchema.optional(),
      vpcID: z.string().max(64).regex(/^vpc-[0-9a-fA-F]{8,}$/).describe("VPC ID to protect."),
    }),
    run: (client, input) => client.createSourceNetwork(input as CreateSourceNetworkRequest),
  }),
  defineTool({
    name: "DeleteJob",
    description: "Delete a single Job by ID.",
    method: "POST",
    path: "/DeleteJob",
    inputSchema: z.object({ jobID: jobIDSchema }),
    run: (client, input) => client.deleteJob(input as DeleteJobRequest),
  }),
  defineTool({
    name: "DeleteLaunchConfigurationTemplate",
    description: "Delete a single Launch Configuration Template by ID.",
    method: "POST",
    path: "/DeleteLaunchConfigurationTemplate",
    inputSchema: z.object({ launchConfigurationTemplateID: launchConfigurationTemplateIDSchema }),
    run: (client, input) =>
      client.deleteLaunchConfigurationTemplate(input as DeleteLaunchConfigurationTemplateRequest),
  }),
  defineTool({
    name: "DeleteRecoveryInstance",
    description: "Delete a single Recovery Instance by ID; it must be disconnected first.",
    method: "POST",
    path: "/DeleteRecoveryInstance",
    inputSchema: z.object({ recoveryInstanceID: recoveryInstanceIDSchema }),
    run: (client, input) => client.deleteRecoveryInstance(input),
  }),
  defineTool({
    name: "DeleteReplicationConfigurationTemplate",
    description: "Delete a single Replication Configuration Template by ID.",
    method: "POST",
    path: "/DeleteReplicationConfigurationTemplate",
    inputSchema: z.object({
      replicationConfigurationTemplateID: replicationConfigurationTemplateIDSchema,
    }),
    run: (client, input) =>
      client.deleteReplicationConfigurationTemplate(
        input as DeleteReplicationConfigurationTemplateRequest
      ),
  }),
  defineTool({
    name: "DeleteSourceNetwork",
    description: "Delete a Source Network resource.",
    method: "POST",
    path: "/DeleteSourceNetwork",
    inputSchema: z.object({ sourceNetworkID: sourceNetworkIDSchema }),
    run: (client, input) => client.deleteSourceNetwork(input as DeleteSourceNetworkRequest),
  }),
  defineTool({
    name: "DeleteSourceServer",
    description: "Delete a single Source Server by ID; it must be disconnected first.",
    method: "POST",
    path: "/DeleteSourceServer",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema }),
    run: (client, input) => client.deleteSourceServer(input),
  }),
  defineTool({
    name: "DescribeJobLogItems",
    description: "Retrieve a detailed Job log with pagination.",
    method: "POST",
    path: "/DescribeJobLogItems",
    inputSchema: z.object({ jobID: jobIDSchema, ...paginationFields }),
    run: (client, input) =>
      client.describeJobLogItems(input as DescribeJobLogItemsRequest, queryOf(input)),
  }),
  defineTool({
    name: "DescribeJobs",
    description: "Return a list of Jobs filtered by job IDs and date range.",
    method: "POST",
    path: "/DescribeJobs",
    inputSchema: z.object({
      filters: z
        .object({
          fromDate: timestampSchema.optional(),
          jobIDs: z.array(jobIDSchema).max(1000).optional(),
          toDate: timestampSchema.optional(),
        })
        .optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.describeJobs(input as DescribeJobsRequest, queryOf(input)),
  }),
  defineTool({
    name: "DescribeLaunchConfigurationTemplates",
    description: "List Launch Configuration Templates, filtered by template IDs.",
    method: "POST",
    path: "/DescribeLaunchConfigurationTemplates",
    inputSchema: z.object({
      launchConfigurationTemplateIDs: z.array(launchConfigurationTemplateIDSchema).max(1).optional(),
      ...paginationFields,
    }),
    run: (client, input) =>
      client.describeLaunchConfigurationTemplates(
        input as DescribeLaunchConfigurationTemplatesRequest,
        queryOf(input)
      ),
  }),
  defineTool({
    name: "DescribeRecoveryInstances",
    description: "List all Recovery Instances or multiple Recovery Instances by ID.",
    method: "POST",
    path: "/DescribeRecoveryInstances",
    inputSchema: z.object({
      filters: z
        .object({
          recoveryInstanceIDs: z.array(recoveryInstanceIDSchema).max(200).optional(),
          sourceServerIDs: z.array(sourceServerIDSchema).max(200).optional(),
        })
        .optional(),
      ...paginationFields,
    }),
    run: (client, input) =>
      client.describeRecoveryInstances(input as DescribeRecoveryInstancesRequest, queryOf(input)),
  }),
  defineTool({
    name: "DescribeRecoverySnapshots",
    description: "List all Recovery Snapshots for a single Source Server.",
    method: "POST",
    path: "/DescribeRecoverySnapshots",
    inputSchema: z.object({
      filters: z
        .object({
          fromDateTime: timestampSchema.optional(),
          toDateTime: timestampSchema.optional(),
        })
        .optional(),
      ...paginationFields,
      order: z.enum(["ASC", "DESC"]).optional().describe("Sorted ordering of the snapshots."),
      sourceServerID: sourceServerIDSchema,
    }),
    run: (client, input) =>
      client.describeRecoverySnapshots(input as DescribeRecoverySnapshotsRequest, queryOf(input)),
  }),
  defineTool({
    name: "DescribeReplicationConfigurationTemplates",
    description: "List Replication Configuration Templates, filtered by template IDs.",
    method: "POST",
    path: "/DescribeReplicationConfigurationTemplates",
    inputSchema: z.object({
      ...paginationFields,
      replicationConfigurationTemplateIDs: z
        .array(replicationConfigurationTemplateIDSchema)
        .max(200)
        .optional(),
    }),
    run: (client, input) =>
      client.describeReplicationConfigurationTemplates(
        input as DescribeReplicationConfigurationTemplatesRequest,
        queryOf(input)
      ),
  }),
  defineTool({
    name: "DescribeSourceNetworks",
    description: "List all Source Networks or multiple Source Networks filtered by ID.",
    method: "POST",
    path: "/DescribeSourceNetworks",
    inputSchema: z.object({
      filters: z
        .object({
          originAccountID: accountIDSchema.optional(),
          originRegion: awsRegionSchema.optional(),
          sourceNetworkIDs: z.array(sourceNetworkIDSchema).max(100).optional(),
        })
        .optional(),
      ...paginationFields,
    }),
    run: (client, input) =>
      client.describeSourceNetworks(input as DescribeSourceNetworksRequest, queryOf(input)),
  }),
  defineTool({
    name: "DescribeSourceServers",
    description: "List all Source Servers or multiple Source Servers filtered by ID.",
    method: "POST",
    path: "/DescribeSourceServers",
    inputSchema: z.object({
      filters: z
        .object({
          hardwareId: safeString(256, "Hardware id").optional(),
          sourceServerIDs: z.array(sourceServerIDSchema).max(200).optional(),
          stagingAccountIDs: z.array(accountIDSchema).max(200).optional(),
        })
        .optional(),
      ...paginationFields,
    }),
    run: (client, input) =>
      client.describeSourceServers(input as DescribeSourceServersRequest, queryOf(input)),
  }),
  defineTool({
    name: "DisconnectRecoveryInstance",
    description: "Disconnect a Recovery Instance from Elastic Disaster Recovery.",
    method: "POST",
    path: "/DisconnectRecoveryInstance",
    inputSchema: z.object({ recoveryInstanceID: recoveryInstanceIDSchema }),
    run: (client, input) => client.disconnectRecoveryInstance(input),
  }),
  defineTool({
    name: "DisconnectSourceServer",
    description: "Disconnect a Source Server from Elastic Disaster Recovery.",
    method: "POST",
    path: "/DisconnectSourceServer",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema }),
    run: (client, input) => client.disconnectSourceServer(input),
  }),
  defineTool({
    name: "ExportSourceNetworkCfnTemplate",
    description: "Export the Source Network CloudFormation template to an S3 bucket.",
    method: "POST",
    path: "/ExportSourceNetworkCfnTemplate",
    inputSchema: z.object({ sourceNetworkID: sourceNetworkIDSchema }),
    run: (client, input) =>
      client.exportSourceNetworkCfnTemplate(input as ExportSourceNetworkCfnTemplateRequest),
  }),
  defineTool({
    name: "GetFailbackReplicationConfiguration",
    description: "Get the failback replication configuration of a Recovery Instance.",
    method: "POST",
    path: "/GetFailbackReplicationConfiguration",
    inputSchema: z.object({ recoveryInstanceID: recoveryInstanceIDSchema }),
    run: (client, input) => client.getFailbackReplicationConfiguration(input),
  }),
  defineTool({
    name: "GetLaunchConfiguration",
    description: "Get the Launch Configuration of a Source Server.",
    method: "POST",
    path: "/GetLaunchConfiguration",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema }),
    run: (client, input) => client.getLaunchConfiguration(input),
  }),
  defineTool({
    name: "GetReplicationConfiguration",
    description: "Get the Replication Configuration of a Source Server.",
    method: "POST",
    path: "/GetReplicationConfiguration",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema }),
    run: (client, input) => client.getReplicationConfiguration(input),
  }),
  defineTool({
    name: "InitializeService",
    description: "Initialize Elastic Disaster Recovery for the calling account.",
    method: "POST",
    path: "/InitializeService",
    inputSchema: z.object({}),
    run: (client) => client.initializeService(),
  }),
  defineTool({
    name: "ListExtensibleSourceServers",
    description: "List Source Servers on a staging account that are extensible.",
    method: "POST",
    path: "/ListExtensibleSourceServers",
    inputSchema: z.object({
      ...paginationFields,
      stagingAccountID: accountIDSchema,
    }),
    run: (client, input) =>
      client.listExtensibleSourceServers(input as ListExtensibleSourceServersRequest, queryOf(input)),
  }),
  defineTool({
    name: "ListStagingAccounts",
    description: "Return the staging accounts of existing extended Source Servers.",
    method: "GET",
    path: "/ListStagingAccounts",
    inputSchema: z.object({ ...paginationFields }),
    run: (client, input) => client.listStagingAccounts(queryOf(input)),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List all tags of an Elastic Disaster Recovery resource.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema }),
    run: (client, input) => client.listTagsForResource(String(input.resourceArn)),
  }),
  defineTool({
    name: "TagResource",
    description: "Add or overwrite the specified tags of a DRS resource.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagsMapSchema }),
    run: (client, input) =>
      client.tagResource(String(input.resourceArn), input as TagResourceRequest),
  }),
  defineTool({
    name: "RetryDataReplication",
    description: "Deprecated: retry the data replication of a Source Server.",
    method: "POST",
    path: "/RetryDataReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema }),
    run: (client, input) => client.retryDataReplication(input),
  }),
  defineTool({
    name: "ReverseReplication",
    description: "Reverse replication between origin and target region.",
    method: "POST",
    path: "/ReverseReplication",
    inputSchema: z.object({ recoveryInstanceID: recoveryInstanceIDSchema }),
    run: (client, input) => client.reverseReplication(input),
  }),
  defineTool({
    name: "StartFailbackLaunch",
    description: "Start a failback launch Job for the given Recovery Instances.",
    method: "POST",
    path: "/StartFailbackLaunch",
    inputSchema: z.object({
      recoveryInstanceIDs: z.array(recoveryInstanceIDSchema).min(1).max(200),
      tags: tagsMapSchema.optional(),
    }),
    run: (client, input) => client.startFailbackLaunch(input as StartFailbackLaunchRequest),
  }),
  defineTool({
    name: "StartRecovery",
    description: "Launch Recovery Instances for the specified Source Servers.",
    method: "POST",
    path: "/StartRecovery",
    inputSchema: z.object({
      isDrill: z.boolean().optional().describe("Whether this recovery is a drill."),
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
    }),
    run: (client, input) => client.startRecovery(input as StartRecoveryRequest),
  }),
  defineTool({
    name: "StartReplication",
    description: "Start replication for a stopped Source Server.",
    method: "POST",
    path: "/StartReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema }),
    run: (client, input) => client.startReplication(input),
  }),
  defineTool({
    name: "StartSourceNetworkRecovery",
    description: "Deploy a VPC for a Source Network and start a recovery Job.",
    method: "POST",
    path: "/StartSourceNetworkRecovery",
    inputSchema: z.object({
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
    }),
    run: (client, input) =>
      client.startSourceNetworkRecovery(input as StartSourceNetworkRecoveryRequest),
  }),
  defineTool({
    name: "StartSourceNetworkReplication",
    description: "Start replication for a Source Network.",
    method: "POST",
    path: "/StartSourceNetworkReplication",
    inputSchema: z.object({ sourceNetworkID: sourceNetworkIDSchema }),
    run: (client, input) =>
      client.startSourceNetworkReplication(input as StartSourceNetworkReplicationRequest),
  }),
  defineTool({
    name: "StopFailback",
    description: "Stop the failback process of a Recovery Instance.",
    method: "POST",
    path: "/StopFailback",
    inputSchema: z.object({ recoveryInstanceID: recoveryInstanceIDSchema }),
    run: (client, input) => client.stopFailback(input),
  }),
  defineTool({
    name: "StopReplication",
    description: "Stop replication for a Source Server.",
    method: "POST",
    path: "/StopReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema }),
    run: (client, input) => client.stopReplication(input),
  }),
  defineTool({
    name: "StopSourceNetworkReplication",
    description: "Stop replication for a Source Network.",
    method: "POST",
    path: "/StopSourceNetworkReplication",
    inputSchema: z.object({ sourceNetworkID: sourceNetworkIDSchema }),
    run: (client, input) =>
      client.stopSourceNetworkReplication(input as StopSourceNetworkReplicationRequest),
  }),
  defineTool({
    name: "TerminateRecoveryInstances",
    description: "Terminate the EC2 resources of the given Recovery Instances.",
    method: "POST",
    path: "/TerminateRecoveryInstances",
    inputSchema: z.object({
      recoveryInstanceIDs: z.array(recoveryInstanceIDSchema).min(1).max(200),
    }),
    run: (client, input) =>
      client.terminateRecoveryInstances(input as TerminateRecoveryInstancesRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Delete the specified tag keys from a DRS resource.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(tagKeySchema).min(1).max(50).describe("Tag keys to remove."),
    }),
    run: (client, input) =>
      client.untagResource(String(input.resourceArn), queryOf(input).tagKeys ?? []),
  }),
  defineTool({
    name: "UpdateFailbackReplicationConfiguration",
    description: "Update the failback replication configuration of a Recovery Instance.",
    method: "POST",
    path: "/UpdateFailbackReplicationConfiguration",
    inputSchema: z.object({
      bandwidthThrottling: z.number().int().min(0).optional(),
      name: safeString(256, "Name").optional(),
      recoveryInstanceID: recoveryInstanceIDSchema,
      usePrivateIP: z.boolean().optional(),
    }),
    run: (client, input) =>
      client.updateFailbackReplicationConfiguration(
        input as UpdateFailbackReplicationConfigurationRequest
      ),
  }),
  defineTool({
    name: "UpdateLaunchConfiguration",
    description: "Update the Launch Configuration of a Source Server.",
    method: "POST",
    path: "/UpdateLaunchConfiguration",
    inputSchema: z.object({
      copyPrivateIp: z.boolean().optional(),
      copyTags: z.boolean().optional(),
      launchDisposition: launchDispositionSchema.optional(),
      licensing: licensingSchema.optional(),
      name: safeString(128, "Name").optional(),
      sourceServerID: sourceServerIDSchema,
      targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
    }),
    run: (client, input) =>
      client.updateLaunchConfiguration(input as UpdateLaunchConfigurationRequest),
  }),
  defineTool({
    name: "UpdateLaunchConfigurationTemplate",
    description: "Update an existing Launch Configuration Template by ID.",
    method: "POST",
    path: "/UpdateLaunchConfigurationTemplate",
    inputSchema: z.object({
      copyPrivateIp: z.boolean().optional(),
      copyTags: z.boolean().optional(),
      exportBucketArn: arnSchema.optional(),
      launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
      launchDisposition: launchDispositionSchema.optional(),
      licensing: licensingSchema.optional(),
      targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
    }),
    run: (client, input) =>
      client.updateLaunchConfigurationTemplate(input as UpdateLaunchConfigurationTemplateRequest),
  }),
  defineTool({
    name: "UpdateReplicationConfiguration",
    description: "Update the Replication Configuration of a Source Server.",
    method: "POST",
    path: "/UpdateReplicationConfiguration",
    inputSchema: z.object({
      associateDefaultSecurityGroup: z.boolean().optional(),
      autoReplicateNewDisks: z.boolean().optional(),
      bandwidthThrottling: z.number().int().min(0).optional(),
      createPublicIP: z.boolean().optional(),
      dataPlaneRouting: z.enum(["PRIVATE_IP", "PUBLIC_IP"]).optional(),
      defaultLargeStagingDiskType: z.enum(["GP2", "GP3", "ST1", "AUTO"]).optional(),
      ebsEncryption: z.enum(["DEFAULT", "CUSTOM", "NONE"]).optional(),
      ebsEncryptionKeyArn: arnSchema.optional(),
      name: safeString(128, "Name").optional(),
      pitPolicy: pitPolicySchema.optional(),
      replicatedDisks: z.array(replicatedDiskSchema).max(60).optional(),
      replicationServerInstanceType: replicationServerInstanceTypeSchema.optional(),
      replicationServersSecurityGroupsIDs: securityGroupIDsSchema.optional(),
      sourceServerID: sourceServerIDSchema,
      stagingAreaSubnetId: subnetIDSchema.optional(),
      stagingAreaTags: tagsMapSchema.optional(),
      useDedicatedReplicationServer: z.boolean().optional(),
    }),
    run: (client, input) =>
      client.updateReplicationConfiguration(input as UpdateReplicationConfigurationRequest),
  }),
  defineTool({
    name: "UpdateReplicationConfigurationTemplate",
    description: "Update a Replication Configuration Template by ID.",
    method: "POST",
    path: "/UpdateReplicationConfigurationTemplate",
    inputSchema: z.object({
      arn: arnSchema.optional(),
      associateDefaultSecurityGroup: z.boolean().optional(),
      autoReplicateNewDisks: z.boolean().optional(),
      bandwidthThrottling: z.number().int().min(0).optional(),
      createPublicIP: z.boolean().optional(),
      dataPlaneRouting: z.enum(["PRIVATE_IP", "PUBLIC_IP"]).optional(),
      defaultLargeStagingDiskType: z.enum(["GP2", "GP3", "ST1", "AUTO"]).optional(),
      ebsEncryption: z.enum(["DEFAULT", "CUSTOM", "NONE"]).optional(),
      ebsEncryptionKeyArn: arnSchema.optional(),
      pitPolicy: pitPolicySchema.optional(),
      replicationConfigurationTemplateID: replicationConfigurationTemplateIDSchema,
      replicationServerInstanceType: replicationServerInstanceTypeSchema.optional(),
      replicationServersSecurityGroupsIDs: securityGroupIDsSchema.optional(),
      stagingAreaSubnetId: subnetIDSchema.optional(),
      stagingAreaTags: tagsMapSchema.optional(),
      useDedicatedReplicationServer: z.boolean().optional(),
    }),
    run: (client, input) =>
      client.updateReplicationConfigurationTemplate(
        input as UpdateReplicationConfigurationTemplateRequest
      ),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DrsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${redactSecrets(name)}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
