/**
 * Semantic MCP server for AWS Directory Service (2015-04-16).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Raw tool input is hardened (depth, size, prototype keys) before it ever
 * reaches a Zod schema, so hostile payloads can not exhaust the process.
 */
import { z } from "zod";
import {
  DsClient,
  SERVICE_TARGET_PREFIX,
  type AcceptSharedDirectoryRequest,
  type AddIpRoutesRequest,
  type AddRegionRequest,
  type AddTagsToResourceRequest,
  type CancelSchemaExtensionRequest,
  type ConnectDirectoryRequest,
  type CreateAliasRequest,
  type CreateComputerRequest,
  type CreateConditionalForwarderRequest,
  type CreateDirectoryRequest,
  type CreateLogSubscriptionRequest,
  type CreateMicrosoftADRequest,
  type CreateSnapshotRequest,
  type CreateTrustRequest,
  type DeleteConditionalForwarderRequest,
  type DeleteDirectoryRequest,
  type DeleteLogSubscriptionRequest,
  type DeleteSnapshotRequest,
  type DeleteTrustRequest,
  type DeregisterCertificateRequest,
  type DeregisterEventTopicRequest,
  type DescribeCertificateRequest,
  type DescribeClientAuthenticationSettingsRequest,
  type DescribeConditionalForwardersRequest,
  type DescribeDirectoriesRequest,
  type DescribeDomainControllersRequest,
  type DescribeEventTopicsRequest,
  type DescribeLDAPSSettingsRequest,
  type DescribeRegionsRequest,
  type DescribeSettingsRequest,
  type DescribeSharedDirectoriesRequest,
  type DescribeSnapshotsRequest,
  type DescribeTrustsRequest,
  type DescribeUpdateDirectoryRequest,
  type DisableClientAuthenticationRequest,
  type DisableLDAPSRequest,
  type DisableRadiusRequest,
  type DisableSsoRequest,
  type EnableClientAuthenticationRequest,
  type EnableLDAPSRequest,
  type EnableRadiusRequest,
  type EnableSsoRequest,
  type GetSnapshotLimitsRequest,
  type JsonObject,
  type ListCertificatesRequest,
  type ListIpRoutesRequest,
  type ListLogSubscriptionsRequest,
  type ListSchemaExtensionsRequest,
  type ListTagsForResourceRequest,
  type RegisterCertificateRequest,
  type RegisterEventTopicRequest,
  type RejectSharedDirectoryRequest,
  type RemoveIpRoutesRequest,
  type RemoveRegionRequest,
  type RemoveTagsFromResourceRequest,
  type ResetUserPasswordRequest,
  type RestoreFromSnapshotRequest,
  type ShareDirectoryRequest,
  type StartSchemaExtensionRequest,
  type UnshareDirectoryRequest,
  type UpdateConditionalForwarderRequest,
  type UpdateDirectorySetupRequest,
  type UpdateNumberOfDomainControllersRequest,
  type UpdateRadiusRequest,
  type UpdateSettingsRequest,
  type UpdateTrustRequest,
  type VerifyTrustRequest,
} from "./client";
import { hardenPayload, redactSecrets } from "./security";

/** Tool names are plain operation identifiers; anything else is rejected. */
const TOOL_NAME = /^[A-Z][A-Za-z0-9]{0,63}$/;

/** Limits applied to untrusted MCP tool input before schema validation. */
const MCP_INPUT_LIMITS = { maxDepth: 16, maxNodes: 20_000, maxStringLength: 1_000_000 };

const directoryIdSchema = z
  .string()
  .max(64)
  .regex(/^d-[0-9a-f]{10}$/)
  .describe("Identifier of a directory, e.g. d-9267633c56.");

const resourceIdSchema = z
  .string()
  .max(64)
  .regex(/^[d]-[0-9a-f]{10}$/)
  .describe("Identifier of the directory used as a tagged resource, e.g. d-9267633c56.");

const regionNameSchema = z
  .string()
  .min(8)
  .max(32)
  .describe("AWS Region name, e.g. us-east-1.");

const nextTokenSchema = z
  .string()
  .max(2048)
  .describe("Opaque pagination token returned by a previous call.");

const limitSchema = z
  .number()
  .finite()
  .int()
  .min(0)
  .describe("Maximum number of items to return. Zero means the operation maximum.");

const pageLimitSchema = z
  .number()
  .finite()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of items to return on one page (1-50).");

const tagsSchema = z
  .array(z.object({ Key: z.string().max(128), Value: z.string().max(256) }).strict())
  .max(50)
  .describe("Tags to assign to the directory.");

const tagKeysSchema = z
  .array(z.string().max(128))
  .max(50)
  .describe("Tag keys to remove from the directory.");

