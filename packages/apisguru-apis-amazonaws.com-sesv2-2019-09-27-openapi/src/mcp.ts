/**
 * Semantic MCP server for Amazon Simple Email Service v2 (2019-09-27).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to the zero-dependency SDK.
 */
import { z } from "zod";
import {
  OPERATIONS,
  SesClient,
  type OperationSpec,
  type PathParams,
  type QueryParams,
  type QueryValue,
} from "./client";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SesClient) => Promise<unknown>;
}

let sharedClient: SesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SesClient {
  if (sharedClient === null) {
    sharedClient = new SesClient();
  }
  return sharedClient;
}

const operationIndex = new Map<string, OperationSpec>(
  OPERATIONS.map((operation) => [operation.operationId, operation])
);

function requireOperation(operationId: string): OperationSpec {
  const operation = operationIndex.get(operationId);
  if (operation === undefined) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return operation;
}

/** Declarative description of one MCP tool. */
interface ToolDef {
  operationId: string;
  summary: string;
  pathFields?: z.ZodRawShape;
  queryFields?: z.ZodRawShape;
  body?: z.ZodTypeAny;
}

function buildTool(def: ToolDef): McpTool {
  const operation = requireOperation(def.operationId);
  const pathKeys = Object.keys(def.pathFields ?? {});
  const queryKeys = Object.keys(def.queryFields ?? {});
  const shape: z.ZodRawShape = {
    ...(def.pathFields ?? {}),
    ...(def.queryFields ?? {}),
  };
  if (def.body !== undefined) {
    shape.body = def.body;
  }
  const inputSchema = z.object(shape).strict();
  return {
    name: `${operation.method}_${operation.operationId}`,
    description: `${def.summary} (${operation.method} ${operation.path})`,
    method: operation.method,
    path: operation.path,
    inputSchema,
    handler: async (input: unknown, client?: SesClient): Promise<unknown> => {
      const parsed = inputSchema.parse(input) as Record<string, unknown>;
      const pathParams: PathParams = {};
      for (const key of pathKeys) {
        pathParams[key] = String(parsed[key]);
      }
      const query: QueryParams = {};
      for (const key of queryKeys) {
        const value = parsed[key];
        if (value !== undefined) {
          query[key] = value as QueryValue;
        }
      }
      return (client ?? getSharedClient()).request({
        method: operation.method,
        path: operation.path,
        pathParams,
        query,
        body: parsed["body"],
      });
    },
  };
}

const name = (description: string, max = 256): z.ZodString =>
  z.string().min(1).max(max).describe(description);
const optionalName = (description: string, max = 256): z.ZodOptional<z.ZodString> =>
  z.string().max(max).optional().describe(description);
const email = (description: string): z.ZodString =>
  z.string().min(3).max(320).describe(description);
const arn = (description: string): z.ZodString => z.string().min(1).max(2048).describe(description);
const timestamp = (description: string): z.ZodString =>
  z.string().describe(`${description} (ISO-8601 date-time).`);

const nextToken = z.string().min(1).optional().describe("Token to fetch the next page.");
const pageSize = z.number().int().min(1).max(1000).optional().describe("Maximum results per page.");
const pagination: z.ZodRawShape = { NextToken: nextToken, PageSize: pageSize };

const P = {
  ConfigurationSetName: name("The name of the configuration set."),
  EventDestinationName: name("The name of the event destination."),
  ContactListName: name("The name of the contact list."),
  EmailAddress: email("The email address."),
  TemplateName: name("The name of the template."),
  PoolName: name("The name of the dedicated IP pool."),
  EmailIdentity: name("The email address or domain identity."),
  PolicyName: name("The name of the sending authorization policy."),
  IP: z.string().min(7).max(45).describe("An IPv4 address."),
  ReportId: name("The identifier of a Deliverability dashboard report."),
  CampaignId: name("The identifier of a Deliverability dashboard campaign."),
  Domain: name("The domain to obtain deliverability metrics for."),
  SubscribedDomain: name("The domain to obtain deliverability data for."),
  JobId: name("The identifier of the import job."),
} satisfies z.ZodRawShape;

