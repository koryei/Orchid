/**
 * Semantic MCP server for the AWS License Manager API (2018-08-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  LicenseManagerClient,
  OPERATION_IDS,
  endpointPath,
  type JsonObject,
  type OperationId,
} from "./client";

const arnSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Amazon Resource Name (ARN).");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .describe("Unique, case-sensitive idempotency token.");

const licenseConsumptionTokenSchema = z
  .string()
  .min(1)
  .describe("License consumption token issued by checkout.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("Maximum number of results to return in a single call.");

const nextTokenSchema = z
  .string()
  .max(8192)
  .describe("Token for the next page of results.");

const filterSchema = z
  .object({
    Name: z.string().describe("Name of the filter, case-sensitive."),
    Values: z.array(z.string()).describe("Filter values, case-sensitive."),
  })
  .describe("A filter name and value pair.");

const inventoryFilterSchema = z
  .object({
    Name: z.string().describe("Name of the inventory filter."),
    Condition: z
      .enum(["EQUALS", "NOT_EQUALS", "BEGINS_WITH", "CONTAINS"])
      .describe("Comparison operator of the filter."),
    Value: z.string().optional().describe("Value of the filter."),
  })
  .describe("An inventory filter.");

const tagSchema = z
  .object({
    Key: z.string().describe("Tag key."),
    Value: z.string().describe("Tag value."),
  })
  .describe("A tag key and value pair.");

const metadataSchema = z
  .object({
    Name: z.string().describe("Metadata key."),
    Value: z.string().describe("Metadata value."),
  })
  .describe("A key/value metadata pair.");

const entitlementSchema = z
  .object({
    Name: z.string().describe("Entitlement name."),
    Unit: z.string().describe("Entitlement unit."),
    Value: z.string().optional().describe("Entitlement resource; use only when the unit is None."),
    MaxCount: z.number().int().optional().describe("Maximum entitlement count."),
    Overage: z.boolean().optional().describe("Whether overages are allowed."),
    AllowCheckIn: z.boolean().optional().describe("Whether check-ins are allowed."),
  })
  .describe("A resource entitled for use with a license.");

const entitlementDataSchema = z
  .object({
    Name: z.string().describe("Entitlement data name."),
    Unit: z.string().describe("Entitlement data unit."),
    Value: z.string().optional().describe("Entitlement data value."),
  })
  .describe("Data associated with an entitlement resource.");

const consumptionConfigurationSchema = z
  .object({
    RenewType: z.enum(["None", "Weekly", "Monthly"]).optional().describe("Renewal frequency."),
    ProvisionalConfiguration: z
      .object({ MaxTimeToLiveInMinutes: z.number().int() })
      .optional()
      .describe("Details about a provisional configuration."),
    BorrowConfiguration: z
      .object({
        AllowEarlyCheckIn: z.boolean(),
        MaxTimeToLiveInMinutes: z.number().int(),
      })
      .optional()
      .describe("Details about a borrow configuration."),
  })
  .describe("Details about how a license may be consumed.");

const issuerSchema = z
  .object({
    Name: z.string().describe("Issuer name."),
    SignKey: z.string().optional().describe("Asymmetric KMS key used to sign the license."),
  })
  .describe("Details about the issuer of a license.");

const datetimeRangeSchema = z
  .object({
    Begin: z.string().describe("Start of the time range, in ISO8601-UTC format."),
    End: z.string().optional().describe("End of the time range, in ISO8601-UTC format."),
  })
  .describe("Describes a time range, in ISO8601-UTC format.");

const licenseStatusSchema = z
  .enum([
    "AVAILABLE",
    "PENDING_AVAILABLE",
    "DEACTIVATED",
    "SUSPENDED",
    "EXPIRED",
    "PENDING_DELETE",
    "DELETED",
  ])
  .describe("License status.");

const grantStatusSchema = z
  .enum([
    "PENDING_WORKFLOW",
    "PENDING_ACCEPT",
    "REJECTED",
    "ACTIVE",
    "FAILED_WORKFLOW",
    "DELETED",
    "PENDING_DELETE",
    "DISABLED",
    "WORKFLOW_COMPLETED",
  ])
  .describe("Grant status.");

const allowedOperationSchema = z
  .enum([
    "CreateGrant",
    "CheckoutLicense",
    "CheckoutBorrowLicense",
    "CheckInLicense",
    "ExtendConsumptionLicense",
    "ListPurchasedLicenses",
    "CreateToken",
  ])
  .describe("An operation allowed on a grant.");

const optionsSchema = z
  .object({
    ActivationOverrideBehavior: z
      .enum(["DISTRIBUTED_GRANTS_ONLY", "ALL_GRANTS_PERMITTED_BY_ISSUER"])
      .optional()
      .describe("Behavior when activating a grant."),
  })
  .describe("Options specified for a grant.");

const licenseCountingTypeSchema = z
  .enum(["vCPU", "Instance", "Core", "Socket"])
  .describe("Dimension used to track the license inventory.");

const productInformationSchema = z
  .object({
    ResourceType: z.string().describe("Resource type: SSM_MANAGED or RDS."),
    ProductInformationFilterList: z
      .array(
        z.object({
          ProductInformationFilterName: z.string(),
          ProductInformationFilterValue: z.array(z.string()).optional(),
          ProductInformationFilterComparator: z.string(),
        })
      )
      .describe("Filters narrowing the product information."),
  })
  .describe("Describes product information for a license configuration.");

const reportTypeSchema = z
  .enum(["LicenseConfigurationSummaryReport", "LicenseConfigurationUsageReport"])
  .describe("Type of report to generate.");

const reportContextSchema = z
  .object({
    licenseConfigurationArns: z
      .array(arnSchema)
      .describe("ARNs of the license configurations the report covers."),
  })
  .describe("The license configurations a report generator reports on.");

const reportFrequencySchema = z
  .object({
    value: z.number().int().optional().describe("Number of reports within the period; only 1."),
    period: z.enum(["DAY", "WEEK", "MONTH"]).optional().describe("Report period."),
  })
  .describe("How frequently reports are generated.");

const reportGeneratorNameSchema = z
  .string()
  .min(1)
  .max(100)
  .describe("Name of the report generator.");

const organizationConfigurationSchema = z
  .object({ EnableIntegration: z.boolean().describe("Enables Organizations integration.") })
  .describe("Configuration information for Organizations.");

const licenseSpecificationSchema = z
  .object({
    LicenseConfigurationArn: z.string().describe("ARN of the license configuration."),
    AmiAssociationScope: z.string().optional().describe("Scope of AMI associations."),
  })
  .describe("Details for associating a license configuration with a resource.");

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: LicenseManagerClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: LicenseManagerClient) => Promise<unknown>;
}

let sharedClient: LicenseManagerClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): LicenseManagerClient {
  if (sharedClient === null) {
    sharedClient = new LicenseManagerClient();
  }
  return sharedClient;
}

type Call = (client: LicenseManagerClient, body: JsonObject) => Promise<JsonObject>;

const CALL: { [K in OperationId]: Call } = {
  AcceptGrant: (c, b) => c.acceptGrant(b),
  CheckInLicense: (c, b) => c.checkInLicense(b),
  CheckoutBorrowLicense: (c, b) => c.checkoutBorrowLicense(b),
  CheckoutLicense: (c, b) => c.checkoutLicense(b),
  CreateGrant: (c, b) => c.createGrant(b),
  CreateGrantVersion: (c, b) => c.createGrantVersion(b),
  CreateLicense: (c, b) => c.createLicense(b),
  CreateLicenseConfiguration: (c, b) => c.createLicenseConfiguration(b),
  CreateLicenseConversionTaskForResource: (c, b) =>
    c.createLicenseConversionTaskForResource(b),
  CreateLicenseManagerReportGenerator: (c, b) =>
    c.createLicenseManagerReportGenerator(b),
  CreateLicenseVersion: (c, b) => c.createLicenseVersion(b),
  CreateToken: (c, b) => c.createToken(b),
  DeleteGrant: (c, b) => c.deleteGrant(b),
  DeleteLicense: (c, b) => c.deleteLicense(b),
  DeleteLicenseConfiguration: (c, b) => c.deleteLicenseConfiguration(b),
  DeleteLicenseManagerReportGenerator: (c, b) =>
    c.deleteLicenseManagerReportGenerator(b),
  DeleteToken: (c, b) => c.deleteToken(b),
  ExtendLicenseConsumption: (c, b) => c.extendLicenseConsumption(b),
  GetAccessToken: (c, b) => c.getAccessToken(b),
  GetGrant: (c, b) => c.getGrant(b),
  GetLicense: (c, b) => c.getLicense(b),
  GetLicenseConfiguration: (c, b) => c.getLicenseConfiguration(b),
  GetLicenseConversionTask: (c, b) => c.getLicenseConversionTask(b),
  GetLicenseManagerReportGenerator: (c, b) => c.getLicenseManagerReportGenerator(b),
  GetLicenseUsage: (c, b) => c.getLicenseUsage(b),
  GetServiceSettings: (c, b) => c.getServiceSettings(b),
  ListAssociationsForLicenseConfiguration: (c, b) =>
    c.listAssociationsForLicenseConfiguration(b),
  ListDistributedGrants: (c, b) => c.listDistributedGrants(b),
  ListFailuresForLicenseConfigurationOperations: (c, b) =>
    c.listFailuresForLicenseConfigurationOperations(b),
  ListLicenseConfigurations: (c, b) => c.listLicenseConfigurations(b),
  ListLicenseConversionTasks: (c, b) => c.listLicenseConversionTasks(b),
  ListLicenseManagerReportGenerators: (c, b) => c.listLicenseManagerReportGenerators(b),
  ListLicenseSpecificationsForResource: (c, b) => c.listLicenseSpecificationsForResource(b),
  ListLicenseVersions: (c, b) => c.listLicenseVersions(b),
  ListLicenses: (c, b) => c.listLicenses(b),
  ListReceivedGrants: (c, b) => c.listReceivedGrants(b),
  ListReceivedGrantsForOrganization: (c, b) => c.listReceivedGrantsForOrganization(b),
  ListReceivedLicenses: (c, b) => c.listReceivedLicenses(b),
  ListReceivedLicensesForOrganization: (c, b) => c.listReceivedLicensesForOrganization(b),
  ListResourceInventory: (c, b) => c.listResourceInventory(b),
  ListTagsForResource: (c, b) => c.listTagsForResource(b),
  ListTokens: (c, b) => c.listTokens(b),
  ListUsageForLicenseConfiguration: (c, b) => c.listUsageForLicenseConfiguration(b),
  RejectGrant: (c, b) => c.rejectGrant(b),
  TagResource: (c, b) => c.tagResource(b),
  UntagResource: (c, b) => c.untagResource(b),
  UpdateLicenseConfiguration: (c, b) => c.updateLicenseConfiguration(b),
  UpdateLicenseManagerReportGenerator: (c, b) =>
    c.updateLicenseManagerReportGenerator(b),
  UpdateLicenseSpecificationsForResource: (c, b) =>
    c.updateLicenseSpecificationsForResource(b),
  UpdateServiceSettings: (c, b) => c.updateServiceSettings(b),
};

interface ToolSpec {
  readonly name: OperationId;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

const emptySchema = z.object({}).describe("This operation takes no parameters.");

const TOOL_SPECS: ToolSpec[] = [
  {
    name: "AcceptGrant",
    description: "Accepts the specified grant.",
    inputSchema: z.object({ GrantArn: arnSchema.describe("ARN of the grant.") }),
  },
  {
    name: "CheckInLicense",
    description:
      "Checks in the specified license. Check in a license when it is no longer in use.",
    inputSchema: z.object({
      LicenseConsumptionToken: licenseConsumptionTokenSchema,
      Beneficiary: z.string().optional().describe("License beneficiary."),
    }),
  },
  {
    name: "CheckoutBorrowLicense",
    description: "Checks out the specified license for offline use.",
    inputSchema: z.object({
      LicenseArn: arnSchema.describe("ARN of the license; it must use borrow consumption."),
      Entitlements: z
        .array(entitlementDataSchema)
        .describe("License entitlements; partial checkouts are not supported."),
      DigitalSignatureMethod: z
        .enum(["JWT_PS384"])
        .describe("Digital signature method used for the signed token."),
      NodeId: z.string().optional().describe("Node ID."),
      CheckoutMetadata: z.array(metadataSchema).optional().describe("Information about constraints."),
      ClientToken: clientTokenSchema,
    }),
  },
  {
    name: "CheckoutLicense",
    description:
      "Checks out the specified license. When the account that created the license performs the checkout, it must be specified as the beneficiary.",
    inputSchema: z.object({
      ProductSKU: z.string().describe("Product SKU."),
      CheckoutType: z.enum(["PROVISIONAL", "PERPETUAL"]).describe("Checkout type."),
      KeyFingerprint: z.string().describe("Key fingerprint identifying the license."),
      Entitlements: z.array(entitlementDataSchema).describe("License entitlements."),
      ClientToken: clientTokenSchema,
      Beneficiary: z.string().optional().describe("License beneficiary."),
      NodeId: z.string().optional().describe("Node ID."),
    }),
  },
  {
    name: "CreateGrant",
    description:
      "Creates a grant for the specified license, sharing license entitlements with an account, an organization, or an organizational unit.",
    inputSchema: z.object({
      ClientToken: clientTokenSchema,
      GrantName: z.string().describe("Grant name."),
      LicenseArn: arnSchema.describe("ARN of the license."),
      Principals: z
        .array(arnSchema)
        .min(1)
        .max(1)
        .describe("Grant principals: an account, an OU, or an organization ARN."),
      HomeRegion: z.string().describe("Home Region of the grant."),
      AllowedOperations: z
        .array(allowedOperationSchema)
        .min(1)
        .max(7)
        .describe("Allowed operations for the grant."),
    }),
  },
  {
    name: "CreateGrantVersion",
    description: "Creates a new version of the specified grant.",
    inputSchema: z.object({
      ClientToken: clientTokenSchema,
      GrantArn: arnSchema.describe("ARN of the grant."),
      GrantName: z.string().optional().describe("Grant name."),
      AllowedOperations: z
        .array(allowedOperationSchema)
        .min(1)
        .max(7)
        .optional()
        .describe("Allowed operations for the grant."),
      Status: grantStatusSchema.optional(),
      StatusReason: z.string().max(400).optional().describe("Grant status reason."),
      SourceVersion: z.string().optional().describe("Current version of the grant."),
      Options: optionsSchema.optional(),
    }),
  },
  {
    name: "CreateLicense",
    description: "Creates a license.",
    inputSchema: z.object({
      LicenseName: z.string().describe("License name."),
      ProductName: z.string().describe("Product name."),
      ProductSKU: z.string().describe("Product SKU."),
      Issuer: issuerSchema,
      HomeRegion: z.string().describe("Home Region for the license."),
      Validity: datetimeRangeSchema,
      Entitlements: z.array(entitlementSchema).describe("License entitlements."),
      Beneficiary: z.string().describe("License beneficiary."),
      ConsumptionConfiguration: consumptionConfigurationSchema,
      LicenseMetadata: z.array(metadataSchema).optional().describe("Information about the license."),
      ClientToken: clientTokenSchema,
    }),
  },
  {
    name: "CreateLicenseConfiguration",
    description:
      "Creates a license configuration: an abstraction of a customer license agreement consumed and enforced by License Manager.",
    inputSchema: z.object({
      Name: z.string().describe("Name of the license configuration."),
      Description: z.string().optional().describe("Description of the license configuration."),
      LicenseCountingType: licenseCountingTypeSchema,
      LicenseCount: z.number().int().optional().describe("Number of licenses managed."),
      LicenseCountHardLimit: z
        .boolean()
        .optional()
        .describe("Whether hard license enforcement is used."),
      LicenseRules: z
        .array(z.string())
        .optional()
        .describe("License rules, written as #name=value."),
      Tags: z.array(tagSchema).optional().describe("Tags to add to the license configuration."),
      DisassociateWhenNotFound: z
        .boolean()
        .optional()
        .describe("When true, disassociates a resource when software is uninstalled."),
      ProductInformationList: z
        .array(productInformationSchema)
        .optional()
        .describe("Product information."),
    }),
  },
  {
    name: "CreateLicenseConversionTaskForResource",
    description: "Creates a new license conversion task.",
    inputSchema: z.object({
      ResourceArn: arnSchema.describe("ARN of the resource whose license type is converted."),
      SourceLicenseContext: z
        .object({ UsageOperation: z.string().max(50).optional() })
        .describe("Information identifying the license type you are converting from."),
      DestinationLicenseContext: z
        .object({ UsageOperation: z.string().max(50).optional() })
        .describe("Information identifying the license type you are converting to."),
    }),
  },
  {
    name: "CreateLicenseManagerReportGenerator",
    description: "Creates a report generator.",
    inputSchema: z.object({
      ReportGeneratorName: reportGeneratorNameSchema,
      Type: z.array(reportTypeSchema).describe("Types of reports to generate."),
      ReportContext: reportContextSchema,
      ReportFrequency: reportFrequencySchema,
      ClientToken: clientTokenSchema,
      Description: z.string().optional().describe("Description of the report generator."),
      Tags: z.array(tagSchema).optional().describe("Tags to add to the report generator."),
    }),
  },
  {
    name: "CreateLicenseVersion",
    description: "Creates a new version of the specified license.",
    inputSchema: z.object({
      LicenseArn: arnSchema.describe("ARN of the license."),
      LicenseName: z.string().describe("License name."),
      ProductName: z.string().describe("Product name."),
      Issuer: issuerSchema,
      HomeRegion: z.string().describe("Home Region of the license."),
      Validity: datetimeRangeSchema,
      LicenseMetadata: z
        .array(metadataSchema)
        .optional()
        .describe("Information about the license."),
      Entitlements: z.array(entitlementSchema).describe("License entitlements."),
      ConsumptionConfiguration: consumptionConfigurationSchema,
      Status: licenseStatusSchema,
      ClientToken: clientTokenSchema,
      SourceVersion: z.string().optional().describe("Current version of the license."),
    }),
  },
  {
    name: "CreateToken",
    description:
      "Creates a long-lived refresh token, a JWT used to obtain an access token and then role credentials.",
    inputSchema: z.object({
      LicenseArn: arnSchema.describe("ARN of the license; mapped to the JWT aud claim."),
      ClientToken: clientTokenSchema,
      RoleArns: z.array(arnSchema).optional().describe("IAM role ARNs embedded in the token."),
      ExpirationInDays: z
        .number()
        .int()
        .optional()
        .describe("Token expiration in days, counted from creation; default 365."),
      TokenProperties: z
        .array(z.string())
        .max(3)
        .optional()
        .describe("Caller data mapped to the JWT amr claim."),
    }),
  },
  {
    name: "DeleteGrant",
    description: "Deletes the specified grant.",
    inputSchema: z.object({
      GrantArn: arnSchema.describe("ARN of the grant."),
      StatusReason: z.string().max(400).optional().describe("Status reason for the delete request."),
      Version: z.string().describe("Current version of the grant."),
    }),
  },
  {
    name: "DeleteLicense",
    description: "Deletes the specified license.",
    inputSchema: z.object({
      LicenseArn: arnSchema.describe("ARN of the license."),
      SourceVersion: z.string().describe("Current version of the license."),
    }),
  },
  {
    name: "DeleteLicenseConfiguration",
    description:
      "Deletes the specified license configuration. A license configuration that is in use cannot be deleted.",
    inputSchema: z.object({
      LicenseConfigurationArn: z.string().describe("ARN of the license configuration."),
    }),
  },
  {
    name: "DeleteLicenseManagerReportGenerator",
    description:
      "Deletes the specified report generator, stopping future reports. Previous reports are unaffected.",
    inputSchema: z.object({
      LicenseManagerReportGeneratorArn: z
        .string()
        .describe("ARN of the report generator to be deleted."),
    }),
  },
  {
    name: "DeleteToken",
    description: "Deletes the specified token. Must be called in the license home Region.",
    inputSchema: z.object({ TokenId: z.string().describe("Token ID.") }),
  },
  {
    name: "ExtendLicenseConsumption",
    description: "Extends the expiration date for license consumption.",
    inputSchema: z.object({
      LicenseConsumptionToken: licenseConsumptionTokenSchema,
      DryRun: z
        .boolean()
        .optional()
        .describe("Checks permissions without making the request."),
    }),
  },
  {
    name: "GetAccessToken",
    description:
      "Gets a temporary access token to use with AssumeRoleWithWebIdentity. Access tokens are valid for one hour.",
    inputSchema: z.object({
      Token: z.string().max(4096).describe("Refresh token, encoded as a JWT token."),
      TokenProperties: z
        .array(z.string())
        .max(3)
        .optional()
        .describe("Token properties to validate against those present in the JWT."),
    }),
  },
  {
    name: "GetGrant",
    description: "Gets detailed information about the specified grant.",
    inputSchema: z.object({
      GrantArn: arnSchema.describe("ARN of the grant."),
      Version: z.string().optional().describe("Grant version."),
    }),
  },
  {
    name: "GetLicense",
    description: "Gets detailed information about the specified license.",
    inputSchema: z.object({
      LicenseArn: arnSchema.describe("ARN of the license."),
      Version: z.string().optional().describe("License version."),
    }),
  },
  {
    name: "GetLicenseConfiguration",
    description: "Gets detailed information about the specified license configuration.",
    inputSchema: z.object({
      LicenseConfigurationArn: z.string().describe("ARN of the license configuration."),
    }),
  },
  {
    name: "GetLicenseConversionTask",
    description: "Gets information about the specified license type conversion task.",
    inputSchema: z.object({
      LicenseConversionTaskId: z
        .string()
        .max(50)
        .describe("ID of the license type conversion task."),
    }),
  },
  {
    name: "GetLicenseManagerReportGenerator",
    description: "Gets information about the specified report generator.",
    inputSchema: z.object({
      LicenseManagerReportGeneratorArn: z.string().describe("ARN of the report generator."),
    }),
  },
  {
    name: "GetLicenseUsage",
    description: "Gets detailed information about the usage of the specified license.",
    inputSchema: z.object({ LicenseArn: arnSchema.describe("ARN of the license.") }),
  },
  {
    name: "GetServiceSettings",
    description: "Gets the License Manager settings for the current Region.",
    inputSchema: emptySchema,
  },
  {
    name: "ListAssociationsForLicenseConfiguration",
    description:
      "Lists the resource associations for the specified license configuration. Associations need not consume licenses.",
    inputSchema: z.object({
      LicenseConfigurationArn: z.string().describe("ARN of the license configuration."),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListDistributedGrants",
    description: "Lists the grants distributed for the specified license.",
    inputSchema: z.object({
      GrantArns: z.array(arnSchema).optional().describe("ARNs of the grants."),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListFailuresForLicenseConfigurationOperations",
    description: "Lists the license configuration operations that failed.",
    inputSchema: z.object({
      LicenseConfigurationArn: z.string().describe("ARN of the license configuration."),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListLicenseConfigurations",
    description: "Lists the license configurations for your account.",
    inputSchema: z.object({
      LicenseConfigurationArns: z
        .array(z.string())
        .optional()
        .describe("ARNs of the license configurations."),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
    }),
  },
  {
    name: "ListLicenseConversionTasks",
    description: "Lists the license type conversion tasks for your account.",
    inputSchema: z.object({
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
      Filters: z
        .array(filterSchema)
        .optional()
        .describe("Filters scoping the results: ResourceArns and Status."),
    }),
  },
  {
    name: "ListLicenseManagerReportGenerators",
    description: "Lists the report generators for your account.",
    inputSchema: z.object({
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListLicenseSpecificationsForResource",
    description: "Describes the license configurations for the specified resource.",
    inputSchema: z.object({
      ResourceArn: z.string().describe("ARN of a resource with associated license configurations."),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
  },
  {
    name: "ListLicenseVersions",
    description: "Lists all versions of the specified license.",
    inputSchema: z.object({
      LicenseArn: arnSchema.describe("ARN of the license."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListLicenses",
    description: "Lists the licenses for your account.",
    inputSchema: z.object({
      LicenseArns: z.array(arnSchema).optional().describe("ARNs of the licenses."),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListReceivedGrants",
    description:
      "Lists grants that are received: grants created while specifying this account, its organization, or an OU it belongs to as the recipient.",
    inputSchema: z.object({
      GrantArns: z.array(arnSchema).optional().describe("ARNs of the grants."),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListReceivedGrantsForOrganization",
    description: "Lists the grants received for all accounts in the organization.",
    inputSchema: z.object({
      LicenseArn: arnSchema.describe("ARN of the received license."),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListReceivedLicenses",
    description: "Lists received licenses.",
    inputSchema: z.object({
      LicenseArns: z.array(arnSchema).optional().describe("ARNs of the licenses."),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListReceivedLicensesForOrganization",
    description: "Lists the licenses received for all accounts in the organization.",
    inputSchema: z.object({
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListResourceInventory",
    description: "Lists resources managed using Systems Manager inventory.",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z.array(inventoryFilterSchema).optional().describe("Inventory filters."),
    }),
  },
  {
    name: "ListTagsForResource",
    description: "Lists the tags for the specified license configuration.",
    inputSchema: z.object({
      ResourceArn: z.string().describe("ARN of the license configuration."),
    }),
  },
  {
    name: "ListTokens",
    description: "Lists your tokens.",
    inputSchema: z.object({
      TokenIds: z.array(z.string()).optional().describe("Token IDs."),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
      NextToken: nextTokenSchema.optional(),
      MaxResults: maxResultsSchema.optional(),
    }),
  },
  {
    name: "ListUsageForLicenseConfiguration",
    description:
      "Lists all license usage records for a license configuration, showing consumption by resource at a selected point in time.",
    inputSchema: z.object({
      LicenseConfigurationArn: z.string().describe("ARN of the license configuration."),
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
      Filters: z.array(filterSchema).optional().describe("Filters scoping the results."),
    }),
  },
  {
    name: "RejectGrant",
    description: "Rejects the specified grant.",
    inputSchema: z.object({ GrantArn: arnSchema.describe("ARN of the grant.") }),
  },
  {
    name: "TagResource",
    description: "Adds the specified tags to the specified license configuration.",
    inputSchema: z.object({
      ResourceArn: z.string().describe("ARN of the license configuration."),
      Tags: z.array(tagSchema).describe("One or more tags."),
    }),
  },
  {
    name: "UntagResource",
    description: "Removes the specified tags from the specified license configuration.",
    inputSchema: z.object({
      ResourceArn: z.string().describe("ARN of the license configuration."),
      TagKeys: z.array(z.string()).describe("Keys identifying the tags to remove."),
    }),
  },
  {
    name: "UpdateLicenseConfiguration",
    description: "Modifies the attributes of an existing license configuration.",
    inputSchema: z.object({
      LicenseConfigurationArn: z.string().describe("ARN of the license configuration."),
      LicenseConfigurationStatus: z
        .enum(["AVAILABLE", "DISABLED"])
        .optional()
        .describe("New status of the license configuration."),
      LicenseRules: z.array(z.string()).optional().describe("New license rule."),
      LicenseCount: z.number().int().optional().describe("New number of licenses."),
      LicenseCountHardLimit: z.boolean().optional().describe("New hard limit of available licenses."),
      Name: z.string().optional().describe("New name of the license configuration."),
      Description: z.string().optional().describe("New description of the license configuration."),
      ProductInformationList: z
        .array(productInformationSchema)
        .optional()
        .describe("New product information."),
      DisassociateWhenNotFound: z
        .boolean()
        .optional()
        .describe("When true, disassociates a resource when software is uninstalled."),
    }),
  },
  {
    name: "UpdateLicenseManagerReportGenerator",
    description:
      "Updates a report generator. New reports start within 60 minutes of the update.",
    inputSchema: z.object({
      LicenseManagerReportGeneratorArn: z
        .string()
        .describe("ARN of the report generator to update."),
      ReportGeneratorName: reportGeneratorNameSchema,
      Type: z.array(reportTypeSchema).describe("Types of reports to generate."),
      ReportContext: reportContextSchema,
      ReportFrequency: reportFrequencySchema,
      ClientToken: clientTokenSchema,
      Description: z.string().optional().describe("Description of the report generator."),
    }),
  },
  {
    name: "UpdateLicenseSpecificationsForResource",
    description:
      "Adds or removes the specified license configurations for the specified Amazon Web Services resource.",
    inputSchema: z.object({
      ResourceArn: z.string().describe("ARN of the Amazon Web Services resource."),
      AddLicenseSpecifications: z
        .array(licenseSpecificationSchema)
        .optional()
        .describe("License configurations to add."),
      RemoveLicenseSpecifications: z
        .array(licenseSpecificationSchema)
        .optional()
        .describe("License configurations to remove."),
    }),
  },
  {
    name: "UpdateServiceSettings",
    description: "Updates License Manager settings for the current Region.",
    inputSchema: z.object({
      S3BucketArn: z.string().optional().describe("ARN of the S3 bucket storing information."),
      SnsTopicArn: z.string().optional().describe("ARN of the SNS topic used for alerts."),
      OrganizationConfiguration: organizationConfigurationSchema.optional(),
      EnableCrossAccountsDiscovery: z.boolean().optional().describe("Activates cross-account discovery."),
    }),
  },
];

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_SPECS.map((spec) => ({
  name: spec.name,
  description: spec.description,
  method: "POST",
  path: endpointPath(spec.name),
  inputSchema: spec.inputSchema,
  handler: (input: unknown, client?: LicenseManagerClient): Promise<unknown> => {
    const parsed = spec.inputSchema.parse(input) as JsonObject;
    const active = client ?? getSharedClient();
    return CALL[spec.name](active, parsed);
  },
}));

/** Operation names covered by {@link MCP_TOOLS}; must equal {@link OPERATION_IDS}. */
export const MCP_TOOL_NAMES: OperationId[] = MCP_TOOLS.map((tool) => tool.name as OperationId);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: LicenseManagerClient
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
