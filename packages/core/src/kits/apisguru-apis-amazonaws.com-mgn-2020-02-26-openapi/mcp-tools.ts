/**
 * The MGN MCP tool catalogue: one declarative spec per OpenAPI operation.
 *
 * Each spec carries only a name, a description and its strict Zod input
 * schema; the wire method, path and handler are derived from the operation
 * table, so no endpoint is wired by hand.
 */
import { z } from "zod";
import type { ToolSpec } from "./mcp";
import {
  accountIDSchema,
  actionCategorySchema,
  applicationIDSchema,
  arnSchema,
  dataPlaneRoutingSchema,
  ebsEncryptionSchema,
  exportIDSchema,
  importIDSchema,
  jobIDSchema,
  launchConfigurationTemplateIDSchema,
  launchDispositionSchema,
  launchTemplateDiskConfSchema,
  licensingSchema,
  paginationFields,
  postLaunchActionsSchema,
  replicatedDiskSchema,
  replicationConfigurationTemplateIDSchema,
  replicationServerInstanceTypeSchema,
  rightSizingSchema,
  s3BucketSchema,
  s3KeySchema,
  securityGroupIDsSchema,
  sourceServerIDSchema,
  sourceServerIDsSchema,
  stagingDiskTypeSchema,
  subnetIDSchema,
  tagsMapSchema,
  vcenterClientIDSchema,
  waveIDSchema,
} from "./schemas";

const account = { accountID: accountIDSchema.optional() };
const tags = tagsMapSchema.optional();
const actionID = z.string().min(1).max(64);
const actionFilter = z.object({ actionIDs: z.array(z.string()).max(100).optional() }).optional();

