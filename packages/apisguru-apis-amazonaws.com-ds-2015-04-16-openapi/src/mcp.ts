/**
 * Semantic MCP server for AWS Directory Service (2015-04-16).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are generated from the shared route table, so the MCP surface can not
 * drift from the SDK surface: one row drives the SDK method, the endpoint
 * manifest entry and the MCP tool.
 */
import { z } from "zod";
import { DsClient, ROUTES, type JsonObject, type OperationId } from "./client";
import { hardenPayload, redactSecrets } from "./security";

/** Tool names are plain operation identifiers; anything else is rejected. */
const TOOL_NAME = /^[A-Z][A-Za-z0-9]{0,63}$/;

/** Limits applied to untrusted MCP tool input before schema validation. */
const MCP_INPUT_LIMITS = { maxDepth: 16, maxNodes: 20_000, maxStringLength: 1_000_000 };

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

const str = (max: number): z.ZodString => z.string().max(max);
const req = (max: number): z.ZodString => z.string().min(1).max(max);

const directoryId = z
  .string()
  .max(64)
  .regex(/^d-[0-9a-f]{10}$/)
  .describe("Identifier of a directory, e.g. d-9267633c56.");

const resourceId = z
  .string()
  .max(64)
  .regex(/^d-[0-9a-f]{10}$/)
  .describe("Identifier of the directory used as a tagged resource.");

const regionName = z.string().min(8).max(32).describe("AWS Region name, e.g. us-east-1.");

const nextToken = z.string().max(2048).describe("Opaque pagination token from a previous call.");

const limit = z
  .number()
  .finite()
  .int()
  .min(0)
  .describe("Maximum number of items to return; zero means the operation maximum.");

const pageLimit = z
  .number()
  .finite()
  .int()
  .min(1)
  .max(50)
  .describe("Maximum number of items to return on one page (1-50).");

const tags = z
  .array(z.object({ Key: str(128), Value: str(256) }).strict())
  .max(50)
  .describe("Tags to assign to the directory.");

const tagKeys = z.array(str(128)).max(50).describe("Tag keys to remove from the directory.");

const dnsIpAddrs = z.array(str(45)).max(6).describe("IP addresses of DNS servers.");

const vpcSettings = z
  .object({ VpcId: str(64), SubnetIds: z.array(str(64)).min(2).max(12) })
  .strict()
  .describe("VPC settings of a directory.");

const radiusSettings = z
  .object({
    RadiusServers: z.array(str(256)).max(6).optional(),
    RadiusPort: z.number().finite().int().min(1025).max(65535).optional(),
    RadiusTimeout: z.number().finite().int().min(1).max(20).optional(),
    RadiusRetries: z.number().finite().int().min(0).max(10).optional(),
    SharedSecret: z.string().min(8).max(512).optional(),
    AuthenticationProtocol: z.enum(["PAP", "CHAP", "MS-CHAPv1", "MS-CHAPv2"]).optional(),
    DisplayLabel: str(64).optional(),
    UseSameUsername: z.boolean().optional(),
  })
  .strict()
  .describe("RADIUS server configuration.");

const settings = z
  .array(z.object({ Name: str(256), Value: str(1024) }).strict())
  .max(20)
  .describe("Directory settings to update.");

const clientAuthType = z.enum(["SmartCard", "SmartCardOrPassword"]);
const trustId = z.string().max(64).describe("Identifier of the trust relationship.");
const emptyInput = z.object({}).describe("This operation takes no input parameters.");

const paging = (page = false): Record<string, z.ZodTypeAny> => ({
  NextToken: nextToken.optional(),
  Limit: (page ? pageLimit : limit).optional(),
});

const withDirectory = (extra: Record<string, z.ZodTypeAny> = {}): z.ZodTypeAny =>
  z.object({ DirectoryId: directoryId, ...extra });

