/**
 * Semantic MCP server for Amazon WorkLink (2018-09-25).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Untrusted tool input is bounded (depth, key count, string length) and every
 * schema is written to reject hostile payloads in linear time.
 */
import { z } from "zod";
import {
  WorklinkClient,
  type AssociateDomainRequest,
  type AssociateWebsiteAuthorizationProviderRequest,
  type AssociateWebsiteCertificateAuthorityRequest,
  type CreateFleetRequest,
  type DeleteFleetRequest,
  type DescribeAuditStreamConfigurationRequest,
  type DescribeCompanyNetworkConfigurationRequest,
  type DescribeDevicePolicyConfigurationRequest,
  type DescribeDeviceRequest,
  type DescribeDomainRequest,
  type DescribeFleetMetadataRequest,
  type DescribeIdentityProviderConfigurationRequest,
  type DescribeWebsiteCertificateAuthorityRequest,
  type DisassociateDomainRequest,
  type DisassociateWebsiteAuthorizationProviderRequest,
  type DisassociateWebsiteCertificateAuthorityRequest,
  type JsonObject,
  type ListDevicesRequest,
  type ListDomainsRequest,
  type ListFleetsRequest,
  type ListWebsiteAuthorizationProvidersRequest,
  type ListWebsiteCertificateAuthoritiesRequest,
  type RestoreDomainAccessRequest,
  type RevokeDomainAccessRequest,
  type SignOutUserRequest,
  type TagResourceRequest,
  type UpdateAuditStreamConfigurationRequest,
  type UpdateCompanyNetworkConfigurationRequest,
  type UpdateDevicePolicyConfigurationRequest,
  type UpdateDomainMetadataRequest,
  type UpdateFleetMetadataRequest,
  type UpdateIdentityProviderConfigurationRequest,
} from "./client";
import { assertBounded, isSafeKey, redactMessage } from "./security";

/** Maximum number of labels accepted in a fully qualified domain name. */
const MAX_DOMAIN_LABELS = 10;
/** Maximum length of one DNS label. */
const MAX_LABEL_LENGTH = 63;

/**
 * Validates a fully qualified domain name in linear time.
 *
 * A single-label regex with nested quantifiers backtracks exponentially on
 * hostile input, so each label is checked independently instead.
 */
export function isValidDomainName(value: string): boolean {
  if (value.length === 0 || value.length > 253) {
    return false;
  }
  const labels = value.split(".");
  if (labels.length < 2 || labels.length > MAX_DOMAIN_LABELS) {
    return false;
  }
  for (const label of labels) {
    if (label.length === 0 || label.length > MAX_LABEL_LENGTH) {
      return false;
    }
    const first = label[0];
    const last = label[label.length - 1];
    if (first === undefined || last === undefined) {
      return false;
    }
    if (!/^[A-Za-z0-9]$/.test(first) || !/^[A-Za-z0-9]$/.test(last)) {
      return false;
    }
    for (const char of label) {
      if (!/^[A-Za-z0-9-]$/.test(char)) {
        return false;
      }
    }
  }
  const tld = labels[labels.length - 1] ?? "";
  return /^[A-Za-z0-9]+$/.test(tld);
}

const fleetArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of the fleet.");

const domainNameSchema = z
  .string()
  .min(1)
  .max(253)
  .refine(isValidDomainName, { message: "Must be a fully qualified domain name." })
  .describe("A fully qualified domain name (FQDN), e.g. www.example.com.");

const acmCertificateArnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ARN of an issued ACM certificate that is valid for the domain.");

const displayNameSchema = z.string().max(100).describe("The name to display.");

const idSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("A unique identifier for a WorkLink resource.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .describe("The pagination token used to retrieve the next page of results.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("The maximum number of results to be included in the next page.");

const authorizationProviderTypeSchema = z
  .enum(["SAML"])
  .describe("The authorization provider type.");

const identityProviderTypeSchema = z.enum(["SAML"]).describe("The type of identity provider.");

const fleetNameSchema = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/)
  .describe("A unique name for the fleet.");

const tagKeySchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^(?!aws:)[a-zA-Z+\-=._:/]+$/)
  .describe("A tag key that does not start with the reserved aws: prefix.");

const tagValueSchema = z.string().max(256).describe("A tag value.");

/** Tag map that refuses prototype-pollution gadget keys. */
const tagMapSchema = z
  .record(tagKeySchema, tagValueSchema)
  .refine((tags) => Object.keys(tags).every(isSafeKey), {
    message: "Tag keys must not use prototype-pollution gadget names.",
  })
  .describe("The tags attached to a resource as a key-value map.");

const certificateSchema = z
  .string()
  .min(1)
  .max(8192)
  .describe("The PEM-encoded root certificate of the certificate authority.");

const certificateChainSchema = z
  .string()
  .min(1)
  .max(32768)
  .describe(
    "The certificate chain, including intermediate and root certificate authority certificates."
  );

const vpcIdSchema = z
  .string()
  .regex(/^vpc-([0-9a-f]{8}|[0-9a-f]{17})$/)
  .describe("The VPC with connectivity to associated websites.");

const subnetIdSchema = z
  .string()
  .regex(/^subnet-([0-9a-f]{8}|[0-9a-f]{17})$/)
  .describe("A subnet used for X-ENI connections from WorkLink rendering containers.");

const securityGroupIdSchema = z
  .string()
  .regex(/^sg-([0-9a-f]{8}|[0-9a-f]{17})$/)
  .describe("A security group associated with access to the provided subnets.");

const auditStreamArnSchema = z
  .string()
  .max(2048)
  .regex(/^arn:aws:kinesis:[a-z0-9-]+:[0-9]{12}:stream\/AmazonWorkLink-[A-Za-z0-9_-]*$/)
  .describe("The ARN of the Amazon Kinesis data stream that receives the audit events.");

const samlMetadataSchema = z
  .string()
  .min(1)
  .max(204800)
  .describe("The SAML metadata document.");

const usernameSchema = z.string().min(1).max(256).describe("The name of the user.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: WorklinkClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: WorklinkClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: WorklinkClient) => Promise<unknown>;
}

