/**
 * Semantic MCP server for Amazon WorkSpaces (2015-04-08).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { WorkspacesClient, operationPath, type JsonObject } from "./transport";
import type * as T from "./wire";

const id = z.string().min(1).max(65).describe("Resource identifier returned by a describe call.");
const workspaceId = id.describe("WorkSpace identifier, for example ws-0123456789abcdef0.");
const directoryId = id.describe("Directory identifier, for example d-9067123456.");
const aliasId = id.describe("Connection alias identifier, for example wsca-0123456789abcdef0.");
const groupId = id.describe("IP access control group identifier, for example wsipg-0123456789abcdef0.");
const imageId = id.describe("WorkSpace image identifier, for example wsi-0123456789abcdef0.");
const bundleId = id.describe("WorkSpace bundle identifier, for example wsb-0123456789abcdef0.");
const accountId = z.string().regex(/^\d{12}$/).describe("Twelve-digit AWS account identifier.");
const region = z.string().min(1).max(31).describe("AWS Region name, for example us-east-1.");
const bool = z.boolean();
const paginationToken = z.string().min(1).max(2048).describe("Token returned by a previous paginated call.");
const limit = z.number().int().min(1).max(25).describe("Maximum number of results to return.");
const tag = z
  .object({ Key: z.string().min(1).max(127).describe("Tag key."), Value: z.string().max(255).optional().describe("Tag value.") })
  .describe("A key/value tag.");
const tagList = z.array(tag).max(50).describe("Tags applied to a WorkSpaces resource.");
const ipRule = z
  .object({
    ipRule: z.string().min(1).describe("IP address range in CIDR notation.").optional(),
    ruleDesc: z.string().describe("Description of the rule.").optional(),
  })
  .describe("A rule for an IP access control group.");
const ipRuleList = z.array(ipRule).describe("One or more IP access control rules.");
const empty = z.object({}).describe("This operation takes no input parameters.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: WorkspacesClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: WorkspacesClient) => Promise<unknown>;
}

let sharedClient: WorkspacesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): WorkspacesClient {
  if (sharedClient === null) {
    sharedClient = new WorkspacesClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(
  name: string,
  description: string,
  inputSchema: S,
  run: (input: JsonObject, client: WorkspacesClient) => Promise<unknown>
): McpTool {
  return {
    name,
    description,
    method: "POST",
    path: operationPath(name),
    inputSchema,
    handler: (input: unknown, client?: WorkspacesClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as JsonObject;
      return run(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool(
    "AssociateConnectionAlias",
    "Associates a connection alias with a directory to enable cross-Region redirection.",
    z.object({ AliasId: aliasId, ResourceId: id.describe("Directory to associate the alias with.") }),
    (i, c) => c.associateConnectionAlias(i as T.AssociateConnectionAliasRequest)
  ),
  defineTool(
    "AssociateIpGroups",
    "Associates an IP access control group with a directory.",
    z.object({ DirectoryId: directoryId, GroupIds: z.array(groupId).describe("IP access control groups.") }),
    (i, c) => c.associateIpGroups(i as T.AssociateIpGroupsRequest)
  ),
  defineTool(
    "AuthorizeIpRules",
    "Adds one or more rules to an IP access control group.",
    z.object({ GroupId: groupId, UserRules: ipRuleList }),
    (i, c) => c.authorizeIpRules(i as T.AuthorizeIpRulesRequest)
  ),
  defineTool(
    "CopyWorkspaceImage",
    "Copies a WorkSpace image from a source Region into the current Region.",
    z.object({
      Name: z.string().min(1).max(64).describe("Name of the new image."),
      Description: z.string().min(1).max(256).optional().describe("Description of the new image."),
      SourceImageId: imageId.describe("Identifier of the image to copy."),
      SourceRegion: region.describe("Region that holds the source image."),
      Tags: tagList.optional(),
    }),
    (i, c) => c.copyWorkspaceImage(i as T.CopyWorkspaceImageRequest)
  ),
  defineTool(
    "CreateConnectClientAddIn",
    "Creates an Amazon Connect client add-in for a directory.",
    z.object({
      ResourceId: directoryId,
      Name: z.string().min(1).max(64).describe("Name of the client add-in."),
      URL: z.string().url().max(1024).describe("Endpoint URL of the add-in."),
    }),
    (i, c) => c.createConnectClientAddIn(i as T.CreateConnectClientAddInRequest)
  ),
  defineTool(
    "CreateConnectionAlias",
    "Creates a connection alias from a fully qualified domain name for cross-Region redirection.",
    z.object({
      ConnectionString: z.string().min(1).max(255).describe("Fully qualified domain name, for example www.example.com."),
      Tags: tagList.optional(),
    }),
    (i, c) => c.createConnectionAlias(i as T.CreateConnectionAliasRequest)
  ),
  defineTool(
    "CreateIpGroup",
    "Creates an IP access control group that restricts user access by IP range.",
    z.object({
      GroupName: z.string().min(1).describe("Name of the group."),
      GroupDesc: z.string().optional().describe("Description of the group."),
      UserRules: ipRuleList.optional(),
      Tags: tagList.optional(),
    }),
    (i, c) => c.createIpGroup(i as T.CreateIpGroupRequest)
  ),
  defineTool(
    "CreateStandbyWorkspaces",
    "Creates one or more standby WorkSpaces in a secondary Region.",
    z.object({
      PrimaryRegion: region.describe("Region of the primary WorkSpace."),
      StandbyWorkspaces: z
        .array(
          z.object({
            PrimaryWorkspaceId: workspaceId,
            VolumeEncryptionKey: z.string().optional().describe("KMS key for volume encryption."),
            DirectoryId: directoryId,
            Tags: tagList.optional(),
          })
        )
        .min(1)
        .describe("Standby WorkSpaces to create."),
    }),
    (i, c) => c.createStandbyWorkspaces(i as T.CreateStandbyWorkspacesRequest)
  ),
  defineTool(
    "CreateTags",
    "Creates the specified tags for a WorkSpaces resource.",
    z.object({ ResourceId: id.describe("WorkSpaces resource to tag."), Tags: tagList }),
    (i, c) => c.createTags(i as T.CreateTagsRequest)
  ),
  defineTool(
    "CreateUpdatedWorkspaceImage",
    "Creates an updated WorkSpace image with the latest drivers from a source image.",
    z.object({
      Name: z.string().min(1).max(64).describe("Name of the updated image."),
      Description: z.string().min(1).max(256).describe("Description of the updated image."),
      SourceImageId: imageId.describe("Identifier of the source image."),
      Tags: tagList.optional(),
    }),
    (i, c) => c.createUpdatedWorkspaceImage(i as T.CreateUpdatedWorkspaceImageRequest)
  ),
  defineTool(
    "CreateWorkspaceBundle",
    "Creates a WorkSpace bundle from an image, compute type and storage sizes.",
    z.object({
      BundleName: z.string().min(1).max(64).describe("Name of the bundle."),
      BundleDescription: z.string().min(1).max(255).describe("Description of the bundle."),
      ImageId: imageId,
      ComputeType: z.object({ Name: z.string().describe("Compute type name.").optional() }).describe("Compute type."),
      UserStorage: z.object({ Capacity: z.string().describe("Size of the user volume.").optional() }).describe("User volume."),
      RootStorage: z.object({ Capacity: z.string().describe("Size of the root volume.").optional() }).describe("Root volume.").optional(),
      Tags: tagList.optional(),
    }),
    (i, c) => c.createWorkspaceBundle(i as T.CreateWorkspaceBundleRequest)
  ),
  defineTool(
    "CreateWorkspaceImage",
    "Creates a new WorkSpace image from an existing WorkSpace.",
    z.object({
      Name: z.string().min(1).max(64).describe("Name of the new image."),
      Description: z.string().min(1).max(256).describe("Description of the new image."),
      WorkspaceId: workspaceId.describe("Source WorkSpace."),
      Tags: tagList.optional(),
    }),
    (i, c) => c.createWorkspaceImage(i as T.CreateWorkspaceImageRequest)
  ),
  defineTool(
    "CreateWorkspaces",
    "Creates one or more WorkSpaces asynchronously.",
    z.object({
      Workspaces: z
        .array(
          z.object({
            DirectoryId: directoryId,
            UserName: z.string().min(1).max(63).describe("Directory user name."),
            BundleId: bundleId,
            VolumeEncryptionKey: z.string().optional().describe("KMS key for volume encryption."),
            UserVolumeEncryptionEnabled: bool.optional(),
            RootVolumeEncryptionEnabled: bool.optional(),
            WorkspaceProperties: z.object({}).passthrough().optional().describe("WorkSpace properties."),
            Tags: tagList.optional(),
          })
        )
        .min(1)
        .max(25)
        .describe("WorkSpaces to create."),
    }),
    (i, c) => c.createWorkspaces(i as T.CreateWorkspacesRequest)
  ),
  defineTool(
    "DeleteClientBranding",
    "Deletes customized client branding for the given device types.",
    z.object({
      ResourceId: directoryId,
      Platforms: z
        .array(z.enum(["DeviceTypeWindows", "DeviceTypeOsx", "DeviceTypeAndroid", "DeviceTypeIos", "DeviceTypeLinux", "DeviceTypeWeb"]))
        .min(1)
        .max(6)
        .describe("Device types whose branding is deleted."),
    }),
    (i, c) => c.deleteClientBranding(i as T.DeleteClientBrandingRequest)
  ),
  defineTool(
    "DeleteConnectClientAddIn",
    "Deletes an Amazon Connect client add-in configured within a directory.",
    z.object({ AddInId: z.string().describe("Client add-in identifier."), ResourceId: directoryId }),
    (i, c) => c.deleteConnectClientAddIn(i as T.DeleteConnectClientAddInRequest)
  ),
  defineTool(
    "DeleteConnectionAlias",
    "Deletes a connection alias.",
    z.object({ AliasId: aliasId }),
    (i, c) => c.deleteConnectionAlias(i as T.DeleteConnectionAliasRequest)
  ),
  defineTool(
    "DeleteIpGroup",
    "Deletes an IP access control group that is not associated with a directory.",
    z.object({ GroupId: groupId }),
    (i, c) => c.deleteIpGroup(i as T.DeleteIpGroupRequest)
  ),
  defineTool(
    "DeleteTags",
    "Deletes the specified tags from a WorkSpaces resource.",
    z.object({ ResourceId: id, TagKeys: z.array(z.string().min(1).max(127)).describe("Tag keys to delete.") }),
    (i, c) => c.deleteTags(i as T.DeleteTagsRequest)
  ),
  defineTool(
    "DeleteWorkspaceBundle",
    "Deletes a WorkSpace bundle.",
    z.object({ BundleId: bundleId.optional() }),
    (i, c) => c.deleteWorkspaceBundle(i as T.DeleteWorkspaceBundleRequest)
  ),
  defineTool(
    "DeleteWorkspaceImage",
    "Deletes a WorkSpace image that has no associated bundles and is not shared.",
    z.object({ ImageId: imageId }),
    (i, c) => c.deleteWorkspaceImage(i as T.DeleteWorkspaceImageRequest)
  ),
  defineTool(
    "DeregisterWorkspaceDirectory",
    "Deregisters a directory from WorkSpaces.",
    z.object({ DirectoryId: directoryId }),
    (i, c) => c.deregisterWorkspaceDirectory(i as T.DeregisterWorkspaceDirectoryRequest)
  ),
  defineTool(
    "DescribeAccount",
    "Retrieves the Bring Your Own License configuration of the account.",
    empty,
    (i, c) => c.describeAccount(i)
  ),
  defineTool(
    "DescribeAccountModifications",
    "Retrieves modifications to the Bring Your Own License configuration of the account.",
    z.object({ NextToken: paginationToken.optional() }),
    (i, c) => c.describeAccountModifications(i as T.DescribeAccountModificationsRequest)
  ),
  defineTool(
    "DescribeClientBranding",
    "Describes the client branding configured for a directory.",
    z.object({ ResourceId: directoryId }),
    (i, c) => c.describeClientBranding(i as T.DescribeClientBrandingRequest)
  ),
  defineTool(
    "DescribeClientProperties",
    "Describes the WorkSpaces client properties of one or more directories.",
    z.object({ ResourceIds: z.array(id).min(1).max(25).describe("Directory identifiers.") }),
    (i, c) => c.describeClientProperties(i as T.DescribeClientPropertiesRequest)
  ),
  defineTool(
    "DescribeConnectClientAddIns",
    "Retrieves the Amazon Connect client add-ins created for a directory.",
    z.object({
      ResourceId: directoryId,
      NextToken: paginationToken.optional(),
      MaxResults: limit.optional(),
    }),
    (i, c) => c.describeConnectClientAddIns(i as T.DescribeConnectClientAddInsRequest)
  ),
  defineTool(
    "DescribeConnectionAliasPermissions",
    "Describes the permissions granted for a connection alias.",
    z.object({ AliasId: aliasId, NextToken: paginationToken.optional(), MaxResults: limit.optional() }),
    (i, c) => c.describeConnectionAliasPermissions(i as T.DescribeConnectionAliasPermissionsRequest)
  ),
  defineTool(
    "DescribeConnectionAliases",
    "Retrieves the connection aliases used for cross-Region redirection.",
    z.object({
      AliasIds: z.array(aliasId).min(1).max(25).optional(),
      ResourceId: id.optional(),
      Limit: limit.optional(),
      NextToken: paginationToken.optional(),
    }),
    (i, c) => c.describeConnectionAliases(i as T.DescribeConnectionAliasesRequest)
  ),
  defineTool(
    "DescribeIpGroups",
    "Describes one or more IP access control groups.",
    z.object({
      GroupIds: z.array(groupId).optional(),
      NextToken: paginationToken.optional(),
      MaxResults: limit.optional(),
    }),
    (i, c) => c.describeIpGroups(i as T.DescribeIpGroupsRequest)
  ),
  defineTool(
    "DescribeTags",
    "Describes the tags for a WorkSpaces resource.",
    z.object({ ResourceId: id }),
    (i, c) => c.describeTags(i as T.DescribeTagsRequest)
  ),
  defineTool(
    "DescribeWorkspaceBundles",
    "Retrieves the available WorkSpace bundles.",
    z.object({
      BundleIds: z.array(bundleId).min(1).max(25).optional(),
      Owner: z.string().optional().describe("Bundle owner; AMAZON for Amazon-provided bundles."),
      NextToken: paginationToken.optional(),
    }),
    (i, c) => c.describeWorkspaceBundles(i as T.DescribeWorkspaceBundlesRequest)
  ),
  defineTool(
    "DescribeWorkspaceDirectories",
    "Describes the directories registered with WorkSpaces.",
    z.object({
      DirectoryIds: z.array(directoryId).min(1).max(25).optional(),
      Limit: limit.optional(),
      NextToken: paginationToken.optional(),
    }),
    (i, c) => c.describeWorkspaceDirectories(i as T.DescribeWorkspaceDirectoriesRequest)
  ),
  defineTool(
    "DescribeWorkspaceImagePermissions",
    "Describes the accounts an image has been shared with.",
    z.object({ ImageId: imageId, NextToken: paginationToken.optional(), MaxResults: limit.optional() }),
    (i, c) => c.describeWorkspaceImagePermissions(i as T.DescribeWorkspaceImagePermissionsRequest)
  ),
  defineTool(
    "DescribeWorkspaceImages",
    "Describes WorkSpace images.",
    z.object({
      ImageIds: z.array(imageId).min(1).max(25).optional(),
      ImageType: z.enum(["OWNED", "SHARED"]).optional().describe("Image type filter."),
      NextToken: paginationToken.optional(),
      MaxResults: limit.optional(),
    }),
    (i, c) => c.describeWorkspaceImages(i as T.DescribeWorkspaceImagesRequest)
  ),
  defineTool(
    "DescribeWorkspaceSnapshots",
    "Describes the rebuild and restore snapshots of a WorkSpace.",
    z.object({ WorkspaceId: workspaceId }),
    (i, c) => c.describeWorkspaceSnapshots(i as T.DescribeWorkspaceSnapshotsRequest)
  ),
  defineTool(
    "DescribeWorkspaces",
    "Describes WorkSpaces, optionally filtered by ids, directory, user or bundle.",
    z.object({
      WorkspaceIds: z.array(workspaceId).min(1).max(25).optional(),
      DirectoryId: directoryId.optional(),
      UserName: z.string().min(1).max(63).optional(),
      BundleId: bundleId.optional(),
      Limit: limit.optional(),
      NextToken: paginationToken.optional(),
    }),
    (i, c) => c.describeWorkspaces(i as T.DescribeWorkspacesRequest)
  ),
  defineTool(
    "DescribeWorkspacesConnectionStatus",
    "Describes the connection status of WorkSpaces.",
    z.object({ WorkspaceIds: z.array(workspaceId).min(1).max(25).optional(), NextToken: paginationToken.optional() }),
    (i, c) => c.describeWorkspacesConnectionStatus(i as T.DescribeWorkspacesConnectionStatusRequest)
  ),
  defineTool(
    "DisassociateConnectionAlias",
    "Disassociates a connection alias from a directory.",
    z.object({ AliasId: aliasId }),
    (i, c) => c.disassociateConnectionAlias(i as T.DisassociateConnectionAliasRequest)
  ),
  defineTool(
    "DisassociateIpGroups",
    "Disassociates an IP access control group from a directory.",
    z.object({ DirectoryId: directoryId, GroupIds: z.array(groupId).describe("IP access control groups.") }),
    (i, c) => c.disassociateIpGroups(i as T.DisassociateIpGroupsRequest)
  ),
  defineTool(
    "ImportClientBranding",
    "Imports client branding for a directory.",
    z.object({
      ResourceId: directoryId,
      DeviceTypeWindows: z.object({}).passthrough().optional(),
      DeviceTypeOsx: z.object({}).passthrough().optional(),
      DeviceTypeAndroid: z.object({}).passthrough().optional(),
      DeviceTypeIos: z.object({}).passthrough().optional(),
      DeviceTypeLinux: z.object({}).passthrough().optional(),
      DeviceTypeWeb: z.object({}).passthrough().optional(),
    }),
    (i, c) => c.importClientBranding(i as T.ImportClientBrandingRequest)
  ),
  defineTool(
    "ImportWorkspaceImage",
    "Imports a Bring Your Own License Windows image into WorkSpaces.",
    z.object({
      Ec2ImageId: z.string().describe("EC2 image identifier, for example ami-0123456789abcdef0."),
      IngestionProcess: z
        .enum(["BYOL_REGULAR", "BYOL_GRAPHICS", "BYOL_GRAPHICSPRO", "BYOL_GRAPHICS_G4DN", "BYOL_REGULAR_WSP", "BYOL_REGULAR_BYOP", "BYOL_GRAPHICS_G4DN_BYOP"])
        .describe("Ingestion process matching the protocol of the image."),
      ImageName: z.string().min(1).max(64).describe("Name of the WorkSpace image."),
      ImageDescription: z.string().min(1).max(256).describe("Description of the WorkSpace image."),
      Tags: tagList.optional(),
      Applications: z.array(z.enum(["Microsoft_Office_2016", "Microsoft_Office_2019"])).min(1).max(5).optional(),
    }),
    (i, c) => c.importWorkspaceImage(i as T.ImportWorkspaceImageRequest)
  ),
  defineTool(
    "ListAvailableManagementCidrRanges",
    "Lists IPv4 CIDR ranges available for the management network interface.",
    z.object({
      ManagementCidrRangeConstraint: z.string().describe("IPv4 CIDR block to search within."),
      MaxResults: z.number().int().min(1).max(5).optional(),
      NextToken: paginationToken.optional(),
    }),
    (i, c) => c.listAvailableManagementCidrRanges(i as T.ListAvailableManagementCidrRangesRequest)
  ),
  defineTool(
    "MigrateWorkspace",
    "Migrates a WorkSpace to a different bundle while keeping user volume data.",
    z.object({ SourceWorkspaceId: workspaceId, BundleId: bundleId.describe("Target bundle.") }),
    (i, c) => c.migrateWorkspace(i as T.MigrateWorkspaceRequest)
  ),
  defineTool(
    "ModifyAccount",
    "Modifies the Bring Your Own License configuration of the account.",
    z.object({
      DedicatedTenancySupport: z.enum(["ENABLED"]).optional(),
      DedicatedTenancyManagementCidrRange: z.string().optional().describe("IPv4 CIDR block for the management network interface."),
    }),
    (i, c) => c.modifyAccount(i as T.ModifyAccountRequest)
  ),
  defineTool(
    "ModifyCertificateBasedAuthProperties",
    "Modifies certificate-based authentication properties of a directory.",
    z.object({
      ResourceId: directoryId,
      CertificateBasedAuthProperties: z
        .object({
          Status: z.enum(["DISABLED", "ENABLED"]).optional(),
          CertificateAuthorityArn: z.string().optional(),
        })
        .optional(),
      PropertiesToDelete: z.array(z.enum(["CERTIFICATE_BASED_AUTH_PROPERTIES_CERTIFICATE_AUTHORITY_ARN"])).optional(),
    }),
    (i, c) => c.modifyCertificateBasedAuthProperties(i as T.ModifyCertificateBasedAuthPropertiesRequest)
  ),
  defineTool(
    "ModifyClientProperties",
    "Modifies client properties such as reconnect and log upload for a directory.",
    z.object({
      ResourceId: id,
      ClientProperties: z
        .object({
          ReconnectEnabled: z.enum(["ENABLED", "DISABLED"]).optional(),
          LogUploadEnabled: z.enum(["ENABLED", "DISABLED"]).optional(),
        })
        .describe("Client properties to apply."),
    }),
    (i, c) => c.modifyClientProperties(i as T.ModifyClientPropertiesRequest)
  ),
  defineTool(
    "ModifySamlProperties",
    "Modifies SAML 2.0 authentication properties of a directory.",
    z.object({
      ResourceId: directoryId,
      SamlProperties: z
        .object({
          Status: z.enum(["DISABLED", "ENABLED", "ENABLED_WITH_DIRECTORY_LOGIN_FALLBACK"]).optional(),
          UserAccessUrl: z.string().optional(),
          RelayStateParameterName: z.string().optional(),
        })
        .optional(),
      PropertiesToDelete: z.array(z.enum(["SAML_PROPERTIES_USER_ACCESS_URL", "SAML_PROPERTIES_RELAY_STATE_PARAMETER_NAME"])).optional(),
    }),
    (i, c) => c.modifySamlProperties(i as T.ModifySamlPropertiesRequest)
  ),
  defineTool(
    "ModifySelfservicePermissions",
    "Modifies the self-service WorkSpace management capabilities of end users.",
    z.object({
      ResourceId: directoryId,
      SelfservicePermissions: z.object({}).passthrough().describe("Self-service permissions to apply."),
    }),
    (i, c) => c.modifySelfservicePermissions(i as T.ModifySelfservicePermissionsRequest)
  ),
  defineTool(
    "ModifyWorkspaceAccessProperties",
    "Modifies which devices and operating systems can access WorkSpaces in a directory.",
    z.object({
      ResourceId: directoryId,
      WorkspaceAccessProperties: z.object({}).passthrough().describe("Access properties to apply."),
    }),
    (i, c) => c.modifyWorkspaceAccessProperties(i as T.ModifyWorkspaceAccessPropertiesRequest)
  ),
  defineTool(
    "ModifyWorkspaceCreationProperties",
    "Modifies the default WorkSpace creation properties of a directory.",
    z.object({
      ResourceId: directoryId,
      WorkspaceCreationProperties: z.object({}).passthrough().describe("Creation properties to apply."),
    }),
    (i, c) => c.modifyWorkspaceCreationProperties(i as T.ModifyWorkspaceCreationPropertiesRequest)
  ),
  defineTool(
    "ModifyWorkspaceProperties",
    "Modifies the running mode, volume sizes or compute type of a WorkSpace.",
    z.object({
      WorkspaceId: workspaceId,
      WorkspaceProperties: z.object({}).passthrough().describe("Properties to apply."),
    }),
    (i, c) => c.modifyWorkspaceProperties(i as T.ModifyWorkspacePropertiesRequest)
  ),
  defineTool(
    "ModifyWorkspaceState",
    "Sets the state of a WorkSpace to AVAILABLE or ADMIN_MAINTENANCE.",
    z.object({ WorkspaceId: workspaceId, WorkspaceState: z.enum(["AVAILABLE", "ADMIN_MAINTENANCE"]) }),
    (i, c) => c.modifyWorkspaceState(i as T.ModifyWorkspaceStateRequest)
  ),
  defineTool(
    "RebootWorkspaces",
    "Reboots one or more WorkSpaces.",
    z.object({
      RebootWorkspaceRequests: z.array(z.object({ WorkspaceId: workspaceId })).min(1).max(25),
    }),
    (i, c) => c.rebootWorkspaces(i as T.RebootWorkspacesRequest)
  ),
  defineTool(
    "RebuildWorkspaces",
    "Rebuilds a WorkSpace, resetting it to its original bundle image.",
    z.object({
      RebuildWorkspaceRequests: z.array(z.object({ WorkspaceId: workspaceId })).min(1).max(1),
    }),
    (i, c) => c.rebuildWorkspaces(i as T.RebuildWorkspacesRequest)
  ),
  defineTool(
    "RegisterWorkspaceDirectory",
    "Registers a directory with WorkSpaces.",
    z.object({
      DirectoryId: directoryId,
      SubnetIds: z.array(z.string()).max(2).optional().describe("Subnets for the VPC."),
      EnableWorkDocs: bool.describe("Whether Amazon WorkDocs is enabled."),
      EnableSelfService: bool.optional(),
      Tenancy: z.enum(["DEDICATED", "SHARED"]).optional(),
      Tags: tagList.optional(),
    }),
    (i, c) => c.registerWorkspaceDirectory(i as T.RegisterWorkspaceDirectoryRequest)
  ),
  defineTool(
    "RestoreWorkspace",
    "Restores a WorkSpace to its last known healthy state.",
    z.object({ WorkspaceId: workspaceId }),
    (i, c) => c.restoreWorkspace(i as T.RestoreWorkspaceRequest)
  ),
  defineTool(
    "RevokeIpRules",
    "Removes one or more rules from an IP access control group.",
    z.object({ GroupId: groupId, UserRules: z.array(z.string()).describe("Rules to remove.") }),
    (i, c) => c.revokeIpRules(i as T.RevokeIpRulesRequest)
  ),
  defineTool(
    "StartWorkspaces",
    "Starts WorkSpaces that are stopped.",
    z.object({
      StartWorkspaceRequests: z.array(z.object({ WorkspaceId: workspaceId.optional() })).min(1).max(25),
    }),
    (i, c) => c.startWorkspaces(i as T.StartWorkspacesRequest)
  ),
  defineTool(
    "StopWorkspaces",
    "Stops WorkSpaces that are running.",
    z.object({
      StopWorkspaceRequests: z.array(z.object({ WorkspaceId: workspaceId.optional() })).min(1).max(25),
    }),
    (i, c) => c.stopWorkspaces(i as T.StopWorkspacesRequest)
  ),
  defineTool(
    "TerminateWorkspaces",
    "Terminates WorkSpaces permanently.",
    z.object({
      TerminateWorkspaceRequests: z.array(z.object({ WorkspaceId: workspaceId })).min(1).max(25),
    }),
    (i, c) => c.terminateWorkspaces(i as T.TerminateWorkspacesRequest)
  ),
  defineTool(
    "UpdateConnectClientAddIn",
    "Updates the name or endpoint URL of an Amazon Connect client add-in.",
    z.object({
      AddInId: z.string().describe("Client add-in identifier."),
      ResourceId: directoryId,
      Name: z.string().min(1).max(64).optional(),
      URL: z.string().url().max(1024).optional(),
    }),
    (i, c) => c.updateConnectClientAddIn(i as T.UpdateConnectClientAddInRequest)
  ),
  defineTool(
    "UpdateConnectionAliasPermission",
    "Shares or unshares a connection alias with an account.",
    z.object({
      AliasId: aliasId,
      ConnectionAliasPermission: z.object({
        SharedAccountId: accountId,
        AllowAssociation: bool.describe("Whether the account may associate the alias with a directory."),
      }),
    }),
    (i, c) => c.updateConnectionAliasPermission(i as T.UpdateConnectionAliasPermissionRequest)
  ),
  defineTool(
    "UpdateRulesOfIpGroup",
    "Replaces the rules of an IP access control group.",
    z.object({ GroupId: groupId, UserRules: ipRuleList }),
    (i, c) => c.updateRulesOfIpGroup(i as T.UpdateRulesOfIpGroupRequest)
  ),
  defineTool(
    "UpdateWorkspaceBundle",
    "Updates a WorkSpace bundle with a new image.",
    z.object({ BundleId: bundleId.optional(), ImageId: imageId.optional() }),
    (i, c) => c.updateWorkspaceBundle(i as T.UpdateWorkspaceBundleRequest)
  ),
  defineTool(
    "UpdateWorkspaceImagePermission",
    "Shares or unshares an image with another account.",
    z.object({
      ImageId: imageId,
      AllowCopyImage: bool.describe("Whether the account may copy the image."),
      SharedAccountId: accountId,
    }),
    (i, c) => c.updateWorkspaceImagePermission(i as T.UpdateWorkspaceImagePermissionRequest)
  ),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: WorkspacesClient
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

// ---------------------------------------------------------------------------
// Raw input hardening
//
// Zod object schemas copy unknown keys onto a fresh object, so a hostile
// `__proto__` key is absorbed into that object's prototype and disappears
// before the SDK transport can inspect it. Every tool handler therefore
// sanitises the raw input first.
// ---------------------------------------------------------------------------
import { sanitizeJson } from "./sanitize";

interface MutableMcpTool {
  handler: (input: unknown, client?: WorkspacesClient) => Promise<unknown>;
}

for (const tool of MCP_TOOLS as unknown as MutableMcpTool[]) {
  const original = tool.handler;
  tool.handler = (input: unknown, client?: WorkspacesClient): Promise<unknown> =>
    original(sanitizeJson(input), client);
}

// Importing the hardening module installs request validation on the transport,
// so a consumer that only loads the MCP surface is still protected.
import "./hardened";