/** Strict input schema of every operation, keyed by operation identifier. */
const INPUTS: Record<string, z.ZodTypeAny> = {
  AcceptSharedDirectory: z.object({ SharedDirectoryId: directoryId }),
  AddIpRoutes: withDirectory({
    IpRoutes: z
      .array(z.object({ CidrIp: str(64).optional(), Description: str(256).optional() }).strict())
      .max(50),
    UpdateSecurityGroupForDirectoryControllers: z.boolean().optional(),
  }),
  AddRegion: withDirectory({ RegionName: regionName, VPCSettings: vpcSettings }),
  AddTagsToResource: z.object({ ResourceId: resourceId, Tags: tags }),
  CancelSchemaExtension: withDirectory({ SchemaExtensionId: str(256) }),
  ConnectDirectory: z.object({
    Name: str(1024),
    ShortName: str(64).optional(),
    Password: req(128),
    Description: str(128).optional(),
    Size: z.enum(["Small", "Large"]),
    ConnectSettings: z
      .object({
        VpcId: str(64),
        SubnetIds: z.array(str(64)).min(2).max(12),
        CustomerDnsIps: dnsIpAddrs,
        CustomerUserName: str(64),
      })
      .strict(),
    Tags: tags.optional(),
  }),
  CreateAlias: withDirectory({ Alias: req(62) }),
  CreateComputer: withDirectory({
    ComputerName: req(15),
    Password: req(64),
    OrganizationalUnitDistinguishedName: str(2000).optional(),
    ComputerAttributes: z
      .array(z.object({ Name: str(256), Value: str(1024) }).strict())
      .max(50)
      .optional(),
  }),
  CreateConditionalForwarder: withDirectory({
    RemoteDomainName: str(1024),
    DnsIpAddrs: dnsIpAddrs,
  }),
  CreateDirectory: z.object({
    Name: str(1024),
    ShortName: str(64).optional(),
    Password: req(64),
    Description: str(128).optional(),
    Size: z.enum(["Small", "Large"]),
    VpcSettings: vpcSettings.optional(),
    Tags: tags.optional(),
  }),
  CreateLogSubscription: withDirectory({ LogGroupName: req(512) }),
  CreateMicrosoftAD: z.object({
    Name: str(1024),
    ShortName: str(64).optional(),
    Password: req(64),
    Description: str(128).optional(),
    VpcSettings: vpcSettings,
    Edition: z.enum(["Enterprise", "Standard"]).optional(),
    Tags: tags.optional(),
  }),
  CreateSnapshot: withDirectory({ Name: str(128).optional() }),
  CreateTrust: withDirectory({
    RemoteDomainName: str(1024),
    TrustPassword: req(128),
    TrustDirection: z.enum(["One-Way: Outgoing", "One-Way: Incoming", "Two-Way"]),
    TrustType: z.enum(["Forest", "External"]).optional(),
    ConditionalForwarderIpAddrs: dnsIpAddrs.optional(),
    SelectiveAuth: z.enum(["Enabled", "Disabled"]).optional(),
  }),
  DeleteConditionalForwarder: withDirectory({ RemoteDomainName: str(1024) }),
  DeleteDirectory: withDirectory(),
  DeleteLogSubscription: withDirectory(),
  DeleteSnapshot: z.object({ SnapshotId: str(64) }),
  DeleteTrust: z.object({
    TrustId: trustId,
    DeleteAssociatedConditionalForwarder: z.boolean().optional(),
  }),
  DeregisterCertificate: withDirectory({ CertificateId: str(64) }),
  DeregisterEventTopic: withDirectory({ TopicName: req(256) }),
  DescribeCertificate: withDirectory({ CertificateId: str(64) }),
  DescribeClientAuthenticationSettings: withDirectory({
    Type: clientAuthType.optional(),
    ...paging(true),
  }),
  DescribeConditionalForwarders: withDirectory({
    RemoteDomainNames: z.array(str(1024)).max(5).optional(),
  }),
  DescribeDirectories: z.object({
    DirectoryIds: z.array(directoryId).max(100).optional(),
    ...paging(),
  }),
  DescribeDomainControllers: withDirectory({
    DomainControllerIds: z.array(str(64)).max(100).optional(),
    ...paging(),
  }),
  DescribeEventTopics: z.object({
    DirectoryId: directoryId.optional(),
    TopicNames: z.array(str(256)).max(5).optional(),
  }),
  DescribeLDAPSSettings: withDirectory({ Type: z.enum(["Client"]).optional(), ...paging(true) }),
  DescribeRegions: withDirectory({
    RegionName: regionName.optional(),
    NextToken: nextToken.optional(),
  }),
  DescribeSettings: withDirectory({
    Status: z.enum(["Requested", "Updating", "Updated", "Failed", "Default"]).optional(),
    NextToken: nextToken.optional(),
  }),
  DescribeSharedDirectories: z.object({
    OwnerDirectoryId: directoryId,
    SharedDirectoryIds: z.array(directoryId).max(100).optional(),
    ...paging(),
  }),
  DescribeSnapshots: z.object({
    DirectoryId: directoryId.optional(),
    SnapshotIds: z.array(str(64)).max(100).optional(),
    ...paging(),
  }),
  DescribeTrusts: z.object({
    DirectoryId: directoryId.optional(),
    TrustIds: z.array(str(64)).max(100).optional(),
    ...paging(),
  }),
  DescribeUpdateDirectory: withDirectory({
    UpdateType: z.enum(["OS"]),
    RegionName: regionName.optional(),
    NextToken: nextToken.optional(),
  }),
  DisableClientAuthentication: withDirectory({ Type: clientAuthType }),
  DisableLDAPS: withDirectory({ Type: z.enum(["Client"]) }),
  DisableRadius: withDirectory(),
  DisableSso: withDirectory({ UserName: str(64).optional(), Password: req(128).optional() }),
  EnableClientAuthentication: withDirectory({ Type: clientAuthType }),
  EnableLDAPS: withDirectory({ Type: z.enum(["Client"]) }),
  EnableRadius: withDirectory({ RadiusSettings: radiusSettings }),
  EnableSso: withDirectory({ UserName: str(64).optional(), Password: req(128).optional() }),
  GetDirectoryLimits: emptyInput,
  GetSnapshotLimits: withDirectory(),
  ListCertificates: withDirectory(paging(true)),
  ListIpRoutes: withDirectory(paging()),
  ListLogSubscriptions: z.object({ DirectoryId: directoryId.optional(), ...paging() }),
  ListSchemaExtensions: withDirectory(paging()),
  ListTagsForResource: z.object({ ResourceId: resourceId, ...paging() }),
  RegisterCertificate: withDirectory({
    CertificateData: req(8192),
    Type: z.enum(["ClientCertAuth", "ClientLDAPS"]).optional(),
    ClientCertAuthSettings: z.object({ OCSPUrl: req(1024).optional() }).strict().optional(),
  }),
  RegisterEventTopic: withDirectory({ TopicName: req(256) }),
  RejectSharedDirectory: z.object({ SharedDirectoryId: directoryId }),
  RemoveIpRoutes: withDirectory({ CidrIps: z.array(str(64)).max(50) }),
  RemoveRegion: withDirectory(),
  RemoveTagsFromResource: z.object({ ResourceId: resourceId, TagKeys: tagKeys }),
  ResetUserPassword: withDirectory({ UserName: req(64), NewPassword: req(127) }),
  RestoreFromSnapshot: z.object({ SnapshotId: str(64) }),
  ShareDirectory: withDirectory({
    ShareNotes: str(1024).optional(),
    ShareTarget: z.object({ Id: str(12), Type: z.enum(["ACCOUNT"]) }).strict(),
    ShareMethod: z.enum(["ORGANIZATIONS", "HANDSHAKE"]),
  }),
  StartSchemaExtension: withDirectory({
    CreateSnapshotBeforeSchemaExtension: z.boolean(),
    LdifContent: req(500000),
    Description: str(128),
  }),
  UnshareDirectory: withDirectory({
    UnshareTarget: z.object({ Id: str(12), Type: z.enum(["ACCOUNT"]) }).strict(),
  }),
  UpdateConditionalForwarder: withDirectory({
    RemoteDomainName: str(1024),
    DnsIpAddrs: dnsIpAddrs,
  }),
  UpdateDirectorySetup: withDirectory({
    UpdateType: z.enum(["OS"]),
    OSUpdateSettings: z
      .object({ OSVersion: z.enum(["SERVER_2012", "SERVER_2019"]).optional() })
      .strict()
      .optional(),
    CreateSnapshotBeforeUpdate: z.boolean().optional(),
  }),
  UpdateNumberOfDomainControllers: withDirectory({
    DesiredNumber: z.number().finite().int().min(2),
  }),
  UpdateRadius: withDirectory({ RadiusSettings: radiusSettings }),
  UpdateSettings: withDirectory({ Settings: settings }),
  UpdateTrust: z.object({
    TrustId: trustId,
    SelectiveAuth: z.enum(["Enabled", "Disabled"]).optional(),
  }),
  VerifyTrust: z.object({ TrustId: trustId }),
};

