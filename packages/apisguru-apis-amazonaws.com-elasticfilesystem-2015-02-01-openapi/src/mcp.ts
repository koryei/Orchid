/**
 * Semantic MCP server for Amazon Elastic File System (EFS), API version
 * 2015-02-01.
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  EfsClient,
  type AccessPointDescription,
  type CreateAccessPointRequest,
  type CreateFileSystemRequest,
  type CreateMountTargetRequest,
  type CreateReplicationConfigurationRequest,
  type DescribeAccessPointsParams,
  type DescribeAccountPreferencesRequest,
  type DescribeFileSystemsParams,
  type DescribeMountTargetsParams,
  type DescribeReplicationConfigurationsParams,
  type FileSystemDescription,
  type MountTargetDescription,
  type PutAccountPreferencesRequest,
  type PutBackupPolicyRequest,
  type PutFileSystemPolicyRequest,
  type PutLifecycleConfigurationRequest,
  type UnknownRecord,
} from "./client";

const fileSystemId = z
  .string()
  .min(1)
  .max(128)
  .describe("ID or ARN of the EFS file system, e.g. fs-01234567.");
const accessPointId = z
  .string()
  .min(1)
  .max(128)
  .describe("ID or ARN of the EFS access point, e.g. fsap-01234567.");
const mountTargetId = z
  .string()
  .min(13)
  .max(45)
  .regex(/^fsmt-[0-9a-f]{8,40}$/)
  .describe("ID of the EFS mount target, e.g. fsmt-12340abc.");
const resourceId = z
  .string()
  .min(1)
  .max(128)
  .describe("ID or ARN of a taggable EFS resource (file system or access point).");
const maxItems = z.number().int().min(1).optional().describe("Maximum number of results to return.");
const marker = z.string().min(1).max(128).optional().describe("Opaque pagination token.");
const nextToken = z.string().min(1).max(128).optional().describe("Token for the next page of results.");
const tagSchema = z
  .object({
    Key: z.string().min(1).max(128).describe("Tag key; cannot start with aws:."),
    Value: z.string().max(256).describe("Tag value."),
  })
  .describe("One tag applied to an EFS resource.");
const tagList = z.array(tagSchema).describe("Tags to apply.");
const tagKeys = z.array(z.string().min(1).max(128)).min(1).max(50).describe("Tag keys to remove.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: EfsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: EfsClient) => Promise<unknown>;
}

let sharedClient: EfsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): EfsClient {
  if (sharedClient === null) {
    sharedClient = new EfsClient();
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
    handler: (input: unknown, client?: EfsClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateAccessPoint",
    description: "Creates an EFS access point: an application-specific view into a file system.",
    method: "POST",
    path: "/2015-02-01/access-points",
    inputSchema: z.object({
      ClientToken: z.string().min(1).max(64).describe("Idempotency token for the request."),
      FileSystemId: fileSystemId,
      Tags: tagList.optional(),
      PosixUser: z
        .object({
          Uid: z.number().int().min(0).describe("POSIX user ID."),
          Gid: z.number().int().min(0).describe("POSIX group ID."),
          SecondaryGids: z.array(z.number().int().min(0)).max(16).optional(),
        })
        .optional(),
      RootDirectory: z
        .object({
          Path: z.string().min(1).max(100).optional(),
          CreationInfo: z
            .object({
              OwnerUid: z.number().int().min(0),
              OwnerGid: z.number().int().min(0),
              Permissions: z.string().min(3).max(4),
            })
            .optional(),
        })
        .optional(),
    }),
    handler: (input, client): Promise<AccessPointDescription> =>
      client.createAccessPoint(input as CreateAccessPointRequest),
  }),
  defineTool({
    name: "DescribeAccessPoints",
    description: "Returns access point descriptions, filtered by access point or file system.",
    method: "GET",
    path: "/2015-02-01/access-points",
    inputSchema: z.object({
      MaxResults: maxItems,
      NextToken: nextToken,
      AccessPointId: accessPointId.optional(),
      FileSystemId: fileSystemId.optional(),
    }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeAccessPoints(input as DescribeAccessPointsParams),
  }),
  defineTool({
    name: "CreateFileSystem",
    description: "Creates a new, empty EFS file system with the given creation token.",
    method: "POST",
    path: "/2015-02-01/file-systems",
    inputSchema: z.object({
      CreationToken: z.string().min(1).max(64).describe("Idempotency token for the file system."),
      PerformanceMode: z.enum(["generalPurpose", "maxIO"]).optional(),
      Encrypted: z.boolean().optional(),
      KmsKeyId: z.string().max(2048).optional(),
      ThroughputMode: z.enum(["bursting", "provisioned", "elastic"]).optional(),
      ProvisionedThroughputInMibps: z.number().min(1).optional(),
      AvailabilityZoneName: z.string().min(1).max(64).optional(),
      Backup: z.boolean().optional(),
      Tags: tagList.optional(),
    }),
    handler: (input, client): Promise<FileSystemDescription> =>
      client.createFileSystem(input as CreateFileSystemRequest),
  }),
  defineTool({
    name: "DescribeFileSystems",
    description: "Returns descriptions of all file systems, or of one specific file system.",
    method: "GET",
    path: "/2015-02-01/file-systems",
    inputSchema: z.object({
      MaxItems: maxItems,
      Marker: marker,
      CreationToken: z.string().min(1).max(64).optional(),
      FileSystemId: fileSystemId.optional(),
    }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeFileSystems(input as DescribeFileSystemsParams),
  }),
  defineTool({
    name: "CreateMountTarget",
    description: "Creates a mount target for a file system in a subnet.",
    method: "POST",
    path: "/2015-02-01/mount-targets",
    inputSchema: z.object({
      FileSystemId: fileSystemId,
      SubnetId: z.string().min(15).max(47).regex(/^subnet-[0-9a-f]{8,40}$/),
      IpAddress: z.string().min(7).max(15).optional(),
      SecurityGroups: z.array(z.string().min(11).max(43)).max(100).optional(),
    }),
    handler: (input, client): Promise<MountTargetDescription> =>
      client.createMountTarget(input as CreateMountTargetRequest),
  }),
  defineTool({
    name: "DescribeMountTargets",
    description: "Returns mount target descriptions for a file system, mount target or access point.",
    method: "GET",
    path: "/2015-02-01/mount-targets",
    inputSchema: z.object({
      MaxItems: maxItems,
      Marker: marker,
      FileSystemId: fileSystemId.optional(),
      MountTargetId: mountTargetId.optional(),
      AccessPointId: accessPointId.optional(),
    }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeMountTargets(input as DescribeMountTargetsParams),
  }),
  defineTool({
    name: "CreateReplicationConfiguration",
    description: "Creates a replication configuration that copies a file system to another region.",
    method: "POST",
    path: "/2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration",
    inputSchema: z.object({
      SourceFileSystemId: fileSystemId.describe("File system to replicate."),
      Destinations: z
        .array(
          z.object({
            Region: z.string().min(1).max(64).optional(),
            AvailabilityZoneName: z.string().min(1).max(64).optional(),
            KmsKeyId: z.string().max(2048).optional(),
          })
        )
        .min(1)
        .describe("Destination configuration objects; only one is supported."),
    }),
    handler: (input, client): Promise<UnknownRecord> => {
      const { SourceFileSystemId, ...body } = input;
      return client.createReplicationConfiguration(
        SourceFileSystemId,
        body as CreateReplicationConfigurationRequest
      );
    },
  }),
  defineTool({
    name: "DeleteReplicationConfiguration",
    description: "Deletes the replication configuration of a source file system, ending replication.",
    method: "DELETE",
    path: "/2015-02-01/file-systems/{SourceFileSystemId}/replication-configuration",
    inputSchema: z.object({ SourceFileSystemId: fileSystemId }),
    handler: (input, client): Promise<void> =>
      client.deleteReplicationConfiguration(input.SourceFileSystemId),
  }),
  defineTool({
    name: "CreateTags",
    description: "Creates or overwrites tags on a file system; deprecated in favour of TagResource.",
    method: "POST",
    path: "/2015-02-01/create-tags/{FileSystemId}",
    inputSchema: z.object({ FileSystemId: fileSystemId, Tags: tagList }),
    handler: (input, client): Promise<void> =>
      client.createTags(input.FileSystemId, input.Tags),
  }),
  defineTool({
    name: "DeleteAccessPoint",
    description: "Deletes an access point; connected clients keep working until they disconnect.",
    method: "DELETE",
    path: "/2015-02-01/access-points/{AccessPointId}",
    inputSchema: z.object({ AccessPointId: accessPointId }),
    handler: (input, client): Promise<void> => client.deleteAccessPoint(input.AccessPointId),
  }),
  defineTool({
    name: "DeleteFileSystem",
    description: "Deletes a file system, permanently severing access to its contents.",
    method: "DELETE",
    path: "/2015-02-01/file-systems/{FileSystemId}",
    inputSchema: z.object({ FileSystemId: fileSystemId }),
    handler: (input, client): Promise<void> => client.deleteFileSystem(input.FileSystemId),
  }),
  defineTool({
    name: "UpdateFileSystem",
    description: "Updates the throughput mode or provisioned throughput of a file system.",
    method: "PUT",
    path: "/2015-02-01/file-systems/{FileSystemId}",
    inputSchema: z.object({
      FileSystemId: fileSystemId,
      ThroughputMode: z.enum(["bursting", "provisioned", "elastic"]).optional(),
      ProvisionedThroughputInMibps: z.number().min(1).optional(),
    }),
    handler: (input, client): Promise<FileSystemDescription> => {
      const { FileSystemId, ...body } = input;
      return client.updateFileSystem(FileSystemId, body);
    },
  }),
  defineTool({
    name: "DeleteFileSystemPolicy",
    description: "Deletes the file system policy, restoring the default policy.",
    method: "DELETE",
    path: "/2015-02-01/file-systems/{FileSystemId}/policy",
    inputSchema: z.object({ FileSystemId: fileSystemId }),
    handler: (input, client): Promise<void> => client.deleteFileSystemPolicy(input.FileSystemId),
  }),
  defineTool({
    name: "DescribeFileSystemPolicy",
    description: "Returns the file system policy of a file system.",
    method: "GET",
    path: "/2015-02-01/file-systems/{FileSystemId}/policy",
    inputSchema: z.object({ FileSystemId: fileSystemId }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeFileSystemPolicy(input.FileSystemId),
  }),
  defineTool({
    name: "PutFileSystemPolicy",
    description: "Applies an IAM resource-based file system policy to a file system.",
    method: "PUT",
    path: "/2015-02-01/file-systems/{FileSystemId}/policy",
    inputSchema: z.object({
      FileSystemId: fileSystemId,
      Policy: z.string().min(1).max(20000).describe("JSON formatted policy definition."),
      BypassPolicyLockoutSafetyCheck: z.boolean().optional(),
    }),
    handler: (input, client): Promise<UnknownRecord> => {
      const { FileSystemId, ...body } = input;
      return client.putFileSystemPolicy(FileSystemId, body as PutFileSystemPolicyRequest);
    },
  }),
  defineTool({
    name: "DeleteMountTarget",
    description: "Deletes a mount target and its associated network interface.",
    method: "DELETE",
    path: "/2015-02-01/mount-targets/{MountTargetId}",
    inputSchema: z.object({ MountTargetId: mountTargetId }),
    handler: (input, client): Promise<void> => client.deleteMountTarget(input.MountTargetId),
  }),
  defineTool({
    name: "DeleteTags",
    description: "Deletes the given tag keys from a file system; deprecated in favour of UntagResource.",
    method: "POST",
    path: "/2015-02-01/delete-tags/{FileSystemId}",
    inputSchema: z.object({ FileSystemId: fileSystemId, TagKeys: tagKeys }),
    handler: (input, client): Promise<void> =>
      client.deleteTags(input.FileSystemId, input.TagKeys),
  }),
  defineTool({
    name: "DescribeAccountPreferences",
    description: "Returns the account preferences (resource ID format) for the current region.",
    method: "GET",
    path: "/2015-02-01/account-preferences",
    inputSchema: z.object({ NextToken: nextToken, MaxResults: maxItems }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeAccountPreferences(input as DescribeAccountPreferencesRequest),
  }),
  defineTool({
    name: "PutAccountPreferences",
    description: "Sets the resource ID preference (long or short IDs) for the current region.",
    method: "PUT",
    path: "/2015-02-01/account-preferences",
    inputSchema: z.object({ ResourceIdType: z.enum(["LONG_ID", "SHORT_ID"]) }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.putAccountPreferences(input as PutAccountPreferencesRequest),
  }),
  defineTool({
    name: "DescribeBackupPolicy",
    description: "Returns the automatic backup policy of a file system.",
    method: "GET",
    path: "/2015-02-01/file-systems/{FileSystemId}/backup-policy",
    inputSchema: z.object({ FileSystemId: fileSystemId }),
    handler: (input, client): Promise<UnknownRecord> => client.describeBackupPolicy(input.FileSystemId),
  }),
  defineTool({
    name: "PutBackupPolicy",
    description: "Starts or stops automatic daily backups of a file system.",
    method: "PUT",
    path: "/2015-02-01/file-systems/{FileSystemId}/backup-policy",
    inputSchema: z.object({
      FileSystemId: fileSystemId,
      BackupPolicy: z.object({
        Status: z.enum(["ENABLED", "ENABLING", "DISABLED", "DISABLING"]),
      }),
    }),
    handler: (input, client): Promise<UnknownRecord> => {
      const { FileSystemId, ...body } = input;
      return client.putBackupPolicy(FileSystemId, body as PutBackupPolicyRequest);
    },
  }),
  defineTool({
    name: "DescribeLifecycleConfiguration",
    description: "Returns the lifecycle management configuration of a file system.",
    method: "GET",
    path: "/2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration",
    inputSchema: z.object({ FileSystemId: fileSystemId }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeLifecycleConfiguration(input.FileSystemId),
  }),
  defineTool({
    name: "PutLifecycleConfiguration",
    description: "Manages EFS lifecycle management and Intelligent-Tiering for a file system.",
    method: "PUT",
    path: "/2015-02-01/file-systems/{FileSystemId}/lifecycle-configuration",
    inputSchema: z.object({
      FileSystemId: fileSystemId,
      LifecyclePolicies: z
        .array(
          z.object({
            TransitionToIA: z
              .enum(["AFTER_7_DAYS", "AFTER_14_DAYS", "AFTER_30_DAYS", "AFTER_60_DAYS", "AFTER_90_DAYS", "AFTER_1_DAY"])
              .optional(),
            TransitionToPrimaryStorageClass: z.enum(["AFTER_1_ACCESS"]).optional(),
          })
        )
        .max(2),
    }),
    handler: (input, client): Promise<UnknownRecord> => {
      const { FileSystemId, ...body } = input;
      return client.putLifecycleConfiguration(FileSystemId, body as PutLifecycleConfigurationRequest);
    },
  }),
  defineTool({
    name: "DescribeMountTargetSecurityGroups",
    description: "Returns the security groups in effect for a mount target.",
    method: "GET",
    path: "/2015-02-01/mount-targets/{MountTargetId}/security-groups",
    inputSchema: z.object({ MountTargetId: mountTargetId }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeMountTargetSecurityGroups(input.MountTargetId),
  }),
  defineTool({
    name: "ModifyMountTargetSecurityGroups",
    description: "Replaces the security groups in effect for a mount target.",
    method: "PUT",
    path: "/2015-02-01/mount-targets/{MountTargetId}/security-groups",
    inputSchema: z.object({
      MountTargetId: mountTargetId,
      SecurityGroups: z.array(z.string().min(11).max(43)).max(100).describe("Up to five VPC security group IDs."),
    }),
    handler: (input, client): Promise<void> =>
      client.modifyMountTargetSecurityGroups(input.MountTargetId, input.SecurityGroups),
  }),
  defineTool({
    name: "DescribeReplicationConfigurations",
    description: "Returns replication configurations for the account or one file system.",
    method: "GET",
    path: "/2015-02-01/file-systems/replication-configurations",
    inputSchema: z.object({
      FileSystemId: fileSystemId.optional(),
      NextToken: nextToken,
      MaxResults: maxItems,
    }),
    handler: (input, client): Promise<UnknownRecord> =>
      client.describeReplicationConfigurations(input as DescribeReplicationConfigurationsParams),
  }),
  defineTool({
    name: "DescribeTags",
    description: "Returns the tags associated with a file system; deprecated in favour of ListTagsForResource.",
    method: "GET",
    path: "/2015-02-01/tags/{FileSystemId}/",
    inputSchema: z.object({ FileSystemId: fileSystemId, MaxItems: maxItems, Marker: marker }),
    handler: (input, client): Promise<UnknownRecord> => client.describeTags(input),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags for a top-level EFS resource such as a file system or access point.",
    method: "GET",
    path: "/2015-02-01/resource-tags/{ResourceId}",
    inputSchema: z.object({ ResourceId: resourceId, MaxResults: maxItems, NextToken: nextToken }),
    handler: (input, client): Promise<UnknownRecord> => {
      const { ResourceId, ...params } = input;
      return client.listTagsForResource(ResourceId, params);
    },
  }),
  defineTool({
    name: "TagResource",
    description: "Creates a tag for an EFS resource such as a file system or access point.",
    method: "POST",
    path: "/2015-02-01/resource-tags/{ResourceId}",
    inputSchema: z.object({ ResourceId: resourceId, Tags: tagList }),
    handler: (input, client): Promise<void> => client.tagResource(input.ResourceId, input.Tags),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tag keys from an EFS resource such as a file system or access point.",
    method: "DELETE",
    path: "/2015-02-01/resource-tags/{ResourceId}#tagKeys",
    inputSchema: z.object({ ResourceId: resourceId, tagKeys }),
    handler: (input, client): Promise<void> => client.untagResource(input.ResourceId, input.tagKeys),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: unknown,
  client?: EfsClient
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

import { assertSafePayload } from "./http";

/**
 * Hostile-input guard applied to every registered tool: the raw input shape
 * (nesting depth, value count, string length and prototype-poisoning keys) is
 * checked before the Zod schema runs, so oversized or deeply nested payloads
 * are refused without exhausting the schema engine.
 */
for (const tool of MCP_TOOLS) {
  const mutable = tool as { handler: McpTool["handler"] };
  const inner = mutable.handler;
  mutable.handler = (input: unknown, client?: EfsClient): Promise<unknown> => {
    assertSafePayload(input);
    return inner(input, client);
  };
}
