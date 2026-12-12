/**
 * Strict Zod input schema of every AWS Directory Service operation.
 *
 * Field builders are shared through `@factory/core`, so each operation is one
 * compact declaration instead of a hand-written schema tree.
 */
import { z } from "zod";
import {
  MAX_ARRAY_ITEMS,
  emptyInput,
  limitField,
  nextTokenField,
  pageLimitField,
  pagingFields,
  req,
  str,
  withDirectory,
} from "@factory/core/kits/apisguru-apis-amazonaws.com-ds-2015-04-16-openapi/schemas";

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

const directory = (extra: Record<string, z.ZodTypeAny> = {}): z.ZodTypeAny =>
  withDirectory(directoryId, extra);

const shareTarget = z.object({ Id: str(12), Type: z.enum(["ACCOUNT"]) }).strict();

const osUpdate = z.object({ OSVersion: z.enum(["SERVER_2012", "SERVER_2019"]).optional() }).strict();

const credentials = { UserName: str(64).optional(), Password: req(128).optional() };

/** Strict input schema of every operation, keyed by operation identifier. */
export const INPUTS: Record<string, z.ZodTypeAny> = {
  AcceptSharedDirectory: z.object({ SharedDirectoryId: directoryId }),
  AddIpRoutes: directory({
    IpRoutes: z
      .array(z.object({ CidrIp: str(64).optional(), Description: str(256).optional() }).strict())
      .max(50),
    UpdateSecurityGroupForDirectoryControllers: z.boolean().optional(),
  }),
  AddRegion: directory({ RegionName: regionName, VPCSettings: vpcSettings }),
  AddTagsToResource: z.object({ ResourceId: resourceId, Tags: tags }),
  CancelSchemaExtension: directory({ SchemaExtensionId: str(256) }),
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
  CreateAlias: directory({ Alias: req(62) }),
  CreateComputer: directory({
    ComputerName: req(15),
    Password: req(64),
    OrganizationalUnitDistinguishedName: str(2000).optional(),
    ComputerAttributes: z
      .array(z.object({ Name: str(256), Value: str(1024) }).strict())
      .max(50)
      .optional(),
  }),
  CreateConditionalForwarder: directory({ RemoteDomainName: str(1024), DnsIpAddrs: dnsIpAddrs }),
  CreateDirectory: z.object({
    Name: str(1024),
    ShortName: str(64).optional(),
    Password: req(64),
    Description: str(128).optional(),
    Size: z.enum(["Small", "Large"]),
    VpcSettings: vpcSettings.optional(),
    Tags: tags.optional(),
  }),
  CreateLogSubscription: directory({ LogGroupName: req(512) }),
  CreateMicrosoftAD: z.object({
    Name: str(1024),
    ShortName: str(64).optional(),
    Password: req(64),
    Description: str(128).optional(),
    VpcSettings: vpcSettings,
    Edition: z.enum(["Enterprise", "Standard"]).optional(),
    Tags: tags.optional(),
  }),
  CreateSnapshot: directory({ Name: str(128).optional() }),
  CreateTrust: directory({
    RemoteDomainName: str(1024),
    TrustPassword: req(128),
    TrustDirection: z.enum(["One-Way: Outgoing", "One-Way: Incoming", "Two-Way"]),
    TrustType: z.enum(["Forest", "External"]).optional(),
    ConditionalForwarderIpAddrs: dnsIpAddrs.optional(),
    SelectiveAuth: z.enum(["Enabled", "Disabled"]).optional(),
  }),
  DeleteConditionalForwarder: directory({ RemoteDomainName: str(1024) }),
  DeleteDirectory: directory(),
  DeleteLogSubscription: directory(),
  DeleteSnapshot: z.object({ SnapshotId: str(64) }),
  DeleteTrust: z.object({
    TrustId: trustId,
    DeleteAssociatedConditionalForwarder: z.boolean().optional(),
  }),
  DeregisterCertificate: directory({ CertificateId: str(64) }),
  DeregisterEventTopic: directory({ TopicName: req(256) }),
  DescribeCertificate: directory({ CertificateId: str(64) }),
  DescribeClientAuthenticationSettings: directory({ Type: clientAuthType.optional(), ...pagingFields(true) }),
  DescribeConditionalForwarders: directory({ RemoteDomainNames: z.array(str(1024)).max(5).optional() }),
  DescribeDirectories: z.object({
    DirectoryIds: z.array(directoryId).max(MAX_ARRAY_ITEMS).optional(),
    ...pagingFields(),
  }),
  DescribeDomainControllers: directory({
    DomainControllerIds: z.array(str(64)).max(MAX_ARRAY_ITEMS).optional(),
    ...pagingFields(),
  }),
  DescribeEventTopics: z.object({
    DirectoryId: directoryId.optional(),
    TopicNames: z.array(str(256)).max(5).optional(),
  }),
  DescribeLDAPSSettings: directory({ Type: z.enum(["Client"]).optional(), ...pagingFields(true) }),
  DescribeRegions: directory({ RegionName: regionName.optional(), NextToken: nextTokenField().optional() }),
  DescribeSettings: directory({
    Status: z.enum(["Requested", "Updating", "Updated", "Failed", "Default"]).optional(),
    NextToken: nextTokenField().optional(),
  }),
  DescribeSharedDirectories: z.object({
    OwnerDirectoryId: directoryId,
    SharedDirectoryIds: z.array(directoryId).max(MAX_ARRAY_ITEMS).optional(),
    ...pagingFields(),
  }),
  DescribeSnapshots: z.object({
    DirectoryId: directoryId.optional(),
    SnapshotIds: z.array(str(64)).max(MAX_ARRAY_ITEMS).optional(),
    ...pagingFields(),
  }),
  DescribeTrusts: z.object({
    DirectoryId: directoryId.optional(),
    TrustIds: z.array(str(64)).max(MAX_ARRAY_ITEMS).optional(),
    ...pagingFields(),
  }),
  DescribeUpdateDirectory: directory({
    UpdateType: z.enum(["OS"]),
    RegionName: regionName.optional(),
    NextToken: nextTokenField().optional(),
  }),
  DisableClientAuthentication: directory({ Type: clientAuthType }),
  DisableLDAPS: directory({ Type: z.enum(["Client"]) }),
  DisableRadius: directory(),
  DisableSso: directory(credentials),
  EnableClientAuthentication: directory({ Type: clientAuthType }),
  EnableLDAPS: directory({ Type: z.enum(["Client"]) }),
  EnableRadius: directory({ RadiusSettings: radiusSettings }),
  EnableSso: directory(credentials),
  GetDirectoryLimits: emptyInput(),
  GetSnapshotLimits: directory(),
  ListCertificates: directory(pagingFields(true)),
  ListIpRoutes: directory(pagingFields()),
  ListLogSubscriptions: z.object({ DirectoryId: directoryId.optional(), ...pagingFields() }),
  ListSchemaExtensions: directory(pagingFields()),
  ListTagsForResource: z.object({ ResourceId: resourceId, ...pagingFields() }),
  RegisterCertificate: directory({
    CertificateData: req(8192),
    Type: z.enum(["ClientCertAuth", "ClientLDAPS"]).optional(),
    ClientCertAuthSettings: z.object({ OCSPUrl: req(1024).optional() }).strict().optional(),
  }),
  RegisterEventTopic: directory({ TopicName: req(256) }),
  RejectSharedDirectory: z.object({ SharedDirectoryId: directoryId }),
  RemoveIpRoutes: directory({ CidrIps: z.array(str(64)).max(50) }),
  RemoveRegion: directory(),
  RemoveTagsFromResource: z.object({ ResourceId: resourceId, TagKeys: tagKeys }),
  ResetUserPassword: directory({ UserName: req(64), NewPassword: req(127) }),
  RestoreFromSnapshot: z.object({ SnapshotId: str(64) }),
  ShareDirectory: directory({
    ShareNotes: str(1024).optional(),
    ShareTarget: shareTarget,
    ShareMethod: z.enum(["ORGANIZATIONS", "HANDSHAKE"]),
  }),
  StartSchemaExtension: directory({
    CreateSnapshotBeforeSchemaExtension: z.boolean(),
    LdifContent: req(500000),
    Description: str(128),
  }),
  UnshareDirectory: directory({ UnshareTarget: shareTarget }),
  UpdateConditionalForwarder: directory({ RemoteDomainName: str(1024), DnsIpAddrs: dnsIpAddrs }),
  UpdateDirectorySetup: directory({
    UpdateType: z.enum(["OS"]),
    OSUpdateSettings: osUpdate.optional(),
    CreateSnapshotBeforeUpdate: z.boolean().optional(),
  }),
  UpdateNumberOfDomainControllers: directory({ DesiredNumber: z.number().finite().int().min(2) }),
  UpdateRadius: directory({ RadiusSettings: radiusSettings }),
  UpdateSettings: directory({ Settings: settings }),
  UpdateTrust: z.object({ TrustId: trustId, SelectiveAuth: z.enum(["Enabled", "Disabled"]).optional() }),
  VerifyTrust: z.object({ TrustId: trustId }),
};

/** Re-exported field helpers used by the operation schemas above. */
export { limitField, pageLimitField };