const TOOL_DEFS: readonly ToolDef[] = [
  {
    operationId: "BatchGetMetricData",
    summary: "Retrieves batches of metric data collected from your sending activity.",
    body: z
      .object({
        Queries: z
          .array(z.record(z.unknown()))
          .min(1)
          .max(10)
          .describe("A list of queries for metrics to be retrieved."),
      })
      .passthrough()
      .describe("Metric data queries to run."),
  },
  {
    operationId: "CreateConfigurationSet",
    summary: "Creates a configuration set that groups email rules.",
    body: z
      .object({
        ConfigurationSetName: name("The name of the configuration set."),
        Tags: z.array(z.record(z.unknown())).optional().describe("Tags for the configuration set."),
      })
      .passthrough()
      .describe("The configuration set to create."),
  },
  {
    operationId: "ListConfigurationSets",
    summary: "Lists all configuration sets in the current region.",
    queryFields: { ...pagination },
  },
  {
    operationId: "CreateConfigurationSetEventDestination",
    summary: "Creates an event destination for a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
    body: z
      .object({
        EventDestinationName: name("The name of the event destination."),
        EventDestination: z
          .record(z.unknown())
          .describe("The event destination definition, including matching event types."),
      })
      .passthrough()
      .describe("The event destination to create."),
  },
  {
    operationId: "GetConfigurationSetEventDestinations",
    summary: "Lists the event destinations of a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
  },
  {
    operationId: "CreateContact",
    summary: "Creates a contact and adds it to a contact list.",
    pathFields: { ContactListName: P.ContactListName },
    body: z
      .object({
        EmailAddress: email("The contact's email address."),
        TopicPreferences: z.array(z.record(z.unknown())).optional(),
        UnsubscribeAll: z.boolean().optional(),
        AttributesData: z.string().optional().describe("Attribute data attached to the contact."),
      })
      .passthrough()
      .describe("The contact to create."),
  },
  {
    operationId: "ListContacts",
    summary: "Lists the contacts present in a contact list.",
    pathFields: { ContactListName: P.ContactListName },
    queryFields: { ...pagination },
    body: z
      .object({ Filter: z.record(z.unknown()).optional().describe("A contact filter.") })
      .passthrough()
      .optional()
      .describe("Optional contact filter."),
  },
  {
    operationId: "CreateContactList",
    summary: "Creates a contact list.",
    body: z
      .object({
        ContactListName: name("The name of the contact list."),
        Topics: z.array(z.record(z.unknown())).optional(),
        Description: z.string().max(500).optional(),
        Tags: z.array(z.record(z.unknown())).optional(),
      })
      .passthrough()
      .describe("The contact list to create."),
  },
  {
    operationId: "ListContactLists",
    summary: "Lists all of the contact lists available.",
    queryFields: { ...pagination },
  },
  {
    operationId: "CreateCustomVerificationEmailTemplate",
    summary: "Creates a custom verification email template.",
    body: z
      .object({
        TemplateName: name("The name of the template."),
        FromEmailAddress: email("The address the verification email is sent from."),
        TemplateSubject: z.string().describe("The subject line of the email."),
        TemplateContent: z.string().describe("The content of the template."),
        SuccessRedirectionURL: z.string().describe("Redirect URL on successful verification."),
        FailureRedirectionURL: z.string().describe("Redirect URL on failed verification."),
      })
      .passthrough()
      .describe("The custom verification email template to create."),
  },
  {
    operationId: "ListCustomVerificationEmailTemplates",
    summary: "Lists the custom verification email templates of the account.",
    queryFields: { ...pagination },
  },
  {
    operationId: "CreateDedicatedIpPool",
    summary: "Creates a dedicated IP pool.",
    body: z
      .object({
        PoolName: name("The name of the dedicated IP pool."),
        Tags: z.array(z.record(z.unknown())).optional(),
        ScalingMode: z.enum(["STANDARD", "MANAGED"]).optional(),
      })
      .passthrough()
      .describe("The dedicated IP pool to create."),
  },
  {
    operationId: "ListDedicatedIpPools",
    summary: "Lists the dedicated IP pools of the account.",
    queryFields: { ...pagination },
  },
  {
    operationId: "CreateDeliverabilityTestReport",
    summary: "Creates a predictive inbox placement test.",
    body: z
      .object({
        ReportName: z.string().optional(),
        FromEmailAddress: email("The address the test email is sent from."),
        Content: z.record(z.unknown()).describe("The content of the test email."),
        Tags: z.array(z.record(z.unknown())).optional(),
      })
      .passthrough()
      .describe("The predictive inbox placement test to create."),
  },
  {
    operationId: "CreateEmailIdentity",
    summary: "Starts the process of verifying an email identity.",
    body: z
      .object({
        EmailIdentity: name("The email address or domain to verify."),
        Tags: z.array(z.record(z.unknown())).optional(),
        DkimSigningAttributes: z.record(z.unknown()).optional(),
        ConfigurationSetName: z.string().optional(),
      })
      .passthrough()
      .describe("The email identity to verify."),
  },
  {
    operationId: "ListEmailIdentities",
    summary: "Lists every email identity associated with the account.",
    queryFields: { ...pagination },
  },
  {
    operationId: "CreateEmailIdentityPolicy",
    summary: "Creates a sending authorization policy for an identity.",
    pathFields: { EmailIdentity: P.EmailIdentity, PolicyName: P.PolicyName },
    body: z
      .object({ Policy: z.string().min(1).describe("The text of the policy in JSON format.") })
      .passthrough()
      .describe("The policy document."),
  },
  {
    operationId: "DeleteEmailIdentityPolicy",
    summary: "Deletes a sending authorization policy of an identity.",
    pathFields: { EmailIdentity: P.EmailIdentity, PolicyName: P.PolicyName },
  },
  {
    operationId: "UpdateEmailIdentityPolicy",
    summary: "Updates a sending authorization policy of an identity.",
    pathFields: { EmailIdentity: P.EmailIdentity, PolicyName: P.PolicyName },
    body: z
      .object({ Policy: z.string().min(1).describe("The text of the policy in JSON format.") })
      .passthrough()
      .describe("The policy document."),
  },
  {
    operationId: "CreateEmailTemplate",
    summary: "Creates an email template.",
    body: z
      .object({
        TemplateName: name("The name of the template."),
        TemplateContent: z.record(z.unknown()).describe("Subject, HTML and text parts."),
      })
      .passthrough()
      .describe("The email template to create."),
  },
  {
    operationId: "ListEmailTemplates",
    summary: "Lists the email templates of the account.",
    queryFields: { ...pagination },
  },
  {
    operationId: "CreateImportJob",
    summary: "Creates an import job for a data destination.",
    body: z
      .object({
        ImportDestination: z.record(z.unknown()).describe("The import destination."),
        ImportDataSource: z.record(z.unknown()).describe("The import data source."),
      })
      .passthrough()
      .describe("The import job to create."),
  },
  {
    operationId: "ListImportJobs",
    summary: "Lists all of the import jobs.",
    queryFields: { ...pagination },
    body: z
      .object({
        ImportDestinationType: z
          .enum(["SUPPRESSION_LIST", "CONTACT_LIST"])
          .optional()
          .describe("Only list import jobs of this destination type."),
      })
      .passthrough()
      .optional()
      .describe("Optional import job filter."),
  },
  {
    operationId: "DeleteConfigurationSet",
    summary: "Deletes a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
  },
  {
    operationId: "GetConfigurationSet",
    summary: "Gets information about a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
  },
  {
    operationId: "DeleteConfigurationSetEventDestination",
    summary: "Deletes an event destination of a configuration set.",
    pathFields: {
      ConfigurationSetName: P.ConfigurationSetName,
      EventDestinationName: P.EventDestinationName,
    },
  },
  {
    operationId: "UpdateConfigurationSetEventDestination",
    summary: "Updates an event destination of a configuration set.",
    pathFields: {
      ConfigurationSetName: P.ConfigurationSetName,
      EventDestinationName: P.EventDestinationName,
    },
    body: z
      .object({ EventDestination: z.record(z.unknown()).describe("The event destination.") })
      .passthrough()
      .describe("The event destination update."),
  },
  {
    operationId: "DeleteContact",
    summary: "Removes a contact from a contact list.",
    pathFields: { ContactListName: P.ContactListName, EmailAddress: P.EmailAddress },
  },
  {
    operationId: "GetContact",
    summary: "Returns one contact of a contact list.",
    pathFields: { ContactListName: P.ContactListName, EmailAddress: P.EmailAddress },
  },
  {
    operationId: "UpdateContact",
    summary: "Updates a contact's topic preferences.",
    pathFields: { ContactListName: P.ContactListName, EmailAddress: P.EmailAddress },
    body: z
      .object({
        TopicPreferences: z.array(z.record(z.unknown())).optional(),
        UnsubscribeAll: z.boolean().optional(),
        AttributesData: z.string().optional(),
      })
      .passthrough()
      .describe("The contact update."),
  },
  {
    operationId: "DeleteContactList",
    summary: "Deletes a contact list and all of its contacts.",
    pathFields: { ContactListName: P.ContactListName },
  },
  {
    operationId: "GetContactList",
    summary: "Returns contact list metadata.",
    pathFields: { ContactListName: P.ContactListName },
  },
  {
    operationId: "UpdateContactList",
    summary: "Replaces contact list metadata.",
    pathFields: { ContactListName: P.ContactListName },
    body: z
      .object({
        Topics: z.array(z.record(z.unknown())).optional(),
        Description: z.string().max(500).optional(),
      })
      .passthrough()
      .describe("The contact list update."),
  },
  {
    operationId: "DeleteCustomVerificationEmailTemplate",
    summary: "Deletes a custom verification email template.",
    pathFields: { TemplateName: P.TemplateName },
  },
  {
    operationId: "GetCustomVerificationEmailTemplate",
    summary: "Returns one custom verification email template.",
    pathFields: { TemplateName: P.TemplateName },
  },
  {
    operationId: "UpdateCustomVerificationEmailTemplate",
    summary: "Updates a custom verification email template.",
    pathFields: { TemplateName: P.TemplateName },
    body: z
      .object({
        FromEmailAddress: email("The address the verification email is sent from."),
        TemplateSubject: z.string().describe("The subject line of the email."),
        TemplateContent: z.string().describe("The content of the template."),
        SuccessRedirectionURL: z.string().describe("Redirect URL on successful verification."),
        FailureRedirectionURL: z.string().describe("Redirect URL on failed verification."),
      })
      .passthrough()
      .describe("The template update."),
  },
  {
    operationId: "DeleteDedicatedIpPool",
    summary: "Deletes a dedicated IP pool.",
    pathFields: { PoolName: P.PoolName },
  },
  {
    operationId: "GetDedicatedIpPool",
    summary: "Retrieves information about a dedicated IP pool.",
    pathFields: { PoolName: P.PoolName },
  },
  {
    operationId: "DeleteEmailIdentity",
    summary: "Deletes an email identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
  },
  {
    operationId: "GetEmailIdentity",
    summary: "Provides information about a specific identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
  },
  {
    operationId: "DeleteEmailTemplate",
    summary: "Deletes an email template.",
    pathFields: { TemplateName: P.TemplateName },
  },
  {
    operationId: "GetEmailTemplate",
    summary: "Displays the template object for the template you specify.",
    pathFields: { TemplateName: P.TemplateName },
  },
  {
    operationId: "UpdateEmailTemplate",
    summary: "Updates an email template.",
    pathFields: { TemplateName: P.TemplateName },
    body: z
      .object({
        TemplateContent: z.record(z.unknown()).describe("Subject, HTML and text parts."),
      })
      .passthrough()
      .describe("The template update."),
  },
  {
    operationId: "DeleteSuppressedDestination",
    summary: "Removes an email address from the account suppression list.",
    pathFields: { EmailAddress: P.EmailAddress },
  },
  {
    operationId: "GetSuppressedDestination",
    summary: "Retrieves one suppressed email address.",
    pathFields: { EmailAddress: P.EmailAddress },
  },
  {
    operationId: "GetAccount",
    summary: "Obtains the email-sending status and capabilities of the account.",
  },
  {
    operationId: "GetBlacklistReports",
    summary: "Retrieves the blacklists that the dedicated IP addresses appear on.",
    queryFields: {
      BlacklistItemNames: z
        .array(z.string())
        .min(1)
        .describe("The IP addresses to retrieve blacklist information about."),
    },
  },
  {
    operationId: "GetDedicatedIp",
    summary: "Gets information about one dedicated IP address.",
    pathFields: { IP: P.IP },
  },
  {
    operationId: "GetDedicatedIps",
    summary: "Lists the dedicated IP addresses of the account.",
    queryFields: {
      PoolName: optionalName("Only list addresses of this pool."),
      ...pagination,
    },
  },
  {
    operationId: "GetDeliverabilityDashboardOptions",
    summary: "Retrieves the status of the Deliverability dashboard.",
  },
  {
    operationId: "PutDeliverabilityDashboardOption",
    summary: "Enables or disables the Deliverability dashboard.",
    body: z
      .object({
        DashboardEnabled: z.boolean().describe("Whether the dashboard is enabled."),
        SubscribedDomains: z.array(z.record(z.unknown())).optional(),
      })
      .passthrough()
      .describe("The Deliverability dashboard option."),
  },
  {
    operationId: "GetDeliverabilityTestReport",
    summary: "Retrieves the results of a predictive inbox placement test.",
    pathFields: { ReportId: P.ReportId },
  },
  {
    operationId: "GetDomainDeliverabilityCampaign",
    summary: "Retrieves deliverability data for one campaign.",
    pathFields: { CampaignId: P.CampaignId },
  },
  {
    operationId: "GetDomainStatisticsReport",
    summary: "Retrieves inbox placement and engagement rates for a domain.",
    pathFields: { Domain: P.Domain },
    queryFields: {
      StartDate: timestamp("The first day of the report."),
      EndDate: timestamp("The last day of the report."),
    },
  },
  {
    operationId: "GetEmailIdentityPolicies",
    summary: "Returns the sending authorization policies of an identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
  },
  {
    operationId: "GetImportJob",
    summary: "Provides information about an import job.",
    pathFields: { JobId: P.JobId },
  },
  {
    operationId: "ListDeliverabilityTestReports",
    summary: "Lists the predictive inbox placement tests performed.",
    queryFields: { ...pagination },
  },
  {
    operationId: "ListDomainDeliverabilityCampaigns",
    summary: "Retrieves deliverability data for campaigns of a domain.",
    pathFields: { SubscribedDomain: P.SubscribedDomain },
    queryFields: {
      StartDate: timestamp("The first day of the range."),
      EndDate: timestamp("The last day of the range."),
      ...pagination,
    },
  },
  {
    operationId: "ListRecommendations",
    summary: "Lists the recommendations present in the account.",
    queryFields: {
      PageSize: z.string().optional().describe("Pagination limit."),
      NextToken: nextToken,
    },
    body: z
      .object({
        Filter: z.record(z.string()).optional().describe("Recommendation filter values."),
        NextToken: z.string().optional(),
        PageSize: z.number().int().min(1).max(100).optional(),
      })
      .passthrough()
      .describe("The recommendation listing request."),
  },
  {
    operationId: "ListSuppressedDestinations",
    summary: "Lists the email addresses on the account suppression list.",
    queryFields: {
      Reason: z
        .array(z.enum(["BOUNCE", "COMPLAINT"]))
        .optional()
        .describe("Only list addresses suppressed for these reasons."),
      StartDate: timestamp("Only list addresses added after this date.").optional(),
      EndDate: timestamp("Only list addresses added before this date.").optional(),
      ...pagination,
    },
  },
  {
    operationId: "PutSuppressedDestination",
    summary: "Adds an email address to the account suppression list.",
    body: z
      .object({
        EmailAddress: email("The address to suppress."),
        Reason: z.enum(["BOUNCE", "COMPLAINT"]).describe("Why the address is suppressed."),
      })
      .passthrough()
      .describe("The suppressed destination to add."),
  },
  {
    operationId: "ListTagsForResource",
    summary: "Retrieves the tags associated with a resource.",
    queryFields: { ResourceArn: arn("The ARN of the resource.") },
  },
  {
    operationId: "PutAccountDedicatedIpWarmupAttributes",
    summary: "Enables or disables automatic warm-up for dedicated IP addresses.",
    body: z
      .object({
        AutoWarmupEnabled: z.boolean().optional().describe("Whether auto warm-up is enabled."),
      })
      .passthrough()
      .describe("The warm-up attributes."),
  },
  {
    operationId: "PutAccountDetails",
    summary: "Updates the account details.",
    body: z
      .object({
        MailType: z.enum(["MARKETING", "TRANSACTIONAL"]).describe("The type of email you send."),
        WebsiteURL: z.string().min(1).max(1000).describe("The URL of your website."),
        ContactLanguage: z.enum(["EN", "JA"]).optional(),
        UseCaseDescription: z
          .string()
          .min(1)
          .max(5000)
          .describe("The types of email you plan to send."),
        AdditionalContactEmailAddresses: z.array(z.string()).min(1).max(4).optional(),
        ProductionAccessEnabled: z.boolean().optional(),
      })
      .passthrough()
      .describe("The account details."),
  },
  {
    operationId: "PutAccountSendingAttributes",
    summary: "Enables or disables the ability of the account to send email.",
    body: z
      .object({ SendingEnabled: z.boolean().optional().describe("Whether sending is enabled.") })
      .passthrough()
      .describe("The sending attributes."),
  },
  {
    operationId: "PutAccountSuppressionAttributes",
    summary: "Changes the account-level suppression list settings.",
    body: z
      .object({
        SuppressedReasons: z
          .array(z.enum(["BOUNCE", "COMPLAINT"]))
          .optional()
          .describe("Reasons that auto-suppress addresses."),
      })
      .passthrough()
      .describe("The suppression attributes."),
  },
  {
    operationId: "PutAccountVdmAttributes",
    summary: "Updates the account VDM attributes.",
    body: z
      .object({ VdmAttributes: z.record(z.unknown()).describe("The VDM attributes to apply.") })
      .passthrough()
      .describe("The VDM attributes."),
  },
  {
    operationId: "PutConfigurationSetDeliveryOptions",
    summary: "Associates a configuration set with a dedicated IP pool.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
    body: z
      .object({
        TlsPolicy: z.enum(["REQUIRE", "OPTIONAL"]).optional(),
        SendingPoolName: z.string().optional(),
      })
      .passthrough()
      .describe("The delivery options."),
  },
  {
    operationId: "PutConfigurationSetReputationOptions",
    summary: "Enables or disables reputation metrics for a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
    body: z
      .object({
        ReputationMetricsEnabled: z.boolean().optional().describe("Whether metrics are collected."),
      })
      .passthrough()
      .describe("The reputation options."),
  },
  {
    operationId: "PutConfigurationSetSendingOptions",
    summary: "Enables or disables email sending for a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
    body: z
      .object({ SendingEnabled: z.boolean().optional().describe("Whether sending is enabled.") })
      .passthrough()
      .describe("The sending options."),
  },
  {
    operationId: "PutConfigurationSetSuppressionOptions",
    summary: "Specifies the suppression list preferences of a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
    body: z
      .object({
        SuppressedReasons: z.array(z.enum(["BOUNCE", "COMPLAINT"])).optional(),
      })
      .passthrough()
      .describe("The suppression options."),
  },
  {
    operationId: "PutConfigurationSetTrackingOptions",
    summary: "Specifies a custom domain for open and click tracking.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
    body: z
      .object({ CustomRedirectDomain: z.string().optional().describe("The tracking domain.") })
      .passthrough()
      .describe("The tracking options."),
  },
  {
    operationId: "PutConfigurationSetVdmOptions",
    summary: "Specifies VDM preferences for a configuration set.",
    pathFields: { ConfigurationSetName: P.ConfigurationSetName },
    body: z
      .object({ VdmOptions: z.record(z.unknown()).optional().describe("The VDM options.") })
      .passthrough()
      .describe("The VDM options."),
  },
  {
    operationId: "PutDedicatedIpInPool",
    summary: "Moves a dedicated IP address to an existing dedicated IP pool.",
    pathFields: { IP: P.IP },
    body: z
      .object({ DestinationPoolName: name("The name of the destination pool.") })
      .passthrough()
      .describe("The pool assignment."),
  },
  {
    operationId: "PutDedicatedIpPoolScalingAttributes",
    summary: "Converts a dedicated IP pool to a different scaling mode.",
    pathFields: { PoolName: P.PoolName },
    body: z
      .object({ ScalingMode: z.enum(["STANDARD", "MANAGED"]).describe("The scaling mode.") })
      .passthrough()
      .describe("The scaling attributes."),
  },
  {
    operationId: "PutDedicatedIpWarmupAttributes",
    summary: "Updates the warm-up attributes of a dedicated IP address.",
    pathFields: { IP: P.IP },
    body: z
      .object({
        WarmupPercentage: z.number().int().min(0).max(100).describe("The warm-up percentage."),
      })
      .passthrough()
      .describe("The warm-up attributes."),
  },
  {
    operationId: "PutEmailIdentityConfigurationSetAttributes",
    summary: "Associates a configuration set with an email identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
    body: z
      .object({ ConfigurationSetName: z.string().optional() })
      .passthrough()
      .describe("The configuration set association."),
  },
  {
    operationId: "PutEmailIdentityDkimAttributes",
    summary: "Enables or disables DKIM authentication for an email identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
    body: z
      .object({ SigningEnabled: z.boolean().optional().describe("Whether DKIM signing is on.") })
      .passthrough()
      .describe("The DKIM attributes."),
  },
  {
    operationId: "PutEmailIdentityDkimSigningAttributes",
    summary: "Configures the DKIM authentication settings of a domain identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
    body: z
      .object({
        SigningAttributesOrigin: z
          .enum(["AWS_SES", "EXTERNAL"])
          .describe("Easy DKIM or Bring Your Own DKIM."),
        SigningAttributes: z.record(z.unknown()).optional(),
      })
      .passthrough()
      .describe("The DKIM signing attributes."),
  },
  {
    operationId: "PutEmailIdentityFeedbackAttributes",
    summary: "Enables or disables feedback forwarding for an identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
    body: z
      .object({
        EmailForwardingEnabled: z.boolean().optional().describe("Whether forwarding is enabled."),
      })
      .passthrough()
      .describe("The feedback attributes."),
  },
  {
    operationId: "PutEmailIdentityMailFromAttributes",
    summary: "Enables or disables the custom Mail-From domain of an identity.",
    pathFields: { EmailIdentity: P.EmailIdentity },
    body: z
      .object({
        MailFromDomain: z.string().optional().describe("The MAIL FROM domain."),
        BehaviorOnMxFailure: z.enum(["USE_DEFAULT_VALUE", "REJECT_MESSAGE"]).optional(),
      })
      .passthrough()
      .describe("The Mail-From attributes."),
  },
  {
    operationId: "SendBulkEmail",
    summary: "Composes an email message to multiple destinations.",
    body: z
      .object({
        FromEmailAddress: z.string().optional(),
        DefaultContent: z.record(z.unknown()).describe("The default content of each message."),
        BulkEmailEntries: z
          .array(z.record(z.unknown()))
          .min(1)
          .describe("The per-destination bulk email entries."),
        ConfigurationSetName: z.string().optional(),
      })
      .passthrough()
      .describe("The bulk email request."),
  },
  {
    operationId: "SendCustomVerificationEmail",
    summary: "Sends a customized verification email to an address.",
    body: z
      .object({
        EmailAddress: email("The email address to verify."),
        TemplateName: name("The name of the template."),
        ConfigurationSetName: z.string().optional(),
      })
      .passthrough()
      .describe("The verification email request."),
  },
  {
    operationId: "SendEmail",
    summary: "Sends an email message.",
    body: z
      .object({
        FromEmailAddress: z.string().optional(),
        Destination: z.record(z.unknown()).optional(),
        Content: z.record(z.unknown()).describe("The content of the email."),
        EmailTags: z.array(z.record(z.unknown())).optional(),
        ConfigurationSetName: z.string().optional(),
      })
      .passthrough()
      .describe("The email to send."),
  },
  {
    operationId: "TagResource",
    summary: "Adds one or more tags to a resource.",
    body: z
      .object({
        ResourceArn: arn("The ARN of the resource to tag."),
        Tags: z.array(z.record(z.unknown())).min(1).describe("The tags to add."),
      })
      .passthrough()
      .describe("The tags to add."),
  },
  {
    operationId: "TestRenderEmailTemplate",
    summary: "Renders a preview of the MIME content of an email template.",
    pathFields: { TemplateName: P.TemplateName },
    body: z
      .object({
        TemplateData: z
          .string()
          .max(262144)
          .describe("Values for the message variables of the template."),
      })
      .passthrough()
      .describe("The template render request."),
  },
  {
    operationId: "UntagResource",
    summary: "Removes one or more tags from a resource.",
    queryFields: {
      ResourceArn: arn("The ARN of the resource."),
      TagKeys: z.array(z.string()).min(1).describe("The tag keys to remove."),
    },
  },
];

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = TOOL_DEFS.map(buildTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: Record<string, unknown>,
  client?: SesClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
