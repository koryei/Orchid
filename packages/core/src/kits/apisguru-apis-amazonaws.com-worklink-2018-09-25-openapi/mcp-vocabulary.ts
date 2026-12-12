/**
 * Domain vocabulary of the Amazon WorkLink MCP surface: one Zod schema per
 * request field and one field list per operation, so tool schemas are built
 * from the endpoint table instead of being typed out by hand.
 */
import { z } from "zod";
import { isSafeKey } from "./hardening";

/** Maximum number of labels accepted in a fully qualified domain name. */
const MAX_DOMAIN_LABELS = 10;
/** Maximum length of one DNS label. */
const MAX_LABEL_LENGTH = 63;
const LABEL_CHAR = /^[A-Za-z0-9-]$/;
const LABEL_EDGE = /^[A-Za-z0-9]$/;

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
    if (!LABEL_EDGE.test(first) || !LABEL_EDGE.test(last)) {
      return false;
    }
    for (const char of label) {
      if (!LABEL_CHAR.test(char)) {
        return false;
      }
    }
  }
  return /^[A-Za-z0-9]+$/.test(labels[labels.length - 1] ?? "");
}

const fleetArn = z.string().min(20).max(2048).describe("The Amazon Resource Name (ARN) of the fleet.");
const domainName = z
  .string()
  .min(1)
  .max(253)
  .refine(isValidDomainName, { message: "Must be a fully qualified domain name." })
  .describe("A fully qualified domain name (FQDN), e.g. www.example.com.");
const displayName = z.string().max(100).describe("The name to display.");
const acmCertificateArn = z
  .string()
  .min(1)
  .max(2048)
  .describe("The ARN of an issued ACM certificate that is valid for the domain.");
const id = z.string().min(1).max(256).describe("A unique identifier for a WorkLink resource.");
const nextToken = z
  .string()
  .min(1)
  .max(4096)
  .describe("The pagination token used to retrieve the next page of results.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("The maximum number of results to be included in the next page.");
const authorizationProviderType = z.enum(["SAML"]).describe("The authorization provider type.");
const identityProviderType = z.enum(["SAML"]).describe("The type of identity provider.");
const fleetName = z
  .string()
  .min(1)
  .max(48)
  .regex(/^[a-z0-9](?:[a-z0-9-]{0,46}[a-z0-9])?$/)
  .describe("A unique name for the fleet.");
const tagKey = z
  .string()
  .min(1)
  .max(128)
  .regex(/^(?!aws:)[a-zA-Z+\-=._:/]+$/)
  .describe("A tag key that does not start with the reserved aws: prefix.");
const tagValue = z.string().max(256).describe("A tag value.");
const tagMap = z
  .record(tagKey, tagValue)
  .refine((tags) => Object.keys(tags).every(isSafeKey), {
    message: "Tag keys must not use prototype-pollution gadget names.",
  })
  .describe("The tags attached to a resource as a key-value map.");
const certificate = z
  .string()
  .min(1)
  .max(8192)
  .describe("The PEM-encoded root certificate of the certificate authority.");
const certificateChain = z
  .string()
  .min(1)
  .max(32768)
  .describe("The certificate chain, including intermediate and root certificate authority certificates.");
const vpcId = z.string().regex(/^vpc-([0-9a-f]{8}|[0-9a-f]{17})$/).describe("The VPC with connectivity to associated websites.");
const subnetId = z.string().regex(/^subnet-([0-9a-f]{8}|[0-9a-f]{17})$/).describe("A subnet used for X-ENI connections.");
const securityGroupId = z.string().regex(/^sg-([0-9a-f]{8}|[0-9a-f]{17})$/).describe("A security group associated with access to the provided subnets.");
const auditStreamArn = z
  .string()
  .max(2048)
  .regex(/^arn:aws:kinesis:[a-z0-9-]+:[0-9]{12}:stream\/AmazonWorkLink-[A-Za-z0-9_-]*$/)
  .describe("The ARN of the Amazon Kinesis data stream that receives the audit events.");
const samlMetadata = z.string().min(1).max(204800).describe("The SAML metadata document.");
const username = z.string().min(1).max(256).describe("The name of the user.");
const optimizeForEndUserLocation = z
  .boolean()
  .describe("Route traffic through the AWS Region closest to users.");
const tagKeys = z
  .array(tagKey)
  .min(1)
  .max(50)
  .describe("The list of tag keys to remove from the resource.");

/** One Zod schema per request field name of the specification. */
export const FIELD_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  FleetArn: fleetArn,
  ResourceArn: fleetArn.describe("The Amazon Resource Name (ARN) of the fleet whose tags are managed."),
  DomainName: domainName,
  DisplayName: displayName,
  AcmCertificateArn: acmCertificateArn,
  AuthorizationProviderId: id,
  AuthorizationProviderType: authorizationProviderType,
  Certificate: certificate,
  DeviceCaCertificate: certificateChain,
  DeviceId: id,
  WebsiteCaId: id,
  NextToken: nextToken,
  MaxResults: maxResults,
  Tags: tagMap,
  tagKeys,
  FleetName: fleetName,
  IdentityProviderType: identityProviderType,
  IdentityProviderSamlMetadata: samlMetadata,
  AuditStreamArn: auditStreamArn,
  VpcId: vpcId,
  SubnetIds: z.array(subnetId).max(16).describe("The subnets used for X-ENI connections."),
  SecurityGroupIds: z.array(securityGroupId).max(5).describe("The security groups associated with the subnets."),
  Username: username,
  OptimizeForEndUserLocation: optimizeForEndUserLocation,
};

