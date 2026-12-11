/**
 * Semantic MCP server for Amazon FSx (2018-03-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  FsxClient,
  TARGET_PREFIX,
  type FsxOperationId,
  type FsxRequest,
  type JsonObject,
} from "./client";

const fileSystemIdSchema = z
  .string()
  .regex(/^fs-[0-9a-f]{8,}$/)
  .describe("Globally unique file system ID, e.g. fs-0123456789abcdef0.");

const volumeIdSchema = z
  .string()
  .regex(/^fsvol-[0-9a-f]{17,}$/)
  .describe("Volume ID, e.g. fsvol-0123456789abcdef0.");

const backupIdSchema = z
  .string()
  .regex(/^backup-[0-9a-f]{8,}$/)
  .describe("Backup ID, e.g. backup-0123456789abcdef0.");

const snapshotIdSchema = z
  .string()
  .regex(/^fsvolsnap-[0-9a-f]{17,}$/)
  .describe("Snapshot ID, e.g. fsvolsnap-0123456789abcdef0.");

const fileCacheIdSchema = z
  .string()
  .regex(/^fc-[0-9a-f]{8,}$/)
  .describe("Amazon File Cache ID, e.g. fc-0123456789abcdef0.");

const storageVirtualMachineIdSchema = z
  .string()
  .regex(/^svm-[0-9a-f]{17,}$/)
  .describe("Storage virtual machine ID, e.g. svm-0123456789abcdef0.");

const taskIdSchema = z
  .string()
  .regex(/^task-[0-9a-f]{17,}$/)
  .describe("Data repository task ID, e.g. task-0123456789abcdef0.");

const associationIdSchema = z
  .string()
  .regex(/^dra-[0-9a-f]{17,}$/)
  .describe("Data repository association ID, e.g. dra-0123456789abcdef0.");

const resourceArnSchema = z
  .string()
  .min(8)
  .max(512)
  .regex(/^arn:/)
  .describe("Amazon Resource Name of an FSx resource.");

const clientRequestTokenSchema = z
  .string()
  .min(1)
  .max(63)
  .describe("Idempotency token of up to 63 ASCII characters.");

const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key."),
    Value: z.string().min(0).max(256).describe("Tag value."),
  })
  .describe("A key/value tag.");

const tagsSchema = z.array(tagSchema).min(1).max(50).describe("Up to 50 tags.");

const aliasNameSchema = z
  .string()
  .min(4)
  .max(253)
  .describe("Fully qualified DNS alias name, e.g. accounting.corp.example.com.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .describe("Maximum number of items to return; the service may return fewer.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token from a previous truncated response.");

const paginationSchema = {
  MaxResults: maxResultsSchema.optional(),
  NextToken: nextTokenSchema.optional(),
};

const filterSchema = z
  .object({
    Name: z.string().min(1).describe("Filter name, e.g. file-system-id."),
    Values: z.array(z.string()).min(1).describe("Filter values."),
  })
  .describe("A name/value filter pair.");

const filtersSchema = z.array(filterSchema).describe("Filters narrowing the response.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: FsxClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: FsxClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: FsxOperationId;
  readonly description: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: FsxClient) => Promise<unknown>;
}

let sharedClient: FsxClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): FsxClient {
  if (sharedClient === null) {
    sharedClient = new FsxClient();
  }
  return sharedClient;
}

/** The OpenAPI path that selects an operation on the AWS JSON 1.1 wire protocol. */
export function operationPath(name: FsxOperationId): string {
  return `/#X-Amz-Target=${TARGET_PREFIX}.${name}`;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: "POST",
    path: operationPath(spec.name),
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: FsxClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateFileSystemAliases",
    description: "Associates one or more DNS aliases with an Amazon FSx for Windows File Server file system.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      Aliases: z.array(aliasNameSchema).min(1).max(50).describe("DNS aliases to associate."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.associateFileSystemAliases(input),
  }),
  defineTool({
    name: "CancelDataRepositoryTask",
    description: "Cancels a pending or executing Amazon FSx for Lustre data repository task.",
    inputSchema: z.object({ TaskId: taskIdSchema }),
    handler: (input, client) => client.cancelDataRepositoryTask(input),
  }),
  defineTool({
    name: "CopyBackup",
    description: "Copies a backup across or within Amazon Web Services Regions.",
    inputSchema: z.object({
      SourceBackupId: backupIdSchema,
      SourceRegion: z.string().min(1).max(20).optional().describe("Source region of the backup."),
      KmsKeyId: z.string().min(1).max(2048).optional().describe("KMS key used to encrypt the copy."),
      CopyTags: z.boolean().optional().describe("Copy source backup tags to the copy."),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.copyBackup(input),
  }),
  defineTool({
    name: "CreateBackup",
    description: "Creates a backup of a file system or volume.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema.optional(),
      VolumeId: volumeIdSchema.optional(),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createBackup(input),
  }),
  defineTool({
    name: "CreateDataRepositoryAssociation",
    description: "Links a file system directory to an Amazon S3 data repository.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      FileSystemPath: z.string().min(1).max(4096).optional().describe("File system path mapped 1-1 with the repository path."),
      DataRepositoryPath: z.string().min(3).max(4357).describe("Repository path such as s3://bucket/prefix/."),
      BatchImportMetaDataOnCreate: z.boolean().optional(),
      ImportedFileChunkSize: z.number().int().min(1).max(512000).optional(),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createDataRepositoryAssociation(input),
  }),
  defineTool({
    name: "CreateDataRepositoryTask",
    description: "Creates a data repository task that moves data between a file system and its repository.",
    inputSchema: z.object({
      Type: z
        .enum(["EXPORT_TO_REPOSITORY", "IMPORT_METADATA_FROM_REPOSITORY", "RELEASE_DATA_FROM_FILESYSTEM", "AUTO_RELEASE_DATA"])
        .describe("Kind of data repository task."),
      FileSystemId: fileSystemIdSchema,
      Paths: z.array(z.string().min(1)).max(100).optional().describe("Paths the task processes."),
      Report: z
        .object({
          Enabled: z.boolean().describe("Generate a completion report."),
          Path: z.string().min(3).max(4357).optional().describe("S3 path where the report is delivered."),
          Format: z.enum(["REPORT_CSV_20191124"]).optional(),
          Scope: z.enum(["FAILED_FILES_ONLY"]).optional(),
        })
        .describe("Completion report configuration."),
      CapacityToRelease: z.number().int().min(1).max(2147483647).optional(),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createDataRepositoryTask(input),
  }),
  defineTool({
    name: "CreateFileCache",
    description: "Creates a new Amazon File Cache resource.",
    inputSchema: z.object({
      FileCacheType: z.enum(["LUSTRE"]).describe("Cache type; must be LUSTRE."),
      FileCacheTypeVersion: z.string().min(1).max(20).describe("Lustre version; must be 2.12."),
      StorageCapacity: z.number().int().min(1200).max(2147483647).describe("Cache storage capacity in GiB."),
      SubnetIds: z.array(z.string().min(1)).min(1).max(50).describe("Subnet the cache is accessible from."),
      SecurityGroupIds: z.array(z.string().min(1)).max(50).optional(),
      LustreConfiguration: z
        .object({
          PerUnitStorageThroughput: z.number().int().min(12).max(1000).describe("MB/s/TiB; only 1000 is supported."),
          DeploymentType: z.enum(["CACHE_1"]),
          WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional(),
          MetadataConfiguration: z
            .object({ StorageCapacity: z.number().int().min(1).describe("Metadata storage capacity in GiB.") })
            .describe("Lustre MDT configuration."),
        })
        .describe("Lustre configuration for the cache."),
      CopyTagsToDataRepositoryAssociations: z.boolean().optional(),
      KmsKeyId: z.string().min(1).max(2048).optional(),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createFileCache(input),
  }),
  defineTool({
    name: "CreateFileSystem",
    description: "Creates a new, empty Amazon FSx file system.",
    inputSchema: z.object({
      FileSystemType: z.enum(["WINDOWS", "LUSTRE", "ONTAP", "OPENZFS"]).describe("Kind of file system to create."),
      StorageCapacity: z.number().int().min(0).max(2147483647).describe("Storage capacity in GiB."),
      SubnetIds: z.array(z.string().min(1)).min(1).max(50).describe("Subnets the file system is accessible from."),
      StorageType: z.enum(["SSD", "HDD"]).optional(),
      SecurityGroupIds: z.array(z.string().min(1)).max(50).optional(),
      KmsKeyId: z.string().min(1).max(2048).optional(),
      FileSystemTypeVersion: z.string().min(1).max(20).optional(),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
      WindowsConfiguration: z
        .object({
          ThroughputCapacity: z.number().int().min(8).describe("Throughput capacity in MB/s."),
          ActiveDirectoryId: z.string().min(12).max(12).optional(),
          DeploymentType: z.enum(["MULTI_AZ_1", "SINGLE_AZ_1", "SINGLE_AZ_2"]).optional(),
          PreferredSubnetId: z.string().min(1).optional(),
          WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional(),
          DailyAutomaticBackupStartTime: z.string().min(5).max(5).optional(),
          AutomaticBackupRetentionDays: z.number().int().min(0).max(90).optional(),
          CopyTagsToBackups: z.boolean().optional(),
          Aliases: z.array(aliasNameSchema).max(50).optional(),
        })
        .optional()
        .describe("Windows file system configuration."),
      LustreConfiguration: z
        .object({
          DeploymentType: z.enum(["SCRATCH_1", "SCRATCH_2", "PERSISTENT_1", "PERSISTENT_2"]).optional(),
          PerUnitStorageThroughput: z.number().int().min(12).max(1000).optional(),
          ImportPath: z.string().min(3).max(4357).optional(),
          ExportPath: z.string().min(3).max(4357).optional(),
          ImportedFileChunkSize: z.number().int().min(1).max(512000).optional(),
          WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional(),
          AutomaticBackupRetentionDays: z.number().int().min(0).max(90).optional(),
          DailyAutomaticBackupStartTime: z.string().min(5).max(5).optional(),
          DataCompressionType: z.enum(["NONE", "LZ4"]).optional(),
        })
        .optional()
        .describe("Lustre file system configuration."),
      OntapConfiguration: z
        .object({
          DeploymentType: z.enum(["MULTI_AZ_1", "SINGLE_AZ_1", "SINGLE_AZ_2"]),
          ThroughputCapacity: z.number().int().min(8).optional(),
          PreferredSubnetId: z.string().min(1).optional(),
          StorageCapacity: z.number().int().min(0).optional(),
        })
        .optional()
        .describe("ONTAP file system configuration."),
      OpenZFSConfiguration: z
        .object({
          DeploymentType: z.enum(["SINGLE_AZ_1", "SINGLE_AZ_2", "MULTI_AZ_1"]),
          ThroughputCapacity: z.number().int().min(8).optional(),
          PreferredSubnetId: z.string().min(1).optional(),
          StorageCapacity: z.number().int().min(0).optional(),
        })
        .optional()
        .describe("OpenZFS file system configuration."),
    }),
    handler: (input, client) => client.createFileSystem(input),
  }),
  defineTool({
    name: "CreateFileSystemFromBackup",
    description: "Creates a file system from an existing Amazon FSx backup.",
    inputSchema: z.object({
      BackupId: backupIdSchema,
      SubnetIds: z.array(z.string().min(1)).min(1).max(50).describe("Subnets the file system is accessible from."),
      SecurityGroupIds: z.array(z.string().min(1)).max(50).optional(),
      StorageType: z.enum(["SSD", "HDD"]).optional(),
      StorageCapacity: z.number().int().min(0).max(2147483647).optional(),
      KmsKeyId: z.string().min(1).max(2048).optional(),
      FileSystemTypeVersion: z.string().min(1).max(20).optional(),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createFileSystemFromBackup(input),
  }),
  defineTool({
    name: "CreateSnapshot",
    description: "Creates a snapshot of an existing Amazon FSx for OpenZFS volume.",
    inputSchema: z.object({
      Name: z.string().min(1).max(256).describe("Snapshot name."),
      VolumeId: volumeIdSchema,
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createSnapshot(input),
  }),
  defineTool({
    name: "CreateStorageVirtualMachine",
    description: "Creates a storage virtual machine (SVM) for an ONTAP file system.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      Name: z.string().min(1).max(47).describe("SVM name."),
      SvmAdminPassword: z.string().min(8).max(50).optional(),
      RootVolumeSecurityStyle: z.enum(["UNIX", "NTFS", "MIXED"]).optional(),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createStorageVirtualMachine(input),
  }),
  defineTool({
    name: "CreateVolume",
    description: "Creates an ONTAP or OpenZFS volume.",
    inputSchema: z.object({
      VolumeType: z.enum(["ONTAP", "OPENZFS"]).describe("Kind of volume to create."),
      Name: z.string().min(1).max(203).describe("Volume name."),
      OntapConfiguration: z
        .object({
          SizeInMegabytes: z.number().int().min(20).max(2147483647).optional(),
          StorageEfficiencyEnabled: z.boolean().optional(),
          StorageVirtualMachineId: storageVirtualMachineIdSchema.optional(),
          SecurityStyle: z.enum(["UNIX", "NTFS", "MIXED"]).optional(),
          JunctionPath: z.string().min(1).max(255).optional(),
          VolumeType: z.enum(["RW", "DP"]).optional(),
        })
        .optional()
        .describe("ONTAP volume configuration."),
      OpenZFSConfiguration: z
        .object({
          ParentVolumeId: volumeIdSchema.optional(),
          StorageCapacityQuotaGiB: z.number().int().min(0).optional(),
          StorageCapacityReservationGiB: z.number().int().min(0).optional(),
          DataCompressionType: z.enum(["NONE", "ZSTD", "LZ4"]).optional(),
          ReadOnly: z.boolean().optional(),
        })
        .optional()
        .describe("OpenZFS volume configuration."),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createVolume(input),
  }),
  defineTool({
    name: "CreateVolumeFromBackup",
    description: "Creates an ONTAP volume from an existing volume backup.",
    inputSchema: z.object({
      BackupId: backupIdSchema,
      Name: z.string().min(1).max(203).describe("Name of the new volume."),
      OntapConfiguration: z
        .object({
          SizeInMegabytes: z.number().int().min(20).max(2147483647).optional(),
          StorageVirtualMachineId: storageVirtualMachineIdSchema.optional(),
          JunctionPath: z.string().min(1).max(255).optional(),
          SecurityStyle: z.enum(["UNIX", "NTFS", "MIXED"]).optional(),
        })
        .optional()
        .describe("ONTAP volume configuration."),
      Tags: tagsSchema.optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.createVolumeFromBackup(input),
  }),
  defineTool({
    name: "DeleteBackup",
    description: "Deletes an Amazon FSx backup and its data.",
    inputSchema: z.object({
      BackupId: backupIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteBackup(input),
  }),
  defineTool({
    name: "DeleteDataRepositoryAssociation",
    description: "Deletes a data repository association from a file system.",
    inputSchema: z.object({
      AssociationId: associationIdSchema,
      DeleteDataInFileSystem: z.boolean().optional().describe("Also delete the data in the file system."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteDataRepositoryAssociation(input),
  }),
  defineTool({
    name: "DeleteFileCache",
    description: "Deletes an Amazon File Cache resource and its data.",
    inputSchema: z.object({
      FileCacheId: fileCacheIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteFileCache(input),
  }),
  defineTool({
    name: "DeleteFileSystem",
    description: "Deletes a file system, including its automatic backups and snapshots.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
      WindowsConfiguration: z
        .object({
          SkipFinalBackup: z.boolean().optional(),
          FinalBackupTags: tagsSchema.optional(),
        })
        .optional()
        .describe("Windows deletion options."),
      LustreConfiguration: z
        .object({
          SkipFinalBackup: z.boolean().optional(),
          FinalBackupTags: tagsSchema.optional(),
        })
        .optional()
        .describe("Lustre deletion options."),
      OpenZFSConfiguration: z
        .object({
          SkipFinalBackup: z.boolean().optional(),
          Options: z.array(z.enum(["DELETE_CHILD_VOLUMES_AND_SNAPSHOTS"])).optional(),
        })
        .optional()
        .describe("OpenZFS deletion options."),
    }),
    handler: (input, client) => client.deleteFileSystem(input),
  }),
  defineTool({
    name: "DeleteSnapshot",
    description: "Deletes an Amazon FSx for OpenZFS snapshot.",
    inputSchema: z.object({
      SnapshotId: snapshotIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteSnapshot(input),
  }),
  defineTool({
    name: "DeleteStorageVirtualMachine",
    description: "Deletes an existing ONTAP storage virtual machine.",
    inputSchema: z.object({
      StorageVirtualMachineId: storageVirtualMachineIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.deleteStorageVirtualMachine(input),
  }),
  defineTool({
    name: "DeleteVolume",
    description: "Deletes an ONTAP or OpenZFS volume.",
    inputSchema: z.object({
      VolumeId: volumeIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
      OntapConfiguration: z
        .object({
          SkipFinalBackup: z.boolean().optional(),
          FinalBackupTags: tagsSchema.optional(),
        })
        .optional()
        .describe("ONTAP deletion options."),
      OpenZFSConfiguration: z
        .object({ Options: z.array(z.enum(["DELETE_CHILD_VOLUMES_AND_SNAPSHOTS"])).optional() })
        .optional()
        .describe("OpenZFS deletion options."),
    }),
    handler: (input, client) => client.deleteVolume(input),
  }),
  defineTool({
    name: "DescribeBackups",
    description: "Returns the description of one or more Amazon FSx backups.",
    inputSchema: z.object({
      BackupIds: z.array(backupIdSchema).max(50).optional(),
      Filters: filtersSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeBackups(input),
  }),
  defineTool({
    name: "DescribeDataRepositoryAssociations",
    description: "Returns the description of data repository associations.",
    inputSchema: z.object({
      AssociationIds: z.array(associationIdSchema).optional(),
      Filters: filtersSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeDataRepositoryAssociations(input),
  }),
  defineTool({
    name: "DescribeDataRepositoryTasks",
    description: "Returns the description of data repository tasks.",
    inputSchema: z.object({
      TaskIds: z.array(taskIdSchema).optional(),
      Filters: filtersSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeDataRepositoryTasks(input),
  }),
  defineTool({
    name: "DescribeFileCaches",
    description: "Returns the description of Amazon File Cache resources.",
    inputSchema: z.object({
      FileCacheIds: z.array(fileCacheIdSchema).optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeFileCaches(input),
  }),
  defineTool({
    name: "DescribeFileSystemAliases",
    description: "Returns the DNS aliases associated with a file system.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeFileSystemAliases(input),
  }),
  defineTool({
    name: "DescribeFileSystems",
    description: "Returns the description of one or more Amazon FSx file systems.",
    inputSchema: z.object({
      FileSystemIds: z.array(fileSystemIdSchema).optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeFileSystems(input),
  }),
  defineTool({
    name: "DescribeSnapshots",
    description: "Returns the description of Amazon FSx for OpenZFS snapshots.",
    inputSchema: z.object({
      SnapshotIds: z.array(snapshotIdSchema).optional(),
      Filters: filtersSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeSnapshots(input),
  }),
  defineTool({
    name: "DescribeStorageVirtualMachines",
    description: "Describes one or more ONTAP storage virtual machines.",
    inputSchema: z.object({
      StorageVirtualMachineIds: z.array(storageVirtualMachineIdSchema).optional(),
      Filters: filtersSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeStorageVirtualMachines(input),
  }),
  defineTool({
    name: "DescribeVolumes",
    description: "Describes one or more ONTAP or OpenZFS volumes.",
    inputSchema: z.object({
      VolumeIds: z.array(volumeIdSchema).optional(),
      Filters: filtersSchema.optional(),
      ...paginationSchema,
    }),
    handler: (input, client) => client.describeVolumes(input),
  }),
  defineTool({
    name: "DisassociateFileSystemAliases",
    description: "Removes one or more DNS aliases from a file system.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      Aliases: z.array(aliasNameSchema).min(1).max(50).describe("DNS aliases to disassociate."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.disassociateFileSystemAliases(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists tags for Amazon FSx resources.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      ...paginationSchema,
    }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "ReleaseFileSystemNfsV3Locks",
    description: "Releases the NFS v3 locks held on an Amazon FSx for OpenZFS file system.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.releaseFileSystemNfsV3Locks(input),
  }),
  defineTool({
    name: "RestoreVolumeFromSnapshot",
    description: "Returns an OpenZFS volume to the state saved by a snapshot.",
    inputSchema: z.object({
      VolumeId: volumeIdSchema,
      SnapshotId: snapshotIdSchema,
      Options: z
        .array(z.enum(["DELETE_INTERMEDIATE_SNAPSHOTS", "DELETE_CLONED_VOLUMES"]))
        .optional()
        .describe("Restore options."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.restoreVolumeFromSnapshot(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Tags an Amazon FSx resource.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      Tags: tagsSchema,
    }),
    handler: (input, client) => client.tagResource(input),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from an Amazon FSx resource.",
    inputSchema: z.object({
      ResourceARN: resourceArnSchema,
      TagKeys: z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove."),
    }),
    handler: (input, client) => client.untagResource(input),
  }),
  defineTool({
    name: "UpdateDataRepositoryAssociation",
    description: "Updates the configuration of a data repository association.",
    inputSchema: z.object({
      AssociationId: associationIdSchema,
      ImportedFileChunkSize: z.number().int().min(1).max(512000).optional(),
      S3: z
        .object({
          AutoImportPolicy: z
            .object({ Events: z.array(z.enum(["NEW", "CHANGED", "DELETED"])).max(3).optional() })
            .optional(),
          AutoExportPolicy: z
            .object({ Events: z.array(z.enum(["NEW", "CHANGED", "DELETED"])).max(3).optional() })
            .optional(),
        })
        .optional()
        .describe("S3 repository configuration updates."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateDataRepositoryAssociation(input),
  }),
  defineTool({
    name: "UpdateFileCache",
    description: "Updates the configuration of an Amazon File Cache resource.",
    inputSchema: z.object({
      FileCacheId: fileCacheIdSchema,
      LustreConfiguration: z
        .object({ WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional() })
        .optional()
        .describe("Lustre configuration updates."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateFileCache(input),
  }),
  defineTool({
    name: "UpdateFileSystem",
    description: "Updates the configuration of an existing file system.",
    inputSchema: z.object({
      FileSystemId: fileSystemIdSchema,
      StorageCapacity: z.number().int().min(0).max(2147483647).optional(),
      WindowsConfiguration: z
        .object({
          ThroughputCapacity: z.number().int().min(8).optional(),
          WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional(),
          DailyAutomaticBackupStartTime: z.string().min(5).max(5).optional(),
          AutomaticBackupRetentionDays: z.number().int().min(0).max(90).optional(),
        })
        .optional()
        .describe("Windows configuration updates."),
      LustreConfiguration: z
        .object({
          WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional(),
          DailyAutomaticBackupStartTime: z.string().min(5).max(5).optional(),
          AutomaticBackupRetentionDays: z.number().int().min(0).max(90).optional(),
          AutoImportPolicy: z.enum(["NONE", "NEW", "NEW_CHANGED", "NEW_CHANGED_DELETED"]).optional(),
          DataCompressionType: z.enum(["NONE", "LZ4"]).optional(),
        })
        .optional()
        .describe("Lustre configuration updates."),
      OntapConfiguration: z
        .object({
          ThroughputCapacity: z.number().int().min(8).optional(),
          WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional(),
          DailyAutomaticBackupStartTime: z.string().min(5).max(5).optional(),
          AutomaticBackupRetentionDays: z.number().int().min(0).max(90).optional(),
        })
        .optional()
        .describe("ONTAP configuration updates."),
      OpenZFSConfiguration: z
        .object({
          ThroughputCapacity: z.number().int().min(8).optional(),
          WeeklyMaintenanceStartTime: z.string().min(7).max(7).optional(),
          DailyAutomaticBackupStartTime: z.string().min(5).max(5).optional(),
          AutomaticBackupRetentionDays: z.number().int().min(0).max(90).optional(),
        })
        .optional()
        .describe("OpenZFS configuration updates."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateFileSystem(input),
  }),
  defineTool({
    name: "UpdateSnapshot",
    description: "Updates the name of an Amazon FSx for OpenZFS snapshot.",
    inputSchema: z.object({
      Name: z.string().min(1).max(256).describe("New snapshot name."),
      SnapshotId: snapshotIdSchema,
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateSnapshot(input),
  }),
  defineTool({
    name: "UpdateStorageVirtualMachine",
    description: "Updates an ONTAP storage virtual machine.",
    inputSchema: z.object({
      StorageVirtualMachineId: storageVirtualMachineIdSchema,
      SvmAdminPassword: z.string().min(8).max(50).optional(),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateStorageVirtualMachine(input),
  }),
  defineTool({
    name: "UpdateVolume",
    description: "Updates the configuration of an ONTAP or OpenZFS volume.",
    inputSchema: z.object({
      VolumeId: volumeIdSchema,
      Name: z.string().min(1).max(203).optional(),
      OntapConfiguration: z
        .object({
          SizeInMegabytes: z.number().int().min(20).max(2147483647).optional(),
          StorageEfficiencyEnabled: z.boolean().optional(),
          JunctionPath: z.string().min(1).max(255).optional(),
          SecurityStyle: z.enum(["UNIX", "NTFS", "MIXED"]).optional(),
        })
        .optional()
        .describe("ONTAP configuration updates."),
      OpenZFSConfiguration: z
        .object({
          StorageCapacityQuotaGiB: z.number().int().min(0).optional(),
          StorageCapacityReservationGiB: z.number().int().min(0).optional(),
          DataCompressionType: z.enum(["NONE", "ZSTD", "LZ4"]).optional(),
          ReadOnly: z.boolean().optional(),
        })
        .optional()
        .describe("OpenZFS configuration updates."),
      ClientRequestToken: clientRequestTokenSchema.optional(),
    }),
    handler: (input, client) => client.updateVolume(input),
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
  client?: FsxClient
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

/** Re-exported request payload type for MCP consumers. */
export type McpRequest = FsxRequest;