/** One-line description of every operation, keyed by operation identifier. */
const DESCRIPTIONS: Record<string, string> = {
  AcceptSharedDirectory: "Accepts a directory sharing request sent from the directory owner account.",
  AddIpRoutes: "Adds CIDR address blocks to the routing table of a directory.",
  AddRegion: "Adds two domain controllers in the specified Region for a directory.",
  AddTagsToResource: "Adds or overwrites one or more tags for the specified directory.",
  CancelSchemaExtension: "Cancels an in-progress schema extension to a Microsoft AD directory.",
  ConnectDirectory: "Creates an AD Connector to connect to a self-managed directory.",
  CreateAlias: "Creates an alias for a directory and assigns the alias to the directory.",
  CreateComputer: "Creates an Active Directory computer object in the specified directory.",
  CreateConditionalForwarder: "Creates a conditional forwarder associated with your directory.",
  CreateDirectory: "Creates a Simple AD directory.",
  CreateLogSubscription: "Subscribes a directory to a CloudWatch log group for real-time logs.",
  CreateMicrosoftAD: "Creates a Managed Microsoft AD directory in the AWS Cloud.",
  CreateSnapshot: "Creates a snapshot of a Simple AD or Microsoft AD directory.",
  CreateTrust: "Initiates the creation of a trust relationship with an external domain.",
  DeleteConditionalForwarder: "Deletes a conditional forwarder set up for your directory.",
  DeleteDirectory: "Deletes a Directory Service directory.",
  DeleteLogSubscription: "Deletes the specified log subscription.",
  DeleteSnapshot: "Deletes a directory snapshot.",
  DeleteTrust: "Deletes an existing trust relationship between your directory and a domain.",
  DeregisterCertificate: "Deletes a registered certificate from the system.",
  DeregisterEventTopic: "Removes the specified directory as a publisher to an Amazon SNS topic.",
  DescribeCertificate: "Displays information about a registered certificate.",
  DescribeClientAuthenticationSettings: "Retrieves the client authentication types of a directory.",
  DescribeConditionalForwarders: "Obtains information about the conditional forwarders for this account.",
  DescribeDirectories: "Obtains information about the directories that belong to this account.",
  DescribeDomainControllers: "Provides information about any domain controllers in your directory.",
  DescribeEventTopics: "Obtains information about which Amazon SNS topics receive status messages.",
  DescribeLDAPSSettings: "Describes the status of LDAP security for the specified directory.",
  DescribeRegions: "Provides information about the Regions configured for multi-Region replication.",
  DescribeSettings: "Retrieves information about the configurable settings for a directory.",
  DescribeSharedDirectories: "Returns the shared directories in your account.",
  DescribeSnapshots: "Obtains information about the directory snapshots that belong to this account.",
  DescribeTrusts: "Obtains information about the trust relationships for this account.",
  DescribeUpdateDirectory: "Describes the updates of a directory for a particular update type.",
  DisableClientAuthentication: "Disables alternative client authentication methods for a directory.",
  DisableLDAPS: "Deactivates LDAP secure calls for the specified directory.",
  DisableRadius: "Disables multi-factor authentication with a RADIUS server for a directory.",
  DisableSso: "Disables single sign-on for a directory.",
  EnableClientAuthentication: "Enables alternative client authentication methods for a directory.",
  EnableLDAPS: "Activates LDAP secure calls for the specified directory.",
  EnableRadius: "Enables multi-factor authentication with a RADIUS server for a directory.",
  EnableSso: "Enables single sign-on for a directory.",
  GetDirectoryLimits: "Obtains directory limit information for the current Region.",
  GetSnapshotLimits: "Obtains the manual snapshot limits for a directory.",
  ListCertificates: "Lists the certificates registered for secure LDAP or client certificate authentication.",
  ListIpRoutes: "Lists the address blocks that you have added to a directory.",
  ListLogSubscriptions: "Lists the active log subscriptions for the AWS account.",
  ListSchemaExtensions: "Lists all schema extensions applied to a Microsoft AD directory.",
  ListTagsForResource: "Lists all tags on a directory.",
  RegisterCertificate: "Registers a certificate for secure LDAP or client certificate authentication.",
  RegisterEventTopic: "Associates a directory with an Amazon SNS topic.",
  RejectSharedDirectory: "Rejects a directory sharing request sent from the directory owner account.",
  RemoveIpRoutes: "Removes IP address blocks from a directory.",
  RemoveRegion: "Stops replication and removes the domain controllers from a Region.",
  RemoveTagsFromResource: "Removes tags from a directory.",
  ResetUserPassword: "Resets the password for any user in your directory.",
  RestoreFromSnapshot: "Restores a directory using an existing directory snapshot.",
  ShareDirectory: "Shares a specified directory with another AWS account.",
  StartSchemaExtension: "Applies a schema extension to a Microsoft AD directory.",
  UnshareDirectory: "Stops the directory sharing between the directory owner and consumer accounts.",
  UpdateConditionalForwarder: "Updates a conditional forwarder set up for your directory.",
  UpdateDirectorySetup: "Updates the directory for a particular update type.",
  UpdateNumberOfDomainControllers: "Adds or removes domain controllers to or from the directory.",
  UpdateRadius: "Updates the RADIUS server information for a directory.",
  UpdateSettings: "Updates the configurable settings for the specified directory.",
  UpdateTrust: "Updates the trust between your directory and a self-managed Active Directory.",
  VerifyTrust: "Verifies a trust relationship between your directory and an external domain.",
};

let sharedClient: DsClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): DsClient {
  if (sharedClient === null) {
    sharedClient = new DsClient();
  }
  return sharedClient;
}

function schemaFor(operationId: OperationId): z.ZodTypeAny {
  return INPUTS[operationId] ?? emptyInput;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = ROUTES.map(([method, path, operationId]) => ({
  name: operationId,
  description: DESCRIPTIONS[operationId] ?? `${operationId} operation of AWS Directory Service.`,
  method,
  path,
  inputSchema: schemaFor(operationId),
  handler: (input: unknown, client?: DsClient): Promise<unknown> => {
    const hardened = hardenPayload(input, MCP_INPUT_LIMITS);
    const parsed = schemaFor(operationId).parse(hardened) as JsonObject;
    const body = Object.keys(parsed).length === 0 ? undefined : parsed;
    return (client ?? getSharedClient()).call(operationId, body);
  },
}));

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  if (!TOOL_NAME.test(name)) {
    return undefined;
  }
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(name: string, input: JsonObject, client?: DsClient): Promise<unknown> {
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