const dnsIpAddrsSchema = z
  .array(z.string().max(45))
  .max(6)
  .describe("IP addresses of DNS servers.");

const vpcIdSchema = z.string().max(64).describe("Identifier of the VPC, e.g. vpc-1a2b3c4d.");

const subnetIdsSchema = z
  .array(z.string().max(64))
  .min(2)
  .max(12)
  .describe("Identifiers of the subnets for the directory servers.");

const directoryVpcSettingsSchema = z
  .object({ VpcId: vpcIdSchema, SubnetIds: subnetIdsSchema })
  .strict()
  .describe("VPC settings of a directory.");

const radiusSettingsSchema = z
  .object({
    RadiusServers: z
      .array(z.string().min(1).max(256))
      .max(6)
      .optional()
      .describe("Fully qualified domain names or IP addresses of the RADIUS server endpoints."),
    RadiusPort: z
      .number()
      .finite()
      .int()
      .min(1025)
      .max(65535)
      .optional()
      .describe("Port the RADIUS server uses for communications."),
    RadiusTimeout: z
      .number()
      .finite()
      .int()
      .min(1)
      .max(20)
      .optional()
      .describe("Seconds to wait for the RADIUS server to respond."),
    RadiusRetries: z
      .number()
      .finite()
      .int()
      .min(0)
      .max(10)
      .optional()
      .describe("Maximum number of attempts to contact the RADIUS server."),
    SharedSecret: z
      .string()
      .min(8)
      .max(512)
      .optional()
      .describe("Shared secret required for enabling RADIUS on the directory."),
    AuthenticationProtocol: z
      .enum(["PAP", "CHAP", "MS-CHAPv1", "MS-CHAPv2"])
      .optional()
      .describe("Protocol used for the RADIUS endpoints."),
    DisplayLabel: z.string().min(1).max(64).optional().describe("Display label of the RADIUS server."),
    UseSameUsername: z.boolean().optional().describe("Whether the same user name is used."),
  })
  .strict()
  .describe("RADIUS server configuration.");

const settingsSchema = z
  .array(z.object({ Name: z.string().max(256), Value: z.string().max(1024) }).strict())
  .max(20)
  .describe("Directory settings to update.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: DsClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: DsClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: DsClient) => Promise<unknown>;
}