export const MGN_TOOL_SPECS: readonly ToolSpec[] = [
  {
    name: "ArchiveApplication",
    description: "Archive an Application so it can no longer be launched.",
    inputSchema: z.object({ applicationID: applicationIDSchema, ...account }),
  },
  {
    name: "ArchiveWave",
    description: "Archive a Wave so it can no longer be used for migrations.",
    inputSchema: z.object({ waveID: waveIDSchema, ...account }),
  },
  {
    name: "AssociateApplications",
    description: "Associate existing Applications with a Wave.",
    inputSchema: z.object({
      applicationIDs: z.array(applicationIDSchema).min(1).max(50),
      waveID: waveIDSchema,
      ...account,
    }),
  },
  {
    name: "AssociateSourceServers",
    description: "Associate Source Servers with an Application.",
    inputSchema: z.object({
      applicationID: applicationIDSchema,
      sourceServerIDs: z.array(sourceServerIDSchema).min(1).max(50),
      ...account,
    }),
  },
  {
    name: "ChangeServerLifeCycleState",
    description: "Set the lifecycle state of Source Servers to READY_FOR_TEST or READY_FOR_CUTOVER.",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      lifeCycle: z.object({
        state: z.enum(["READY_FOR_TEST", "READY_FOR_CUTOVER", "CUTOVER"]),
      }),
      ...account,
    }),
  },
  {
    name: "CreateApplication",
    description: "Create a new Application grouping Source Servers and Waves.",
    inputSchema: z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(600).optional(),
      tags,
      ...account,
    }),
  },
  {
    name: "CreateLaunchConfigurationTemplate",
    description: "Create a new Launch Configuration Template for account-wide launch settings.",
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
      tags,
      targetInstanceTypeRightSizingMethod: rightSizingSchema.optional(),
    }),
  },
  {
    name: "CreateReplicationConfigurationTemplate",
    description: "Create a new Replication Configuration Template for replication defaults.",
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
      tags,
      useDedicatedReplicationServer: z.boolean(),
      useFipsEndpoint: z.boolean().optional(),
    }),
  },
  {
    name: "CreateWave",
    description: "Create a new Wave grouping Applications for staged migrations.",
    inputSchema: z.object({
      name: z.string().min(1).max(256),
      description: z.string().max(600).optional(),
      tags,
      ...account,
    }),
  },
  {
    name: "DeleteApplication",
    description: "Delete an Application; associated Source Servers must be disassociated first.",
    inputSchema: z.object({ applicationID: applicationIDSchema, ...account }),
  },
  {
    name: "DeleteJob",
    description: "Delete a single Job by ID.",
    inputSchema: z.object({ jobID: jobIDSchema, ...account }),
  },
  {
    name: "DeleteLaunchConfigurationTemplate",
    description: "Delete a single Launch Configuration Template by ID.",
    inputSchema: z.object({ launchConfigurationTemplateID: launchConfigurationTemplateIDSchema }),
  },
  {
    name: "DeleteReplicationConfigurationTemplate",
    description: "Delete a single Replication Configuration Template by ID.",
    inputSchema: z.object({
      replicationConfigurationTemplateID: replicationConfigurationTemplateIDSchema,
    }),
  },
  {
    name: "DeleteSourceServer",
    description: "Delete a single Source Server by ID; it must be disconnected first.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "DeleteVcenterClient",
    description: "Delete a given vCenter client by ID.",
    inputSchema: z.object({ vcenterClientID: vcenterClientIDSchema }),
  },
  {
    name: "DeleteWave",
    description: "Delete a Wave; associated Applications must be disassociated first.",
    inputSchema: z.object({ waveID: waveIDSchema, ...account }),
  },
  {
    name: "DescribeJobLogItems",
    description: "Retrieve detailed Job log items with pagination.",
    inputSchema: z.object({ jobID: jobIDSchema, ...paginationFields }),
  },
  {
    name: "DescribeJobs",
    description: "Return a list of Jobs filtered by job IDs and creation date range.",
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
  },
  {
    name: "DescribeLaunchConfigurationTemplates",
    description: "List Launch Configuration Templates, filtered by template IDs.",
    inputSchema: z.object({
      launchConfigurationTemplateIDs: z.array(launchConfigurationTemplateIDSchema).max(200).optional(),
      ...paginationFields,
    }),
  },
  {
    name: "DescribeReplicationConfigurationTemplates",
    description: "List Replication Configuration Templates, filtered by template IDs.",
    inputSchema: z.object({
      replicationConfigurationTemplateIDs: z
        .array(replicationConfigurationTemplateIDSchema)
        .max(200)
        .optional(),
      ...paginationFields,
    }),
  },
  {
    name: "DescribeSourceServers",
    description: "Retrieve all Source Servers or multiple Source Servers by ID.",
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
      ...account,
      ...paginationFields,
    }),
  },
  {
    name: "DescribeVcenterClients",
    description: "Return a list of the installed vCenter clients.",
    inputSchema: z.object({ ...paginationFields }),
  },
  {
    name: "DisassociateApplications",
    description: "Disassociate Applications from a Wave.",
    inputSchema: z.object({
      applicationIDs: z.array(applicationIDSchema).min(1).max(50),
      waveID: waveIDSchema,
      ...account,
    }),
  },
  {
    name: "DisassociateSourceServers",
    description: "Disassociate Source Servers from an Application.",
    inputSchema: z.object({
      applicationID: applicationIDSchema,
      sourceServerIDs: z.array(sourceServerIDSchema).min(1).max(50),
      ...account,
    }),
  },
  {
    name: "DisconnectFromService",
    description: "Disconnect Source Servers from the service and stop their data replication.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "FinalizeCutover",
    description: "Finalize the cutover immediately for the given Source Servers.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "GetLaunchConfiguration",
    description: "Get the Launch Configuration of a Source Server.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "GetReplicationConfiguration",
    description: "Get the Replication Configuration of a Source Server.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "InitializeService",
    description: "Initialize Application Migration Service for the calling account.",
    inputSchema: z.object({}),
  },
  {
    name: "ListApplications",
    description: "Retrieve all Applications or multiple Applications by ID.",
    inputSchema: z.object({
      filters: z
        .object({
          applicationIDs: z.array(applicationIDSchema).max(200).optional(),
          isArchived: z.boolean().optional(),
          waveIDs: z.array(waveIDSchema).max(200).optional(),
        })
        .optional(),
      ...account,
      ...paginationFields,
    }),
  },
  {
    name: "ListExportErrors",
    description: "List the errors of a single export.",
    inputSchema: z.object({ exportID: exportIDSchema, ...paginationFields }),
  },
  {
    name: "ListExports",
    description: "List exports, optionally filtered by export IDs.",
    inputSchema: z.object({
      filters: z.object({ exportIDs: z.array(exportIDSchema).max(10).optional() }).optional(),
      ...paginationFields,
    }),
  },
  {
    name: "ListImportErrors",
    description: "List the errors of a single import.",
    inputSchema: z.object({ importID: importIDSchema, ...paginationFields }),
  },
  {
    name: "ListImports",
    description: "List imports, optionally filtered by import IDs.",
    inputSchema: z.object({
      filters: z.object({ importIDs: z.array(importIDSchema).max(10).optional() }).optional(),
      ...paginationFields,
    }),
  },
  {
    name: "ListManagedAccounts",
    description: "List the accounts managed by this account.",
    inputSchema: z.object({ ...paginationFields }),
  },
  {
    name: "ListSourceServerActions",
    description: "List the post migration custom actions of a Source Server.",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      filters: actionFilter,
      ...account,
      ...paginationFields,
    }),
  },
  {
    name: "ListTagsForResource",
    description: "List all tags of a resource identified by its ARN.",
    inputSchema: z.object({ resourceArn: arnSchema }),
  },
  {
    name: "TagResource",
    description: "Add or overwrite the specified tags of a resource identified by its ARN.",
    inputSchema: z.object({ resourceArn: arnSchema, tags: tagsMapSchema }),
  },
  {
    name: "ListTemplateActions",
    description: "List the post migration custom actions of a Launch Configuration Template.",
    inputSchema: z.object({
      launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
      filters: actionFilter,
      ...paginationFields,
    }),
  },
  {
    name: "ListWaves",
    description: "Retrieve all Waves or multiple Waves by ID.",
    inputSchema: z.object({
      filters: z
        .object({
          isArchived: z.boolean().optional(),
          waveIDs: z.array(waveIDSchema).max(200).optional(),
        })
        .optional(),
      ...account,
      ...paginationFields,
    }),
  },
  {
    name: "MarkAsArchived",
    description: "Archive Source Servers by setting their isArchived property to true.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "PauseReplication",
    description: "Pause the replication of a Source Server.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "PutSourceServerAction",
    description: "Create or update a post migration custom action on a Source Server.",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      actionID,
      actionName: z.string().min(1).max(256),
      documentIdentifier: z.string().max(256),
      order: z.number().int().min(1001).max(10000),
      active: z.boolean().optional(),
      category: actionCategorySchema.optional(),
      description: z.string().max(256).optional(),
      documentVersion: z.string().optional(),
      mustSucceedForCutover: z.boolean().optional(),
      timeoutSeconds: z.number().int().min(1).optional(),
      ...account,
    }),
  },
  {
    name: "PutTemplateAction",
    description: "Create or update a post migration custom action on a Launch Configuration Template.",
    inputSchema: z.object({
      launchConfigurationTemplateID: launchConfigurationTemplateIDSchema,
      actionID,
      actionName: z.string().max(256),
      documentIdentifier: z.string().max(256),
      order: z.number().int().min(1001).max(10000),
      active: z.boolean().optional(),
      category: actionCategorySchema.optional(),
      description: z.string().max(256).optional(),
      documentVersion: z.string().optional(),
      mustSucceedForCutover: z.boolean().optional(),
      operatingSystem: z.string().regex(/^(linux|windows)$/).optional(),
      timeoutSeconds: z.number().int().min(1).optional(),
    }),
  },
  {
    name: "RemoveSourceServerAction",
    description: "Remove a post migration custom action from a Source Server.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, actionID, ...account }),
  },
  {
    name: "RemoveTemplateAction",
    description: "Remove a post migration custom action from a Launch Configuration Template.",
    inputSchema: z.object({ launchConfigurationTemplateID: launchConfigurationTemplateIDSchema, actionID }),
  },
  {
    name: "ResumeReplication",
    description: "Resume the replication of a paused Source Server.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "RetryDataReplication",
    description: "Restart the data replication initiation sequence for a Source Server.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "StartCutover",
    description: "Launch Cutover instances for the given Source Servers.",
    inputSchema: z.object({ sourceServerIDs: sourceServerIDsSchema, tags, ...account }),
  },
  {
    name: "StartExport",
    description: "Start an export of the account inventory into an S3 bucket.",
    inputSchema: z.object({
      s3Bucket: s3BucketSchema,
      s3Key: s3KeySchema,
      s3BucketOwner: accountIDSchema.optional(),
    }),
  },
  {
    name: "StartImport",
    description: "Start an import of applications, waves and servers from an S3 object.",
    inputSchema: z.object({
      s3BucketSource: z.object({
        s3Bucket: s3BucketSchema.optional(),
        s3BucketOwner: accountIDSchema.optional(),
        s3Key: s3KeySchema.optional(),
      }),
      clientToken: z.string().max(64).optional(),
    }),
  },
  {
    name: "StartReplication",
    description: "Start replication for SNAPSHOT_SHIPPING Source Servers.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "StartTest",
    description: "Launch Test instances for the given Source Servers.",
    inputSchema: z.object({ sourceServerIDs: sourceServerIDsSchema, tags, ...account }),
  },
  {
    name: "StopReplication",
    description: "Stop the replication of a Source Server.",
    inputSchema: z.object({ sourceServerID: sourceServerIDSchema, ...account }),
  },
  {
    name: "TerminateTargetInstances",
    description: "Terminate the launched EC2 Test and Cutover instances of Source Servers.",
    inputSchema: z.object({ sourceServerIDs: sourceServerIDsSchema, tags, ...account }),
  },
  {
    name: "UnarchiveApplication",
    description: "Unarchive an Application so it can be used again.",
    inputSchema: z.object({ applicationID: applicationIDSchema, ...account }),
  },
  {
    name: "UnarchiveWave",
    description: "Unarchive a Wave so it can be used again.",
    inputSchema: z.object({ waveID: waveIDSchema, ...account }),
  },
  {
    name: "UntagResource",
    description: "Delete the specified tag keys from a resource identified by its ARN.",
    inputSchema: z.object({
      resourceArn: arnSchema,
      tagKeys: z.array(z.string().max(256)).min(1).describe("Tag keys to remove."),
    }),
  },
  {
    name: "UpdateApplication",
    description: "Update the name or description of an Application.",
    inputSchema: z.object({
      applicationID: applicationIDSchema,
      name: z.string().min(1).max(256).optional(),
      description: z.string().max(600).optional(),
      ...account,
    }),
  },
  {
    name: "UpdateLaunchConfiguration",
    description: "Update the Launch Configuration of a Source Server.",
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
      ...account,
    }),
  },
  {
    name: "UpdateLaunchConfigurationTemplate",
    description: "Update an existing Launch Configuration Template by ID.",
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
  },
  {
    name: "UpdateReplicationConfiguration",
    description: "Update the Replication Configuration of a Source Server.",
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
      ...account,
    }),
  },
  {
    name: "UpdateReplicationConfigurationTemplate",
    description: "Update an existing Replication Configuration Template by ID.",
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
  },
  {
    name: "UpdateSourceServerReplicationType",
    description: "Change a Source Server between AGENT_BASED and SNAPSHOT_SHIPPING replication.",
    inputSchema: z.object({
      sourceServerID: sourceServerIDSchema,
      replicationType: z.enum(["AGENT_BASED", "SNAPSHOT_SHIPPING"]),
      ...account,
    }),
  },
  {
    name: "UpdateWave",
    description: "Update the name or description of a Wave.",
    inputSchema: z.object({
      waveID: waveIDSchema,
      name: z.string().min(1).max(256).optional(),
      description: z.string().max(600).optional(),
      ...account,
    }),
  },
];