let sharedClient: WorklinkClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): WorklinkClient {
  if (sharedClient === null) {
    sharedClient = new WorklinkClient();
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
    handler: (input: unknown, client?: WorklinkClient): Promise<unknown> => {
      assertBounded(input);
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const resourceArnSchema = fleetArnSchema.describe(
  "The Amazon Resource Name (ARN) of the fleet whose tags are managed."
);

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "AssociateDomain",
    description: "Specifies a domain to be associated to Amazon WorkLink.",
    method: "POST",
    path: "/associateDomain",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      DomainName: domainNameSchema,
      DisplayName: displayNameSchema.optional(),
      AcmCertificateArn: acmCertificateArnSchema,
    }),
    handler: (input, client) => client.associateDomain(input as AssociateDomainRequest),
  }),
  defineTool({
    name: "AssociateWebsiteAuthorizationProvider",
    description: "Associates a website authorization provider with a specified fleet.",
    method: "POST",
    path: "/associateWebsiteAuthorizationProvider",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      AuthorizationProviderType: authorizationProviderTypeSchema,
      DomainName: domainNameSchema
        .optional()
        .describe("The domain name of the authorization provider; SAML providers only."),
    }),
    handler: (input, client) =>
      client.associateWebsiteAuthorizationProvider(
        input as AssociateWebsiteAuthorizationProviderRequest
      ),
  }),
  defineTool({
    name: "AssociateWebsiteCertificateAuthority",
    description:
      "Imports the root certificate of a certificate authority used by associated websites.",
    method: "POST",
    path: "/associateWebsiteCertificateAuthority",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      Certificate: certificateSchema,
      DisplayName: displayNameSchema.optional(),
    }),
    handler: (input, client) =>
      client.associateWebsiteCertificateAuthority(
        input as AssociateWebsiteCertificateAuthorityRequest
      ),
  }),
  defineTool({
    name: "CreateFleet",
    description: "Creates a fleet of resources that delivers associated websites to users.",
    method: "POST",
    path: "/createFleet",
    inputSchema: z.object({
      FleetName: fleetNameSchema,
      DisplayName: displayNameSchema.optional(),
      OptimizeForEndUserLocation: z
        .boolean()
        .optional()
        .describe("Route traffic through the AWS Region closest to users."),
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createFleet(input as CreateFleetRequest),
  }),
  defineTool({
    name: "DeleteFleet",
    description: "Deletes a fleet, preventing users from accessing associated websites.",
    method: "POST",
    path: "/deleteFleet",
    inputSchema: z.object({ FleetArn: fleetArnSchema }),
    handler: (input, client) => client.deleteFleet(input as DeleteFleetRequest),
  }),
  defineTool({
    name: "DescribeAuditStreamConfiguration",
    description: "Describes the configuration for delivering audit streams to the customer account.",
    method: "POST",
    path: "/describeAuditStreamConfiguration",
    inputSchema: z.object({ FleetArn: fleetArnSchema }),
    handler: (input, client) =>
      client.describeAuditStreamConfiguration(input as DescribeAuditStreamConfigurationRequest),
  }),
  defineTool({
    name: "DescribeCompanyNetworkConfiguration",
    description: "Describes the networking configuration used to access internal websites.",
    method: "POST",
    path: "/describeCompanyNetworkConfiguration",
    inputSchema: z.object({ FleetArn: fleetArnSchema }),
    handler: (input, client) =>
      client.describeCompanyNetworkConfiguration(
        input as DescribeCompanyNetworkConfigurationRequest
      ),
  }),
  defineTool({
    name: "DescribeDevice",
    description: "Provides information about a user's device.",
    method: "POST",
    path: "/describeDevice",
    inputSchema: z.object({ FleetArn: fleetArnSchema, DeviceId: idSchema }),
    handler: (input, client) => client.describeDevice(input as DescribeDeviceRequest),
  }),
  defineTool({
    name: "DescribeDevicePolicyConfiguration",
    description: "Describes the device policy configuration for the specified fleet.",
    method: "POST",
    path: "/describeDevicePolicyConfiguration",
    inputSchema: z.object({ FleetArn: fleetArnSchema }),
    handler: (input, client) =>
      client.describeDevicePolicyConfiguration(input as DescribeDevicePolicyConfigurationRequest),
  }),
  defineTool({
    name: "DescribeDomain",
    description: "Provides information about the domain.",
    method: "POST",
    path: "/describeDomain",
    inputSchema: z.object({ FleetArn: fleetArnSchema, DomainName: domainNameSchema }),
    handler: (input, client) => client.describeDomain(input as DescribeDomainRequest),
  }),
  defineTool({
    name: "DescribeFleetMetadata",
    description: "Provides basic information for the specified fleet.",
    method: "POST",
    path: "/describeFleetMetadata",
    inputSchema: z.object({ FleetArn: fleetArnSchema }),
    handler: (input, client) =>
      client.describeFleetMetadata(input as DescribeFleetMetadataRequest),
  }),
  defineTool({
    name: "DescribeIdentityProviderConfiguration",
    description: "Describes the identity provider configuration of the specified fleet.",
    method: "POST",
    path: "/describeIdentityProviderConfiguration",
    inputSchema: z.object({ FleetArn: fleetArnSchema }),
    handler: (input, client) =>
      client.describeIdentityProviderConfiguration(
        input as DescribeIdentityProviderConfigurationRequest
      ),
  }),
  defineTool({
    name: "DescribeWebsiteCertificateAuthority",
    description: "Provides information about the certificate authority.",
    method: "POST",
    path: "/describeWebsiteCertificateAuthority",
    inputSchema: z.object({ FleetArn: fleetArnSchema, WebsiteCaId: idSchema }),
    handler: (input, client) =>
      client.describeWebsiteCertificateAuthority(input as DescribeWebsiteCertificateAuthorityRequest),
  }),
  defineTool({
    name: "DisassociateDomain",
    description: "Disassociates a domain from Amazon WorkLink.",
    method: "POST",
    path: "/disassociateDomain",
    inputSchema: z.object({ FleetArn: fleetArnSchema, DomainName: domainNameSchema }),
    handler: (input, client) => client.disassociateDomain(input as DisassociateDomainRequest),
  }),
  defineTool({
    name: "DisassociateWebsiteAuthorizationProvider",
    description: "Disassociates a website authorization provider from a specified fleet.",
    method: "POST",
    path: "/disassociateWebsiteAuthorizationProvider",
    inputSchema: z.object({ FleetArn: fleetArnSchema, AuthorizationProviderId: idSchema }),
    handler: (input, client) =>
      client.disassociateWebsiteAuthorizationProvider(
        input as DisassociateWebsiteAuthorizationProviderRequest
      ),
  }),
  defineTool({
    name: "DisassociateWebsiteCertificateAuthority",
    description: "Removes a certificate authority.",
    method: "POST",
    path: "/disassociateWebsiteCertificateAuthority",
    inputSchema: z.object({ FleetArn: fleetArnSchema, WebsiteCaId: idSchema }),
    handler: (input, client) =>
      client.disassociateWebsiteCertificateAuthority(
        input as DisassociateWebsiteCertificateAuthorityRequest
      ),
  }),
  defineTool({
    name: "ListDevices",
    description: "Retrieves a list of devices registered with the specified fleet.",
    method: "POST",
    path: "/listDevices",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listDevices(input as ListDevicesRequest),
  }),
  defineTool({
    name: "ListDomains",
    description: "Retrieves a list of domains associated to a specified fleet.",
    method: "POST",
    path: "/listDomains",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listDomains(input as ListDomainsRequest),
  }),
  defineTool({
    name: "ListFleets",
    description: "Retrieves a list of fleets for the current account and Region.",
    method: "POST",
    path: "/listFleets",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) => client.listFleets(input as ListFleetsRequest),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Retrieves a list of tags for the specified resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input.ResourceArn),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds or overwrites one or more tags for the specified resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema, Tags: tagMapSchema }),
    handler: (input, client) =>
      client.tagResource(input.ResourceArn, { Tags: input.Tags } as TagResourceRequest),
  }),
  defineTool({
    name: "ListWebsiteAuthorizationProviders",
    description: "Retrieves a list of website authorization providers for a specified fleet.",
    method: "POST",
    path: "/listWebsiteAuthorizationProviders",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
    handler: (input, client) =>
      client.listWebsiteAuthorizationProviders(input as ListWebsiteAuthorizationProvidersRequest),
  }),
  defineTool({
    name: "ListWebsiteCertificateAuthorities",
    description: "Retrieves a list of certificate authorities added for the current account and Region.",
    method: "POST",
    path: "/listWebsiteCertificateAuthorities",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listWebsiteCertificateAuthorities(input as ListWebsiteCertificateAuthoritiesRequest),
  }),
  defineTool({
    name: "RestoreDomainAccess",
    description: "Moves a domain to ACTIVE status if it was in the INACTIVE status.",
    method: "POST",
    path: "/restoreDomainAccess",
    inputSchema: z.object({ FleetArn: fleetArnSchema, DomainName: domainNameSchema }),
    handler: (input, client) => client.restoreDomainAccess(input as RestoreDomainAccessRequest),
  }),
  defineTool({
    name: "RevokeDomainAccess",
    description: "Moves a domain to INACTIVE status if it was in the ACTIVE status.",
    method: "POST",
    path: "/revokeDomainAccess",
    inputSchema: z.object({ FleetArn: fleetArnSchema, DomainName: domainNameSchema }),
    handler: (input, client) => client.revokeDomainAccess(input as RevokeDomainAccessRequest),
  }),
  defineTool({
    name: "SignOutUser",
    description: "Signs the user out from all of their devices.",
    method: "POST",
    path: "/signOutUser",
    inputSchema: z.object({ FleetArn: fleetArnSchema, Username: usernameSchema }),
    handler: (input, client) => client.signOutUser(input as SignOutUserRequest),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes one or more tags from the specified resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: z
        .array(tagKeySchema)
        .min(1)
        .max(50)
        .describe("The list of tag keys to remove from the resource."),
    }),
    handler: (input, client) => client.untagResource(input.ResourceArn, input.tagKeys),
  }),
  defineTool({
    name: "UpdateAuditStreamConfiguration",
    description: "Updates the audit stream configuration for the fleet.",
    method: "POST",
    path: "/updateAuditStreamConfiguration",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      AuditStreamArn: auditStreamArnSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateAuditStreamConfiguration(input as UpdateAuditStreamConfigurationRequest),
  }),
  defineTool({
    name: "UpdateCompanyNetworkConfiguration",
    description: "Updates the company network configuration for the fleet.",
    method: "POST",
    path: "/updateCompanyNetworkConfiguration",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      VpcId: vpcIdSchema,
      SubnetIds: z.array(subnetIdSchema).max(16).describe("The subnets used for X-ENI connections."),
      SecurityGroupIds: z
        .array(securityGroupIdSchema)
        .max(5)
        .describe("The security groups associated with access to the provided subnets."),
    }),
    handler: (input, client) =>
      client.updateCompanyNetworkConfiguration(input as UpdateCompanyNetworkConfigurationRequest),
  }),
  defineTool({
    name: "UpdateDevicePolicyConfiguration",
    description: "Updates the device policy configuration for the fleet.",
    method: "POST",
    path: "/updateDevicePolicyConfiguration",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      DeviceCaCertificate: certificateChainSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateDevicePolicyConfiguration(input as UpdateDevicePolicyConfigurationRequest),
  }),
  defineTool({
    name: "UpdateDomainMetadata",
    description: "Updates domain metadata, such as DisplayName.",
    method: "POST",
    path: "/updateDomainMetadata",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      DomainName: domainNameSchema,
      DisplayName: displayNameSchema.optional(),
    }),
    handler: (input, client) => client.updateDomainMetadata(input as UpdateDomainMetadataRequest),
  }),
  defineTool({
    name: "UpdateFleetMetadata",
    description: "Updates fleet metadata, such as DisplayName.",
    method: "POST",
    path: "/UpdateFleetMetadata",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      DisplayName: displayNameSchema.optional(),
      OptimizeForEndUserLocation: z
        .boolean()
        .optional()
        .describe("Route traffic through the AWS Region closest to users."),
    }),
    handler: (input, client) => client.updateFleetMetadata(input as UpdateFleetMetadataRequest),
  }),
  defineTool({
    name: "UpdateIdentityProviderConfiguration",
    description: "Updates the identity provider configuration for the fleet.",
    method: "POST",
    path: "/updateIdentityProviderConfiguration",
    inputSchema: z.object({
      FleetArn: fleetArnSchema,
      IdentityProviderType: identityProviderTypeSchema,
      IdentityProviderSamlMetadata: samlMetadataSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateIdentityProviderConfiguration(input as UpdateIdentityProviderConfigurationRequest),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/**
 * Invokes a tool by name with raw input.
 *
 * The payload is bounded before schema validation, and validation failures are
 * reported without echoing the offending input, so secrets in a malformed
 * payload never reach an error message or log.
 */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: WorklinkClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  assertBounded(input);
  try {
    return await tool.handler(input, client);
  } catch (error) {
    if (error instanceof Error) {
      throw new Error(`MCP tool ${name} rejected input: ${redactMessage(error.message)}`);
    }
    throw new Error(`MCP tool ${name} rejected input`);
  }
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
