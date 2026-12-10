/**
 * Semantic MCP server for AWS Application Migration Service.
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Inputs are size-bounded before validation so a hostile payload cannot turn
 * schema validation into a denial of service.
 */
import { z } from "zod";
import {
  MgnClient,
  type AssociateSourceServersRequest,
  type CreateApplicationRequest,
  type CreateWaveRequest,
  type JsonObject,
  type QueryOptions,
  type StartCutoverRequest,
  type StartExportRequest,
  type StartImportRequest,
  type StartTestRequest,
  type TagResourceRequest,
  type TerminateTargetInstancesRequest,
} from "./client";
import { assertBoundedInput, redactSecrets } from "./security";

const accountIDSchema = z
  .string()
  .regex(/^[0-9]{12,}$/)
  .describe("AWS account ID, for example 123456789012.");

const applicationIDSchema = z
  .string()
  .regex(/^app-[0-9a-zA-Z]{17}$/)
  .describe("Application ID, for example app-1234567890abcdef0.");

const waveIDSchema = z
  .string()
  .regex(/^wave-[0-9a-zA-Z]{17}$/)
  .describe("Wave ID, for example wave-1234567890abcdef0.");

const sourceServerIDSchema = z
  .string()
  .regex(/^s-[0-9a-zA-Z]{17}$/)
  .describe("Source Server ID, for example s-1234567890abcdef0.");

const launchConfigurationTemplateIDSchema = z
  .string()
  .regex(/^lct-[0-9a-zA-Z]{17}$/)
  .describe("Launch Configuration Template ID, for example lct-1234567890abcdef0.");

const replicationConfigurationTemplateIDSchema = z
  .string()
  .regex(/^rct-[0-9a-zA-Z]{17}$/)
  .describe("Replication Configuration Template ID, for example rct-1234567890abcdef0.");

const jobIDSchema = z
  .string()
  .regex(/^mgnjob-[0-9a-zA-Z]{17}$/)
  .describe("Job ID, for example mgnjob-1234567890abcdef0.");

const exportIDSchema = z
  .string()
  .regex(/^export-[0-9a-zA-Z]{17}$/)
  .describe("Export ID, for example export-1234567890abcdef0.");

const importIDSchema = z
  .string()
  .regex(/^import-[0-9a-zA-Z]{17}$/)
  .describe("Import ID, for example import-1234567890abcdef0.");

const vcenterClientIDSchema = z
  .string()
  .regex(/^vcc-[0-9a-zA-Z]{17}$/)
  .describe("vCenter client ID, for example vcc-1234567890abcdef0.");

const arnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("Amazon Resource Name of an MGN resource.");