let sharedClient: DsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DsClient {
  if (sharedClient === null) {
    sharedClient = new DsClient();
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
    handler: (input: unknown, client?: DsClient): Promise<unknown> => {
      const hardened = hardenPayload(input, MCP_INPUT_LIMITS);
      const parsed = spec.inputSchema.parse(hardened) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

function targetPath(name: string): string {
  return `/#X-Amz-Target=${SERVICE_TARGET_PREFIX}.${name}`;
}

const emptyInputSchema = z.object({}).describe("This operation takes no input parameters.");

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AcceptSharedDirectory",
    description: "Accepts a directory sharing request that was sent from the directory owner account.",
    method: "POST",
    path: targetPath("AcceptSharedDirectory"),
    inputSchema: z.object({ SharedDirectoryId: directoryIdSchema }),
    handler: (input, client) =>
      client.acceptSharedDirectory(input as AcceptSharedDirectoryRequest),
  }),
  defineTool({
    name: "AddIpRoutes",
    description: "Adds CIDR address blocks to the routing table of a directory.",
    method: "POST",
    path: targetPath("AddIpRoutes"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      IpRoutes: z
        .array(
          z
            .object({ CidrIp: z.string().max(64).optional(), Description: z.string().max(256).optional() })
            .strict()
        )
        .max(50)
        .describe("IP address blocks, in CIDR format, of the traffic to route."),
      UpdateSecurityGroupForDirectoryControllers: z
        .boolean()
        .optional()
        .describe("Whether to update the security group rules of the directory controllers."),
    }),
    handler: (input, client) => client.addIpRoutes(input as AddIpRoutesRequest),
  }),
  defineTool({
    name: "AddRegion",
    description: "Adds two domain controllers in the specified Region for the specified directory.",
    method: "POST",
    path: targetPath("AddRegion"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      RegionName: regionNameSchema,
      VPCSettings: directoryVpcSettingsSchema,
    }),
    handler: (input, client) => client.addRegion(input as AddRegionRequest),
  }),
  defineTool({
    name: "AddTagsToResource",
    description: "Adds or overwrites one or more tags for the specified directory.",
    method: "POST",
    path: targetPath("AddTagsToResource"),
    inputSchema: z.object({ ResourceId: resourceIdSchema, Tags: tagsSchema }),
    handler: (input, client) => client.addTagsToResource(input as AddTagsToResourceRequest),
  }),
  defineTool({
    name: "CancelSchemaExtension",
    description: "Cancels an in-progress schema extension to a Microsoft AD directory.",
    method: "POST",
    path: targetPath("CancelSchemaExtension"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      SchemaExtensionId: z
        .string()
        .max(256)
        .describe("Identifier of the schema extension to cancel."),
    }),
    handler: (input, client) => client.cancelSchemaExtension(input as CancelSchemaExtensionRequest),
  }),
  defineTool({
    name: "ConnectDirectory",
    description: "Creates an AD Connector to connect to a self-managed directory.",
    method: "POST",
    path: targetPath("ConnectDirectory"),
    inputSchema: z.object({
      Name: z.string().max(1024).describe("Fully qualified name of your self-managed directory."),
      ShortName: z.string().max(64).optional().describe("NetBIOS name of your self-managed directory."),
      Password: z.string().min(1).max(128).describe("Password of the self-managed user account."),
      Description: z.string().max(128).optional().describe("Description for the directory."),
      Size: z.enum(["Small", "Large"]).describe("Size of the directory."),
      ConnectSettings: z
        .object({
          VpcId: vpcIdSchema,
          SubnetIds: subnetIdsSchema,
          CustomerDnsIps: dnsIpAddrsSchema,
          CustomerUserName: z
            .string()
            .max(64)
            .describe("User name of an account in your self-managed directory."),
        })
        .strict()
        .describe("Additional information for the AD Connector."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.connectDirectory(input as ConnectDirectoryRequest),
  }),
  defineTool({
    name: "CreateAlias",
    description: "Creates an alias for a directory and assigns the alias to the directory.",
    method: "POST",
    path: targetPath("CreateAlias"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      Alias: z
        .string()
        .min(1)
        .max(62)
        .describe("Requested alias; must be unique amongst all aliases in AWS."),
    }),
    handler: (input, client) => client.createAlias(input as CreateAliasRequest),
  }),
  defineTool({
    name: "CreateComputer",
    description: "Creates an Active Directory computer object in the specified directory.",
    method: "POST",
    path: targetPath("CreateComputer"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      ComputerName: z.string().min(1).max(15).describe("Name of the computer account."),
      Password: z
        .string()
        .min(8)
        .max(64)
        .describe("One-time password used to join the computer to the directory."),
      OrganizationalUnitDistinguishedName: z
        .string()
        .min(1)
        .max(2000)
        .optional()
        .describe("Distinguished name of the organizational unit for the computer account."),
      ComputerAttributes: z
        .array(z.object({ Name: z.string().max(256), Value: z.string().max(1024) }).strict())
        .max(50)
        .optional()
        .describe("LDAP attributes to apply to the computer account."),
    }),
    handler: (input, client) => client.createComputer(input as CreateComputerRequest),
  }),
  defineTool({
    name: "CreateConditionalForwarder",
    description: "Creates a conditional forwarder associated with your directory.",
    method: "POST",
    path: targetPath("CreateConditionalForwarder"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      RemoteDomainName: z
        .string()
        .max(1024)
        .describe("Fully qualified domain name of the remote domain."),
      DnsIpAddrs: dnsIpAddrsSchema,
    }),
    handler: (input, client) =>
      client.createConditionalForwarder(input as CreateConditionalForwarderRequest),
  }),
  defineTool({
    name: "CreateDirectory",
    description: "Creates a Simple AD directory.",
    method: "POST",
    path: targetPath("CreateDirectory"),
    inputSchema: z.object({
      Name: z.string().max(1024).describe("Fully qualified name for the directory, e.g. corp.example.com."),
      ShortName: z.string().max(64).optional().describe("NetBIOS name of the directory, e.g. CORP."),
      Password: z
        .string()
        .min(8)
        .max(64)
        .describe("Password for the directory administrator account."),
      Description: z.string().max(128).optional().describe("Description for the directory."),
      Size: z.enum(["Small", "Large"]).describe("Size of the directory."),
      VpcSettings: directoryVpcSettingsSchema.optional(),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createDirectory(input as CreateDirectoryRequest),
  }),
  defineTool({
    name: "CreateLogSubscription",
    description: "Creates a subscription to forward domain controller logs to a CloudWatch log group.",
    method: "POST",
    path: targetPath("CreateLogSubscription"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      LogGroupName: z
        .string()
        .min(1)
        .max(512)
        .describe("Name of the CloudWatch log group receiving the domain controller logs."),
    }),
    handler: (input, client) => client.createLogSubscription(input as CreateLogSubscriptionRequest),
  }),
  defineTool({
    name: "CreateMicrosoftAD",
    description: "Creates a Managed Microsoft AD directory in the AWS Cloud.",
    method: "POST",
    path: targetPath("CreateMicrosoftAD"),
    inputSchema: z.object({
      Name: z.string().max(1024).describe("Fully qualified domain name, e.g. corp.example.com."),
      ShortName: z.string().max(64).optional().describe("NetBIOS name for your domain, e.g. CORP."),
      Password: z.string().min(8).max(64).describe("Password for the default administrative user."),
      Description: z.string().max(128).optional().describe("Description for the directory."),
      VpcSettings: directoryVpcSettingsSchema,
      Edition: z.enum(["Enterprise", "Standard"]).optional().describe("Edition of the directory."),
      Tags: tagsSchema.optional(),
    }),
    handler: (input, client) => client.createMicrosoftAD(input as CreateMicrosoftADRequest),
  }),
  defineTool({
    name: "CreateSnapshot",
    description: "Creates a snapshot of a Simple AD or Microsoft AD directory.",
    method: "POST",
    path: targetPath("CreateSnapshot"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      Name: z.string().max(128).optional().describe("Descriptive name to apply to the snapshot."),
    }),
    handler: (input, client) => client.createSnapshot(input as CreateSnapshotRequest),
  }),
  defineTool({
    name: "CreateTrust",
    description: "Initiates the creation of a trust relationship with an external domain.",
    method: "POST",
    path: targetPath("CreateTrust"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      RemoteDomainName: z.string().max(1024).describe("FQDN of the external domain."),
      TrustPassword: z.string().min(1).max(128).describe("Trust password of the external domain."),
      TrustDirection: z
        .enum(["One-Way: Outgoing", "One-Way: Incoming", "Two-Way"])
        .describe("Direction of the trust relationship."),
      TrustType: z.enum(["Forest", "External"]).optional().describe("Type of trust relationship."),
      ConditionalForwarderIpAddrs: dnsIpAddrsSchema.optional(),
      SelectiveAuth: z.enum(["Enabled", "Disabled"]).optional().describe("Selective authentication."),
    }),
    handler: (input, client) => client.createTrust(input as CreateTrustRequest),
  }),
  defineTool({
    name: "DeleteConditionalForwarder",
    description: "Deletes a conditional forwarder that has been set up for your directory.",
    method: "POST",
    path: targetPath("DeleteConditionalForwarder"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      RemoteDomainName: z.string().max(1024).describe("FQDN of the remote domain."),
    }),
    handler: (input, client) =>
      client.deleteConditionalForwarder(input as DeleteConditionalForwarderRequest),
  }),
  defineTool({
    name: "DeleteDirectory",
    description: "Deletes an Directory Service directory.",
    method: "POST",
    path: targetPath("DeleteDirectory"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema }),
    handler: (input, client) => client.deleteDirectory(input as DeleteDirectoryRequest),
  }),
  defineTool({
    name: "DeleteLogSubscription",
    description: "Deletes the specified log subscription.",
    method: "POST",
    path: targetPath("DeleteLogSubscription"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema }),
    handler: (input, client) => client.deleteLogSubscription(input as DeleteLogSubscriptionRequest),
  }),
  defineTool({
    name: "DeleteSnapshot",
    description: "Deletes a directory snapshot.",
    method: "POST",
    path: targetPath("DeleteSnapshot"),
    inputSchema: z.object({
      SnapshotId: z.string().max(64).describe("Identifier of the directory snapshot to delete."),
    }),
    handler: (input, client) => client.deleteSnapshot(input as DeleteSnapshotRequest),
  }),
  defineTool({
    name: "DeleteTrust",
    description: "Deletes an existing trust relationship between your directory and an external domain.",
    method: "POST",
    path: targetPath("DeleteTrust"),
    inputSchema: z.object({
      TrustId: z.string().max(64).describe("Identifier of the trust relationship to delete."),
      DeleteAssociatedConditionalForwarder: z
        .boolean()
        .optional()
        .describe("Whether to delete the associated conditional forwarder."),
    }),
    handler: (input, client) => client.deleteTrust(input as DeleteTrustRequest),
  }),
  defineTool({
    name: "DeregisterCertificate",
    description: "Deletes a registered certificate from the system.",
    method: "POST",
    path: targetPath("DeregisterCertificate"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      CertificateId: z.string().max(64).describe("Identifier of the certificate."),
    }),
    handler: (input, client) => client.deregisterCertificate(input as DeregisterCertificateRequest),
  }),
  defineTool({
    name: "DeregisterEventTopic",
    description: "Removes the specified directory as a publisher to an Amazon SNS topic.",
    method: "POST",
    path: targetPath("DeregisterEventTopic"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      TopicName: z.string().min(1).max(256).describe("Name of the Amazon SNS topic."),
    }),
    handler: (input, client) => client.deregisterEventTopic(input as DeregisterEventTopicRequest),
  }),
  defineTool({
    name: "DescribeCertificate",
    description: "Displays information about a registered certificate.",
    method: "POST",
    path: targetPath("DescribeCertificate"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      CertificateId: z.string().max(64).describe("Identifier of the certificate."),
    }),
    handler: (input, client) => client.describeCertificate(input as DescribeCertificateRequest),
  }),
  defineTool({
    name: "DescribeClientAuthenticationSettings",
    description: "Retrieves information about the client authentication types of a directory.",
    method: "POST",
    path: targetPath("DescribeClientAuthenticationSettings"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      Type: z.enum(["SmartCard", "SmartCardOrPassword"]).optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: pageLimitSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeClientAuthenticationSettings(
        input as DescribeClientAuthenticationSettingsRequest
      ),
  }),
  defineTool({
    name: "DescribeConditionalForwarders",
    description: "Obtains information about the conditional forwarders for this account.",
    method: "POST",
    path: targetPath("DescribeConditionalForwarders"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      RemoteDomainNames: z.array(z.string().max(1024)).max(5).optional(),
    }),
    handler: (input, client) =>
      client.describeConditionalForwarders(input as DescribeConditionalForwardersRequest),
  }),
  defineTool({
    name: "DescribeDirectories",
    description: "Obtains information about the directories that belong to this account.",
    method: "POST",
    path: targetPath("DescribeDirectories"),
    inputSchema: z.object({
      DirectoryIds: z.array(directoryIdSchema).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) => client.describeDirectories(input as DescribeDirectoriesRequest),
  }),
  defineTool({
    name: "DescribeDomainControllers",
    description: "Provides information about any domain controllers in your directory.",
    method: "POST",
    path: targetPath("DescribeDomainControllers"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      DomainControllerIds: z.array(z.string().max(64)).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeDomainControllers(input as DescribeDomainControllersRequest),
  }),
  defineTool({
    name: "DescribeEventTopics",
    description: "Obtains information about which Amazon SNS topics receive status messages.",
    method: "POST",
    path: targetPath("DescribeEventTopics"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema.optional(),
      TopicNames: z.array(z.string().max(256)).max(5).optional(),
    }),
    handler: (input, client) => client.describeEventTopics(input as DescribeEventTopicsRequest),
  }),
  defineTool({
    name: "DescribeLDAPSSettings",
    description: "Describes the status of LDAP security for the specified directory.",
    method: "POST",
    path: targetPath("DescribeLDAPSSettings"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      Type: z.enum(["Client"]).optional().describe("Type of LDAP security."),
      NextToken: nextTokenSchema.optional(),
      Limit: pageLimitSchema.optional(),
    }),
    handler: (input, client) => client.describeLDAPSSettings(input as DescribeLDAPSSettingsRequest),
  }),
  defineTool({
    name: "DescribeRegions",
    description: "Provides information about the Regions configured for multi-Region replication.",
    method: "POST",
    path: targetPath("DescribeRegions"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      RegionName: regionNameSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeRegions(input as DescribeRegionsRequest),
  }),
  defineTool({
    name: "DescribeSettings",
    description: "Retrieves information about the configurable settings for a directory.",
    method: "POST",
    path: targetPath("DescribeSettings"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      Status: z
        .enum(["Requested", "Updating", "Updated", "Failed", "Default"])
        .optional()
        .describe("Status of the settings to retrieve."),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.describeSettings(input as DescribeSettingsRequest),
  }),
  defineTool({
    name: "DescribeSharedDirectories",
    description: "Returns the shared directories in your account.",
    method: "POST",
    path: targetPath("DescribeSharedDirectories"),
    inputSchema: z.object({
      OwnerDirectoryId: directoryIdSchema,
      SharedDirectoryIds: z.array(directoryIdSchema).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeSharedDirectories(input as DescribeSharedDirectoriesRequest),
  }),
  defineTool({
    name: "DescribeSnapshots",
    description: "Obtains information about the directory snapshots that belong to this account.",
    method: "POST",
    path: targetPath("DescribeSnapshots"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema.optional(),
      SnapshotIds: z.array(z.string().max(64)).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) => client.describeSnapshots(input as DescribeSnapshotsRequest),
  }),
  defineTool({
    name: "DescribeTrusts",
    description: "Obtains information about the trust relationships for this account.",
    method: "POST",
    path: targetPath("DescribeTrusts"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema.optional(),
      TrustIds: z.array(z.string().max(64)).max(100).optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) => client.describeTrusts(input as DescribeTrustsRequest),
  }),
  defineTool({
    name: "DescribeUpdateDirectory",
    description: "Describes the updates of a directory for a particular update type.",
    method: "POST",
    path: targetPath("DescribeUpdateDirectory"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      UpdateType: z.enum(["OS"]).describe("Type of updates to describe."),
      RegionName: regionNameSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.describeUpdateDirectory(input as DescribeUpdateDirectoryRequest),
  }),
  defineTool({
    name: "DisableClientAuthentication",
    description: "Disables alternative client authentication methods for the specified directory.",
    method: "POST",
    path: targetPath("DisableClientAuthentication"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      Type: z.enum(["SmartCard", "SmartCardOrPassword"]).describe("Client authentication type."),
    }),
    handler: (input, client) =>
      client.disableClientAuthentication(input as DisableClientAuthenticationRequest),
  }),
  defineTool({
    name: "DisableLDAPS",
    description: "Deactivates LDAP secure calls for the specified directory.",
    method: "POST",
    path: targetPath("DisableLDAPS"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema, Type: z.enum(["Client"]) }),
    handler: (input, client) => client.disableLDAPS(input as DisableLDAPSRequest),
  }),
  defineTool({
    name: "DisableRadius",
    description: "Disables multi-factor authentication with a RADIUS server for a directory.",
    method: "POST",
    path: targetPath("DisableRadius"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema }),
    handler: (input, client) => client.disableRadius(input as DisableRadiusRequest),
  }),
  defineTool({
    name: "DisableSso",
    description: "Disables single sign-on for a directory.",
    method: "POST",
    path: targetPath("DisableSso"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      UserName: z.string().max(64).optional().describe("Alternate account user name for AD Connector."),
      Password: z.string().min(1).max(128).optional().describe("Password of the alternate account."),
    }),
    handler: (input, client) => client.disableSso(input as DisableSsoRequest),
  }),
  defineTool({
    name: "EnableClientAuthentication",
    description: "Enables alternative client authentication methods for the specified directory.",
    method: "POST",
    path: targetPath("EnableClientAuthentication"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      Type: z.enum(["SmartCard", "SmartCardOrPassword"]).describe("Client authentication type."),
    }),
    handler: (input, client) =>
      client.enableClientAuthentication(input as EnableClientAuthenticationRequest),
  }),
  defineTool({
    name: "EnableLDAPS",
    description: "Activates the switch for the specific directory to always use LDAP secure calls.",
    method: "POST",
    path: targetPath("EnableLDAPS"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema, Type: z.enum(["Client"]) }),
    handler: (input, client) => client.enableLDAPS(input as EnableLDAPSRequest),
  }),
  defineTool({
    name: "EnableRadius",
    description: "Enables multi-factor authentication with a RADIUS server for a directory.",
    method: "POST",
    path: targetPath("EnableRadius"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema, RadiusSettings: radiusSettingsSchema }),
    handler: (input, client) => client.enableRadius(input as EnableRadiusRequest),
  }),
  defineTool({
    name: "EnableSso",
    description: "Enables single sign-on for a directory.",
    method: "POST",
    path: targetPath("EnableSso"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      UserName: z.string().max(64).optional().describe("Alternate account user name for AD Connector."),
      Password: z.string().min(1).max(128).optional().describe("Password of the alternate account."),
    }),
    handler: (input, client) => client.enableSso(input as EnableSsoRequest),
  }),
  defineTool({
    name: "GetDirectoryLimits",
    description: "Obtains directory limit information for the current Region.",
    method: "POST",
    path: targetPath("GetDirectoryLimits"),
    inputSchema: emptyInputSchema,
    handler: (_input, client) => client.getDirectoryLimits(),
  }),
  defineTool({
    name: "GetSnapshotLimits",
    description: "Obtains the manual snapshot limits for a directory.",
    method: "POST",
    path: targetPath("GetSnapshotLimits"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema }),
    handler: (input, client) => client.getSnapshotLimits(input as GetSnapshotLimitsRequest),
  }),
  defineTool({
    name: "ListCertificates",
    description: "Lists all certificates registered for secure LDAP or client certificate authentication.",
    method: "POST",
    path: targetPath("ListCertificates"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      NextToken: nextTokenSchema.optional(),
      Limit: pageLimitSchema.optional(),
    }),
    handler: (input, client) => client.listCertificates(input as ListCertificatesRequest),
  }),
  defineTool({
    name: "ListIpRoutes",
    description: "Lists the address blocks that you have added to a directory.",
    method: "POST",
    path: targetPath("ListIpRoutes"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) => client.listIpRoutes(input as ListIpRoutesRequest),
  }),
  defineTool({
    name: "ListLogSubscriptions",
    description: "Lists the active log subscriptions for the AWS account.",
    method: "POST",
    path: targetPath("ListLogSubscriptions"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) => client.listLogSubscriptions(input as ListLogSubscriptionsRequest),
  }),
  defineTool({
    name: "ListSchemaExtensions",
    description: "Lists all schema extensions applied to a Microsoft AD directory.",
    method: "POST",
    path: targetPath("ListSchemaExtensions"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) => client.listSchemaExtensions(input as ListSchemaExtensionsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists all tags on a directory.",
    method: "POST",
    path: targetPath("ListTagsForResource"),
    inputSchema: z.object({
      ResourceId: resourceIdSchema,
      NextToken: nextTokenSchema.optional(),
      Limit: limitSchema.optional(),
    }),
    handler: (input, client) => client.listTagsForResource(input as ListTagsForResourceRequest),
  }),
  defineTool({
    name: "RegisterCertificate",
    description: "Registers a certificate for secure LDAP or client certificate authentication.",
    method: "POST",
    path: targetPath("RegisterCertificate"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      CertificateData: z.string().min(1).max(8192).describe("PEM string of the certificate."),
      Type: z.enum(["ClientCertAuth", "ClientLDAPS"]).optional(),
      ClientCertAuthSettings: z
        .object({ OCSPUrl: z.string().min(1).max(1024).optional() })
        .strict()
        .optional()
        .describe("Client certificate authentication settings."),
    }),
    handler: (input, client) => client.registerCertificate(input as RegisterCertificateRequest),
  }),
  defineTool({
    name: "RegisterEventTopic",
    description: "Associates a directory with an Amazon SNS topic.",
    method: "POST",
    path: targetPath("RegisterEventTopic"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      TopicName: z.string().min(1).max(256).describe("Amazon SNS topic name."),
    }),
    handler: (input, client) => client.registerEventTopic(input as RegisterEventTopicRequest),
  }),
  defineTool({
    name: "RejectSharedDirectory",
    description: "Rejects a directory sharing request that was sent from the directory owner account.",
    method: "POST",
    path: targetPath("RejectSharedDirectory"),
    inputSchema: z.object({ SharedDirectoryId: directoryIdSchema }),
    handler: (input, client) =>
      client.rejectSharedDirectory(input as RejectSharedDirectoryRequest),
  }),
  defineTool({
    name: "RemoveIpRoutes",
    description: "Removes IP address blocks from a directory.",
    method: "POST",
    path: targetPath("RemoveIpRoutes"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      CidrIps: z.array(z.string().max(64)).max(50).describe("IP address blocks to remove."),
    }),
    handler: (input, client) => client.removeIpRoutes(input as RemoveIpRoutesRequest),
  }),
  defineTool({
    name: "RemoveRegion",
    description: "Stops all replication and removes the domain controllers from a Region.",
    method: "POST",
    path: targetPath("RemoveRegion"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema }),
    handler: (input, client) => client.removeRegion(input as RemoveRegionRequest),
  }),
  defineTool({
    name: "RemoveTagsFromResource",
    description: "Removes tags from a directory.",
    method: "POST",
    path: targetPath("RemoveTagsFromResource"),
    inputSchema: z.object({ ResourceId: resourceIdSchema, TagKeys: tagKeysSchema }),
    handler: (input, client) => client.removeTagsFromResource(input as RemoveTagsFromResourceRequest),
  }),
  defineTool({
    name: "ResetUserPassword",
    description: "Resets the password for any user in your directory.",
    method: "POST",
    path: targetPath("ResetUserPassword"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      UserName: z
        .string()
        .min(1)
        .max(64)
        .describe("User name of the user whose password is reset."),
      NewPassword: z.string().min(1).max(127).describe("New password for the user."),
    }),
    handler: (input, client) => client.resetUserPassword(input as ResetUserPasswordRequest),
  }),
  defineTool({
    name: "RestoreFromSnapshot",
    description: "Restores a directory using an existing directory snapshot.",
    method: "POST",
    path: targetPath("RestoreFromSnapshot"),
    inputSchema: z.object({
      SnapshotId: z.string().max(64).describe("Identifier of the snapshot."),
    }),
    handler: (input, client) => client.restoreFromSnapshot(input as RestoreFromSnapshotRequest),
  }),
  defineTool({
    name: "ShareDirectory",
    description: "Shares a specified directory with another AWS account.",
    method: "POST",
    path: targetPath("ShareDirectory"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      ShareNotes: z.string().max(1024).optional().describe("Notes sent to the directory consumer."),
      ShareTarget: z
        .object({ Id: z.string().max(12).describe("Account identifier."), Type: z.enum(["ACCOUNT"]) })
        .strict()
        .describe("Directory consumer account."),
      ShareMethod: z.enum(["ORGANIZATIONS", "HANDSHAKE"]).describe("Method used to share."),
    }),
    handler: (input, client) => client.shareDirectory(input as ShareDirectoryRequest),
  }),
  defineTool({
    name: "StartSchemaExtension",
    description: "Applies a schema extension to a Microsoft AD directory.",
    method: "POST",
    path: targetPath("StartSchemaExtension"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      CreateSnapshotBeforeSchemaExtension: z
        .boolean()
        .describe("Whether to snapshot the directory before applying the extension."),
      LdifContent: z.string().min(1).max(500000).describe("LDIF file represented as a string."),
      Description: z.string().max(128).describe("Description of the schema extension."),
    }),
    handler: (input, client) => client.startSchemaExtension(input as StartSchemaExtensionRequest),
  }),
  defineTool({
    name: "UnshareDirectory",
    description: "Stops the directory sharing between the directory owner and consumer accounts.",
    method: "POST",
    path: targetPath("UnshareDirectory"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      UnshareTarget: z
        .object({ Id: z.string().max(12).describe("Account identifier."), Type: z.enum(["ACCOUNT"]) })
        .strict()
        .describe("Directory consumer account."),
    }),
    handler: (input, client) => client.unshareDirectory(input as UnshareDirectoryRequest),
  }),
  defineTool({
    name: "UpdateConditionalForwarder",
    description: "Updates a conditional forwarder that has been set up for your directory.",
    method: "POST",
    path: targetPath("UpdateConditionalForwarder"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      RemoteDomainName: z.string().max(1024).describe("FQDN of the remote domain."),
      DnsIpAddrs: dnsIpAddrsSchema,
    }),
    handler: (input, client) =>
      client.updateConditionalForwarder(input as UpdateConditionalForwarderRequest),
  }),
  defineTool({
    name: "UpdateDirectorySetup",
    description: "Updates the directory for a particular update type.",
    method: "POST",
    path: targetPath("UpdateDirectorySetup"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      UpdateType: z.enum(["OS"]).describe("Type of update to perform."),
      OSUpdateSettings: z
        .object({ OSVersion: z.enum(["SERVER_2012", "SERVER_2019"]).optional() })
        .strict()
        .optional()
        .describe("OS update settings."),
      CreateSnapshotBeforeUpdate: z
        .boolean()
        .optional()
        .describe("Whether to snapshot the directory before updating."),
    }),
    handler: (input, client) => client.updateDirectorySetup(input as UpdateDirectorySetupRequest),
  }),
  defineTool({
    name: "UpdateNumberOfDomainControllers",
    description: "Adds or removes domain controllers to or from the directory.",
    method: "POST",
    path: targetPath("UpdateNumberOfDomainControllers"),
    inputSchema: z.object({
      DirectoryId: directoryIdSchema,
      DesiredNumber: z
        .number()
        .finite()
        .int()
        .min(2)
        .describe("Desired number of domain controllers."),
    }),
    handler: (input, client) =>
      client.updateNumberOfDomainControllers(input as UpdateNumberOfDomainControllersRequest),
  }),
  defineTool({
    name: "UpdateRadius",
    description: "Updates the RADIUS server information for a directory.",
    method: "POST",
    path: targetPath("UpdateRadius"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema, RadiusSettings: radiusSettingsSchema }),
    handler: (input, client) => client.updateRadius(input as UpdateRadiusRequest),
  }),
  defineTool({
    name: "UpdateSettings",
    description: "Updates the configurable settings for the specified directory.",
    method: "POST",
    path: targetPath("UpdateSettings"),
    inputSchema: z.object({ DirectoryId: directoryIdSchema, Settings: settingsSchema }),
    handler: (input, client) => client.updateSettings(input as UpdateSettingsRequest),
  }),
  defineTool({
    name: "UpdateTrust",
    description: "Updates the trust set up between your directory and a self-managed Active Directory.",
    method: "POST",
    path: targetPath("UpdateTrust"),
    inputSchema: z.object({
      TrustId: z.string().max(64).describe("Identifier of the trust relationship."),
      SelectiveAuth: z.enum(["Enabled", "Disabled"]).optional().describe("Selective authentication."),
    }),
    handler: (input, client) => client.updateTrust(input as UpdateTrustRequest),
  }),
  defineTool({
    name: "VerifyTrust",
    description: "Verifies a trust relationship between your directory and an external domain.",
    method: "POST",
    path: targetPath("VerifyTrust"),
    inputSchema: z.object({
      TrustId: z.string().max(64).describe("Identifier of the trust relationship to verify."),
    }),
    handler: (input, client) => client.verifyTrust(input as VerifyTrustRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  if (!TOOL_NAME.test(name)) {
    return undefined;
  }
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: DsClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    const safeName = redactSecrets(String(name)).slice(0, 64);
    throw new Error(`Unknown MCP tool: ${safeName}`);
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