/**
 * Fields of every operation: `OperationId:Required Optional?` where a trailing
 * `?` marks an optional field. Path parameters are named by the row's template.
 */
export const TOOL_FIELDS: readonly string[] = [
  "AssociateDomain:FleetArn DomainName DisplayName? AcmCertificateArn",
  "AssociateWebsiteAuthorizationProvider:FleetArn AuthorizationProviderType DomainName?",
  "AssociateWebsiteCertificateAuthority:FleetArn Certificate DisplayName?",
  "CreateFleet:FleetName DisplayName? OptimizeForEndUserLocation? Tags?",
  "DeleteFleet:FleetArn",
  "DescribeAuditStreamConfiguration:FleetArn",
  "DescribeCompanyNetworkConfiguration:FleetArn",
  "DescribeDevice:FleetArn DeviceId",
  "DescribeDevicePolicyConfiguration:FleetArn",
  "DescribeDomain:FleetArn DomainName",
  "DescribeFleetMetadata:FleetArn",
  "DescribeIdentityProviderConfiguration:FleetArn",
  "DescribeWebsiteCertificateAuthority:FleetArn WebsiteCaId",
  "DisassociateDomain:FleetArn DomainName",
  "DisassociateWebsiteAuthorizationProvider:FleetArn AuthorizationProviderId",
  "DisassociateWebsiteCertificateAuthority:FleetArn WebsiteCaId",
  "ListDevices:FleetArn NextToken? MaxResults?",
  "ListDomains:FleetArn NextToken? MaxResults?",
  "ListFleets:NextToken? MaxResults?",
  "ListTagsForResource:ResourceArn",
  "TagResource:ResourceArn Tags",
  "ListWebsiteAuthorizationProviders:FleetArn NextToken? MaxResults?",
  "ListWebsiteCertificateAuthorities:FleetArn MaxResults? NextToken?",
  "RestoreDomainAccess:FleetArn DomainName",
  "RevokeDomainAccess:FleetArn DomainName",
  "SignOutUser:FleetArn Username",
  "UntagResource:ResourceArn tagKeys",
  "UpdateAuditStreamConfiguration:FleetArn AuditStreamArn?",
  "UpdateCompanyNetworkConfiguration:FleetArn VpcId SubnetIds SecurityGroupIds",
  "UpdateDevicePolicyConfiguration:FleetArn DeviceCaCertificate?",
  "UpdateDomainMetadata:FleetArn DomainName DisplayName?",
  "UpdateFleetMetadata:FleetArn DisplayName? OptimizeForEndUserLocation?",
  "UpdateIdentityProviderConfiguration:FleetArn IdentityProviderType IdentityProviderSamlMetadata?",
];