const tagsMapSchema = z
  .record(z.string().max(256))
  .refine((tags) => Object.keys(tags).length <= 50, { message: "at most 50 tags" })
  .describe("Map of tag key to tag value, at most 50 entries.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("Opaque pagination token from a previous truncated response.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("Maximum number of items to return in this page.");

const sourceServerIDsSchema = z
  .array(sourceServerIDSchema)
  .min(1)
  .max(200)
  .describe("Source Server IDs to act upon.");

const paginationFields = {
  maxResults: maxResultsSchema.optional(),
  nextToken: nextTokenSchema.optional(),
};

const launchDispositionSchema = z
  .enum(["STOPPED", "STARTED"])
  .describe("Whether the target instance is stopped or started after launch.");

const rightSizingSchema = z
  .enum(["NONE", "BASIC"])
  .describe("Target instance type right-sizing method.");

const licensingSchema = z
  .object({ osByol: z.boolean().optional().describe("Bring your own license.") })
  .describe("Configuration of a machine's license.");

const postLaunchActionsSchema = z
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

const launchTemplateDiskConfSchema = z
  .object({
    iops: z.number().int().min(100).max(64000).optional(),
    throughput: z.number().int().min(125).max(1000).optional(),
    volumeType: z.enum(["io1", "io2", "gp3", "gp2", "st1", "sc1", "standard"]).optional(),
  })
  .describe("Launch template disk configuration.");

const replicatedDiskSchema = z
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

const securityGroupIDsSchema = z
  .array(z.string().regex(/^sg-[0-9a-fA-F]{8,}$/))
  .max(32)
  .describe("Security group IDs used by the replication server.");

const subnetIDSchema = z
  .string()
  .regex(/^subnet-[0-9a-fA-F]{8,}$/)
  .describe("Subnet ID of the replication staging area.");

const replicationServerInstanceTypeSchema = z
  .string()
  .max(255)
  .describe("EC2 instance type of the replication server.");

const dataPlaneRoutingSchema = z.enum(["PRIVATE_IP", "PUBLIC_IP"]);
const stagingDiskTypeSchema = z.enum(["GP2", "ST1", "GP3"]);
const ebsEncryptionSchema = z.enum(["DEFAULT", "CUSTOM"]);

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
  readonly handler: (input: unknown, client?: MgnClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly run: (client: MgnClient, input: JsonObject) => Promise<unknown>;
}

let sharedClient: MgnClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MgnClient {
  if (sharedClient === null) {
    sharedClient = new MgnClient();
  }
  return sharedClient;
}

/**
 * Validates raw tool input and turns any failure into a message that names the
 * offending field but never echoes the supplied value back.
 */
function parseToolInput<S extends z.ZodTypeAny>(name: string, schema: S, input: unknown): z.output<S> {
  assertBoundedInput(input);
  const result = schema.safeParse(input);
  if (result.success) {
    return result.data;
  }
  const issue = result.error.issues[0];
  const path = issue === undefined ? "" : issue.path.join(".");
  const detail = issue === undefined ? "invalid input" : issue.message;
  throw new Error(redactSecrets(`Invalid input for ${name}${path === "" ? "" : ` at ${path}`}: ${detail}`));
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown, client?: MgnClient): Promise<unknown> => {
      const parsed = parseToolInput(spec.name, spec.inputSchema, input);
      return spec.run(client ?? getSharedClient(), parsed as unknown as JsonObject);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "ArchiveApplication",
    description: "Archive an Application so it can no longer be launched.",
    method: "POST",
    path: "/ArchiveApplication",
    inputSchema: z.object({ applicationID: applicationIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.archiveApplication(input),
  }),
  defineTool({
    name: "ArchiveWave",
    description: "Archive a Wave so it can no longer be used for migrations.",
    method: "POST",
    path: "/ArchiveWave",
    inputSchema: z.object({ waveID: waveIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.archiveWave(input),
  }),
  defineTool({
    name: "AssociateApplications",
    description: "Associate existing Applications with a Wave.",
    method: "POST",
    path: "/AssociateApplications",
    inputSchema: z.object({
      applicationIDs: z.array(applicationIDSchema).min(1).max(50),
      waveID: waveIDSchema,
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.associateApplications(input),
  }),
  defineTool({
    name: "AssociateSourceServers",
    description: "Associate Source Servers with an Application.",
    method: "POST",
    path: "/AssociateSourceServers",
    inputSchema: z.object({
      applicationID: applicationIDSchema,
      sourceServerIDs: z.array(sourceServerIDSchema).min(1).max(50),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.associateSourceServers(input as AssociateSourceServersRequest),
  }),
  defineTool({
    name: "ChangeServerLifeCycleState",
    description: "Set the lifecycle state of Source Servers to READY_FOR_TEST or READY_FOR_CUTOVER.",
    method: "POST",
    path: "/ChangeServerLifeCycleState",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      lifeCycle: z.object({
        state: z.enum(["READY_FOR_TEST", "READY_FOR_CUTOVER", "CUTOVER"]),
      }),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.changeServerLifeCycleState(input),
  }),
  defineTool({
    name: "CreateApplication",
    description: "Create a new Application grouping Source Servers and Waves.",
    method: "POST",
    path: "/CreateApplication",
    inputSchema: z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(600).optional(),
      tags: tagsMapSchema.optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.createApplication(input as CreateApplicationRequest),
  }),
  defineTool({
    name: "CreateLaunchConfigurationTemplate",
    description: "Create a new Launch Configuration Template for account-wide launch settings.",
    method: "POST",
    path: "/CreateLaunchConfigurationTemplate",
    inputSchema: z.object({
      associatePublicIpAddress: z.boolean().optional(),
      bootMode: z.enum(["LEGACY_BIOS", "UEFI"]).optional(),
      copyPrivateIp: z.boolean().optional(),
      copyTags: z.boolean().optional(),
      enableMapAutoTagging: z.boolean().optional(),
      largeVolumeConf: launchTemplateDiskConfSchema.optional(),
      launchDisposition: launchDispositionSchema.optional(),
      licensing: licensingSchema.optional(),
      mapAutoTaggingMpeID: z.string().max(256).optional(),
      postLaunchActions: postLaunchActionsSchema.optional(),
      smallVolumeConf: launchTemplateDiskConfSchema.optional(),
      smallVolumeMaxSize: z.number().int().min(0).optional(),
      tags: tagsMapSchema.optional(),
      targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
    }),
    run: (client, input) => client.createLaunchConfigurationTemplate(input),
  }),
  defineTool({
    name: "CreateReplicationConfigurationTemplate",
    description: "Create a new Replication Configuration Template for replication defaults.",
    method: "POST",
    path: "/CreateReplicationConfigurationTemplate",
    inputSchema: z.object({
      associateDefaultSecurityGroup: z.boolean(),
      bandwidthThrottling: z.number().int().min(0).max(10000),
      createPublicIP: z.boolean(),
      dataPlaneRouting: dataPlaneRoutingSchema,
      defaultLargeStagingDiskType: stagingDiskTypeSchema,
      ebsEncryption: ebsEncryptionSchema,
      ebsEncryptionKeyArn: z.string().min(20).max(2048).optional(),
      replicationServerInstanceType: replicationServerInstanceTypeSchema,
      replicationServersSecurityGroupsIDs: securityGroupIDsSchema,
      stagingAreaSubnetId: subnetIDSchema,
      stagingAreaTags: tagsMapSchema,
      tags: tagsMapSchema.optional(),
      useDedicatedReplicationServer: z.boolean(),
      useFipsEndpoint: z.boolean().optional(),
    }),
    run: (client, input) => client.createReplicationConfigurationTemplate(input),
  }),
  defineTool({
    name: "CreateWave",
    description: "Create a new Wave grouping Applications for staged migrations.",
    method: "POST",
    path: "/CreateWave",
    inputSchema: z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(600).optional(),
      tags: tagsMapSchema.optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.createWave(input as CreateWaveRequest),
  }),
  defineTool({
    name: "DeleteApplication",
    description: "Delete an Application; associated Source Servers must be disassociated first.",
    method: "POST",
    path: "/DeleteApplication",
    inputSchema: z.object({ applicationID: applicationIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.deleteApplication(input),
  }),
  defineTool({
    name: "DeleteJob",
    description: "Delete a single Job by ID.",
    method: "POST",
    path: "/DeleteJob",
    inputSchema: z.object({ jobID: jobIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.deleteJob(input),
  }),
  defineTool({
    name: "DeleteLaunchConfigurationTemplate",
    description: "Delete a single Launch Configuration Template by ID.",
    method: "POST",
    path: "/DeleteLaunchConfigurationTemplate",
    inputSchema: z.object({ launchConfigurationTemplateID: launchConfigurationTemplateIDSchema }),
    run: (client, input) => client.deleteLaunchConfigurationTemplate(input),
  }),
  defineTool({
    name: "DeleteReplicationConfigurationTemplate",
    description: "Delete a single Replication Configuration Template by ID.",
    method: "POST",
    path: "/DeleteReplicationConfigurationTemplate",
    inputSchema: z.object({
      replicationConfigurationTemplateID: replicationConfigurationTemplateIDSchema,
    }),
    run: (client, input) => client.deleteReplicationConfigurationTemplate(input),
  }),
  defineTool({
    name: "DeleteSourceServer",
    description: "Delete a single Source Server by ID; it must be disconnected first.",
    method: "POST",
    path: "/DeleteSourceServer",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.deleteSourceServer(input),
  }),
  defineTool({
    name: "DeleteVcenterClient",
    description: "Delete a given vCenter client by ID.",
    method: "POST",
    path: "/DeleteVcenterClient",
    inputSchema: z.object({ vcenterClientID: vcenterClientIDSchema }),
    run: (client, input) => client.deleteVcenterClient(input),
  }),
  defineTool({
    name: "DeleteWave",
    description: "Delete a Wave; associated Applications must be disassociated first.",
    method: "POST",
    path: "/DeleteWave",
    inputSchema: z.object({ waveID: waveIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.deleteWave(input),
  }),
  defineTool({
    name: "DescribeJobLogItems",
    description: "Retrieve detailed Job log items with pagination.",
    method: "POST",
    path: "/DescribeJobLogItems",
    inputSchema: z.object({ jobID: jobIDSchema, ...paginationFields }),
    run: (client, input) => client.describeJobLogItems(input, queryOf(input)),
  }),
  defineTool({
    name: "DescribeJobs",
    description: "Return a list of Jobs filtered by job IDs and creation date range.",
    method: "POST",
    path: "/DescribeJobs",
    inputSchema: z.object({
      filters: z
        .object({
          fromDate: z.string().optional(),
          jobIDs: z.array(jobIDSchema).max(1000).optional(),
          toDate: z.string().optional(),
        })
        .optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.describeJobs(input, queryOf(input)),
  }),
  defineTool({
    name: "DescribeLaunchConfigurationTemplates",
    description: "List Launch Configuration Templates, filtered by template IDs.",
    method: "POST",
    path: "/DescribeLaunchConfigurationTemplates",
    inputSchema: z.object({
      launchConfigurationTemplateIDs: z.array(launchConfigurationTemplateIDSchema).max(200).optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.describeLaunchConfigurationTemplates(input, queryOf(input)),
  }),
  defineTool({
    name: "DescribeReplicationConfigurationTemplates",
    description: "List Replication Configuration Templates, filtered by template IDs.",
    method: "POST",
    path: "/DescribeReplicationConfigurationTemplates",
    inputSchema: z.object({
      replicationConfigurationTemplateIDs: z
        .array(replicationConfigurationTemplateIDSchema)
        .max(200)
        .optional(),
      ...paginationFields,
    }),
    run: (client, input) =>
      client.describeReplicationConfigurationTemplates(input, queryOf(input)),
  }),
  defineTool({
    name: "DescribeSourceServers",
    description: "Retrieve all Source Servers or multiple Source Servers by ID.",
    method: "POST",
    path: "/DescribeSourceServers",
    inputSchema: z.object({
      filters: z
        .object({
          applicationIDs: z.array(applicationIDSchema).max(200).optional(),
          isArchived: z.boolean().optional(),
          lifeCycleStates: z
            .array(
              z.enum([
                "STOPPED",
                "NOT_READY",
                "READY_FOR_TEST",
                "TESTING",
                "READY_FOR_CUTOVER",
                "CUTTING_OVER",
                "CUTOVER",
                "DISCONNECTED",
                "DISCOVERED",
                "PENDING_INSTALLATION",
              ])
            )
            .max(10)
            .optional(),
          replicationTypes: z.array(z.enum(["AGENT_BASED", "SNAPSHOT_SHIPPING"])).max(2).optional(),
          sourceServerIDs: z.array(sourceServerIDSchema).max(200).optional(),
        })
        .optional(),
      accountID: accountIDSchema.optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.describeSourceServers(input, queryOf(input)),
  }),
  defineTool({
    name: "DescribeVcenterClients",
    description: "Return a list of the installed vCenter clients.",
    method: "GET",
    path: "/DescribeVcenterClients",
    inputSchema: z.object({ ...paginationFields }),
    run: (client, input) => client.describeVcenterClients(queryOf(input)),
  }),
  defineTool({
    name: "DisassociateApplications",
    description: "Disassociate Applications from a Wave.",
    method: "POST",
    path: "/DisassociateApplications",
    inputSchema: z.object({
      applicationIDs: z.array(applicationIDSchema).min(1).max(50),
      waveID: waveIDSchema,
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.disassociateApplications(input),
  }),
  defineTool({
    name: "DisassociateSourceServers",
    description: "Disassociate Source Servers from an Application.",
    method: "POST",
    path: "/DisassociateSourceServers",
    inputSchema: z.object({
      applicationID: applicationIDSchema,
      sourceServerIDs: z.array(sourceServerIDSchema).min(1).max(50),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.disassociateSourceServers(input as AssociateSourceServersRequest),
  }),
  defineTool({
    name: "DisconnectFromService",
    description: "Disconnect Source Servers from the service and stop their data replication.",
    method: "POST",
    path: "/DisconnectFromService",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.disconnectFromService(input),
  }),
  defineTool({
    name: "FinalizeCutover",
    description: "Finalize the cutover immediately for the given Source Servers.",
    method: "POST",
    path: "/FinalizeCutover",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.finalizeCutover(input),
  }),
  defineTool({
    name: "GetLaunchConfiguration",
    description: "Get the Launch Configuration of a Source Server.",
    method: "POST",
    path: "/GetLaunchConfiguration",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.getLaunchConfiguration(input),
  }),
  defineTool({
    name: "GetReplicationConfiguration",
    description: "Get the Replication Configuration of a Source Server.",
    method: "POST",
    path: "/GetReplicationConfiguration",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.getReplicationConfiguration(input),
  }),
  defineTool({
    name: "InitializeService",
    description: "Initialize Application Migration Service for the calling account.",
    method: "POST",
    path: "/InitializeService",
    inputSchema: z.object({}),
    run: (client) => client.initializeService(),
  }),
  defineTool({
    name: "ListApplications",
    description: "Retrieve all Applications or multiple Applications by ID.",
    method: "POST",
    path: "/ListApplications",
    inputSchema: z.object({
      filters: z
        .object({
          applicationIDs: z.array(applicationIDSchema).max(200).optional(),
          isArchived: z.boolean().optional(),
          waveIDs: z.array(waveIDSchema).max(200).optional(),
        })
        .optional(),
      accountID: accountIDSchema.optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.listApplications(input, queryOf(input)),
  }),
  defineTool({
    name: "ListExportErrors",
    description: "List the errors of a single export.",
    method: "POST",
    path: "/ListExportErrors",
    inputSchema: z.object({ exportID: exportIDSchema, ...paginationFields }),
    run: (client, input) => client.listExportErrors(input, queryOf(input)),
  }),
  defineTool({
    name: "ListExports",
    description: "List exports, optionally filtered by export IDs.",
    method: "POST",
    path: "/ListExports",
    inputSchema: z.object({
      filters: z.object({ exportIDs: z.array(exportIDSchema).max(10).optional() }).optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.listExports(input, queryOf(input)),
  }),
  defineTool({
    name: "ListImportErrors",
    description: "List the errors of a single import.",
    method: "POST",
    path: "/ListImportErrors",
    inputSchema: z.object({ importID: importIDSchema, ...paginationFields }),
    run: (client, input) => client.listImportErrors(input, queryOf(input)),
  }),
  defineTool({
    name: "ListImports",
    description: "List imports, optionally filtered by import IDs.",
    method: "POST",
    path: "/ListImports",
    inputSchema: z.object({
      filters: z.object({ importIDs: z.array(importIDSchema).max(10).optional() }).optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.listImports(input, queryOf(input)),
  }),
  defineTool({
    name: "ListManagedAccounts",
    description: "List the accounts managed by this account.",
    method: "POST",
    path: "/ListManagedAccounts",
    inputSchema: z.object({ ...paginationFields }),
    run: (client, input) => client.listManagedAccounts(input, queryOf(input)),
  }),
  defineTool({
    name: "ListSourceServerActions",
    description: "List the post migration custom actions of a Source Server.",
    method: "POST",
    path: "/ListSourceServerActions",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      filters: z.object({ actionIDs: z.array(z.string()).max(100).optional() }).optional(),
      accountID: accountIDSchema.optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.listSourceServerActions(input, queryOf(input)),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "List all tags of a resource identified by its ARN.",
    method: "GET",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema }),
    run: (client, input) => client.listTagsForResource(String(input.resourceArn)),
  }),
  defineTool({
    name: "TagResource",
    description: "Add or overwrite the specified tags of a resource identified by its ARN.",
    method: "POST",
    path: "/tags/{resourceArn}",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagsMapSchema }),
    run: (client, input) => client.tagResource(String(input.resourceArn), input as TagResourceRequest),
  }),
  defineTool({
    name: "ListTemplateActions",
    description: "List the post migration custom actions of a Launch Configuration Template.",
    method: "POST",
    path: "/ListTemplateActions",
    inputSchema: z.object({
      launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
      filters: z.object({ actionIDs: z.array(z.string()).max(100).optional() }).optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.listTemplateActions(input, queryOf(input)),
  }),
  defineTool({
    name: "ListWaves",
    description: "Retrieve all Waves or multiple Waves by ID.",
    method: "POST",
    path: "/ListWaves",
    inputSchema: z.object({
      filters: z
        .object({
          isArchived: z.boolean().optional(),
          waveIDs: z.array(waveIDSchema).max(200).optional(),
        })
        .optional(),
      accountID: accountIDSchema.optional(),
      ...paginationFields,
    }),
    run: (client, input) => client.listWaves(input, queryOf(input)),
  }),
  defineTool({
    name: "MarkAsArchived",
    description: "Archive Source Servers by setting their isArchived property to true.",
    method: "POST",
    path: "/MarkAsArchived",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.markAsArchived(input),
  }),
  defineTool({
    name: "PauseReplication",
    description: "Pause the replication of a Source Server.",
    method: "POST",
    path: "/PauseReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.pauseReplication(input),
  }),
  defineTool({
    name: "PutSourceServerAction",
    description: "Create or update a post migration custom action on a Source Server.",
    method: "POST",
    path: "/PutSourceServerAction",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      actionID: z.string().min(1).max(64),
      actionName: z.string().min(1).max(256),
      documentIdentifier: z.string().max(256),
      order: z.number().int().min(1001).max(10000),
      active: z.boolean().optional(),
      category: z
        .enum([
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
        ])
        .optional(),
      description: z.string().max(256).optional(),
      documentVersion: z.string().optional(),
      mustSucceedForCutover: z.boolean().optional(),
      timeoutSeconds: z.number().int().min(1).optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.putSourceServerAction(input),
  }),
  defineTool({
    name: "PutTemplateAction",
    description: "Create or update a post migration custom action on a Launch Configuration Template.",
    method: "POST",
    path: "/PutTemplateAction",
    inputSchema: z.object({
      launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
      actionID: z.string().min(1).max(64),
      actionName: z.string().max(256),
      documentIdentifier: z.string().max(256),
      order: z.number().int().min(1001).max(10000),
      active: z.boolean().optional(),
      category: z
        .enum([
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
        ])
        .optional(),
      description: z.string().max(256).optional(),
      documentVersion: z.string().optional(),
      mustSucceedForCutover: z.boolean().optional(),
      operatingSystem: z.string().regex(/^(linux|windows)$/).optional(),
      timeoutSeconds: z.number().int().min(1).optional(),
    }),
    run: (client, input) => client.putTemplateAction(input),
  }),
  defineTool({
    name: "RemoveSourceServerAction",
    description: "Remove a post migration custom action from a Source Server.",
    method: "POST",
    path: "/RemoveSourceServerAction",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      actionID: z.string().min(1).max(64),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.removeSourceServerAction(input),
  }),
  defineTool({
    name: "RemoveTemplateAction",
    description: "Remove a post migration custom action from a Launch Configuration Template.",
    method: "POST",
    path: "/RemoveTemplateAction",
    inputSchema: z.object({
      launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
      actionID: z.string().min(1).max(64),
    }),
    run: (client, input) => client.removeTemplateAction(input),
  }),
  defineTool({
    name: "ResumeReplication",
    description: "Resume the replication of a paused Source Server.",
    method: "POST",
    path: "/ResumeReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.resumeReplication(input),
  }),
  defineTool({
    name: "RetryDataReplication",
    description: "Restart the data replication initiation sequence for a Source Server.",
    method: "POST",
    path: "/RetryDataReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.retryDataReplication(input),
  }),
  defineTool({
    name: "StartCutover",
    description: "Launch Cutover instances for the given Source Servers.",
    method: "POST",
    path: "/StartCutover",
    inputSchema: z.object({
      sourceServerIDs: sourceServerIDsSchema,
      tags: tagsMapSchema.optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.startCutover(input as StartCutoverRequest),
  }),
  defineTool({
    name: "StartExport",
    description: "Start an export of the account inventory into an S3 bucket.",
    method: "POST",
    path: "/StartExport",
    inputSchema: z.object({
      s3Bucket: z.string().regex(/^[a-zA-Z0-9.\-_]{1,255}$/),
      s3Key: z.string().regex(/^[^\x00]{1,1020}\.csv$/),
      s3BucketOwner: accountIDSchema.optional(),
    }),
    run: (client, input) => client.startExport(input as StartExportRequest),
  }),
  defineTool({
    name: "StartImport",
    description: "Start an import of applications, waves and servers from an S3 object.",
    method: "POST",
    path: "/StartImport",
    inputSchema: z.object({
      s3BucketSource: z.object({
        s3Bucket: z.string().regex(/^[a-zA-Z0-9.\-_]{1,255}$/).optional(),
        s3BucketOwner: accountIDSchema.optional(),
        s3Key: z.string().regex(/^[^\x00]{1,1020}\.csv$/).optional(),
      }),
      clientToken: z.string().max(64).optional(),
    }),
    run: (client, input) => client.startImport(input as StartImportRequest),
  }),
  defineTool({
    name: "StartReplication",
    description: "Start replication for SNAPSHOT_SHIPPING Source Servers.",
    method: "POST",
    path: "/StartReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.startReplication(input),
  }),
  defineTool({
    name: "StartTest",
    description: "Launch Test instances for the given Source Servers.",
    method: "POST",
    path: "/StartTest",
    inputSchema: z.object({
      sourceServerIDs: sourceServerIDsSchema,
      tags: tagsMapSchema.optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.startTest(input as StartTestRequest),
  }),
  defineTool({
    name: "StopReplication",
    description: "Stop the replication of a Source Server.",
    method: "POST",
    path: "/StopReplication",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.stopReplication(input),
  }),
  defineTool({
    name: "TerminateTargetInstances",
    description: "Terminate the launched EC2 Test and Cutover instances of Source Servers.",
    method: "POST",
    path: "/TerminateTargetInstances",
    inputSchema: z.object({
      sourceServerIDs: sourceServerIDsSchema,
      tags: tagsMapSchema.optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.terminateTargetInstances(input as TerminateTargetInstancesRequest),
  }),
  defineTool({
    name: "UnarchiveApplication",
    description: "Unarchive an Application so it can be used again.",
    method: "POST",
    path: "/UnarchiveApplication",
    inputSchema: z.object({ applicationID: applicationIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.unarchiveApplication(input),
  }),
  defineTool({
    name: "UnarchiveWave",
    description: "Unarchive a Wave so it can be used again.",
    method: "POST",
    path: "/UnarchiveWave",
    inputSchema: z.object({ waveID: waveIDSchema, accountID: accountIDSchema.optional() }),
    run: (client, input) => client.unarchiveWave(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Delete the specified tag keys from a resource identified by its ARN.",
    method: "DELETE",
    path: "/tags/{resourceArn}#tagKeys",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string().max(256)).min(1).describe("Tag keys to remove."),
    }),
    run: (client, input) => client.untagResource(String(input.resourceArn), queryOf(input).tagKeys ?? []),
  }),
  defineTool({
    name: "UpdateApplication",
    description: "Update the name or description of an Application.",
    method: "POST",
    path: "/UpdateApplication",
    inputSchema: z.object({
      applicationID: applicationIDSchema,
      name: z.string().min(1).max(256).optional(),
      description: z.string().max(600).optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.updateApplication(input),
  }),
  defineTool({
    name: "UpdateLaunchConfiguration",
    description: "Update the Launch Configuration of a Source Server.",
    method: "POST",
    path: "/UpdateLaunchConfiguration",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      bootMode: z.enum(["LEGACY_BIOS", "UEFI"]).optional(),
      copyPrivateIp: z.boolean().optional(),
      copyTags: z.boolean().optional(),
      enableMapAutoTagging: z.boolean().optional(),
      launchDisposition: launchDispositionSchema.optional(),
      licensing: licensingSchema.optional(),
      mapAutoTaggingMpeID: z.string().max(256).optional(),
      name: z.string().max(128).optional(),
      postLaunchActions: postLaunchActionsSchema.optional(),
      targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.updateLaunchConfiguration(input),
  }),
  defineTool({
    name: "UpdateLaunchConfigurationTemplate",
    description: "Update an existing Launch Configuration Template by ID.",
    method: "POST",
    path: "/UpdateLaunchConfigurationTemplate",
    inputSchema: z.object({
      launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
      associatePublicIpAddress: z.boolean().optional(),
      bootMode: z.enum(["LEGACY_BIOS", "UEFI"]).optional(),
      copyPrivateIp: z.boolean().optional(),
      copyTags: z.boolean().optional(),
      enableMapAutoTagging: z.boolean().optional(),
      largeVolumeConf: launchTemplateDiskConfSchema.optional(),
      launchDisposition: launchDispositionSchema.optional(),
      licensing: licensingSchema.optional(),
      mapAutoTaggingMpeID: z.string().max(256).optional(),
      postLaunchActions: postLaunchActionsSchema.optional(),
      smallVolumeConf: launchTemplateDiskConfSchema.optional(),
      smallVolumeMaxSize: z.number().int().min(0).optional(),
      targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
    }),
    run: (client, input) => client.updateLaunchConfigurationTemplate(input),
  }),
  defineTool({
    name: "UpdateReplicationConfiguration",
    description: "Update the Replication Configuration of a Source Server.",
    method: "POST",
    path: "/UpdateReplicationConfiguration",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      associateDefaultSecurityGroup: z.boolean().optional(),
      bandwidthThrottling: z.number().int().min(0).max(10000).optional(),
      createPublicIP: z.boolean().optional(),
      dataPlaneRouting: dataPlaneRoutingSchema.optional(),
      defaultLargeStagingDiskType: stagingDiskTypeSchema.optional(),
      ebsEncryption: ebsEncryptionSchema.optional(),
      ebsEncryptionKeyArn: z.string().min(20).max(2048).optional(),
      name: z.string().max(128).optional(),
      replicatedDisks: z.array(replicatedDiskSchema).max(60).optional(),
      replicationServerInstanceType: replicationServerInstanceTypeSchema.optional(),
      replicationServersSecurityGroupsIDs: securityGroupIDsSchema.optional(),
      stagingAreaSubnetId: subnetIDSchema.optional(),
      stagingAreaTags: tagsMapSchema.optional(),
      useDedicatedReplicationServer: z.boolean().optional(),
      useFipsEndpoint: z.boolean().optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.updateReplicationConfiguration(input),
  }),
  defineTool({
    name: "UpdateReplicationConfigurationTemplate",
    description: "Update an existing Replication Configuration Template by ID.",
    method: "POST",
    path: "/UpdateReplicationConfigurationTemplate",
    inputSchema: z.object({
      replicationConfigurationTemplateID: replicationConfigurationTemplateIDSchema,
      arn: z.string().min(20).max(2048).optional(),
      associateDefaultSecurityGroup: z.boolean().optional(),
      bandwidthThrottling: z.number().int().min(0).max(10000).optional(),
      createPublicIP: z.boolean().optional(),
      dataPlaneRouting: dataPlaneRoutingSchema.optional(),
      defaultLargeStagingDiskType: stagingDiskTypeSchema.optional(),
      ebsEncryption: ebsEncryptionSchema.optional(),
      ebsEncryptionKeyArn: z.string().min(20).max(2048).optional(),
      replicationServerInstanceType: replicationServerInstanceTypeSchema.optional(),
      replicationServersSecurityGroupsIDs: securityGroupIDsSchema.optional(),
      stagingAreaSubnetId: subnetIDSchema.optional(),
      stagingAreaTags: tagsMapSchema.optional(),
      useDedicatedReplicationServer: z.boolean().optional(),
      useFipsEndpoint: z.boolean().optional(),
    }),
    run: (client, input) => client.updateReplicationConfigurationTemplate(input),
  }),
  defineTool({
    name: "UpdateSourceServerReplicationType",
    description: "Change a Source Server between AGENT_BASED and SNAPSHOT_SHIPPING replication.",
    method: "POST",
    path: "/UpdateSourceServerReplicationType",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      replicationType: z.enum(["AGENT_BASED", "SNAPSHOT_SHIPPING"]),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.updateSourceServerReplicationType(input),
  }),
  defineTool({
    name: "UpdateWave",
    description: "Update the name or description of a Wave.",
    method: "POST",
    path: "/UpdateWave",
    inputSchema: z.object({
      waveID: waveIDSchema,
      name: z.string().min(1).max(256).optional(),
      description: z.string().max(600).optional(),
      accountID: accountIDSchema.optional(),
    }),
    run: (client, input) => client.updateWave(input),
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
  client?: MgnClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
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
