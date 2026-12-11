/**
 * Semantic MCP server for the AWS Security Hub API (2018-10-26).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 *
 * Input is validated before any network call: the schema rejects unknown
 * envelope keys, and a shared refinement rejects prototype-polluting keys,
 * excessively deep nesting and oversized payloads, so a hostile argument can
 * never reach the transport or blow the stack. Validation errors are redacted
 * before they are thrown, so they can never echo a credential.
 */
import { z } from "zod";
import { SecurityHubClient, type JsonObject, type QueryValue } from "./client";
import { assertSafePayload, redactText } from "./guards";

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SecurityHubClient) => Promise<unknown>;
}

type Shape = Record<string, z.ZodTypeAny>;

interface OpDef {
  readonly name: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly pathParams?: Shape;
  readonly query?: Shape;
  readonly body?: z.ZodTypeAny;
}

let sharedClient: SecurityHubClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SecurityHubClient {
  if (sharedClient === null) {
    sharedClient = new SecurityHubClient();
  }
  return sharedClient;
}

const text = (description: string, max = 2048): z.ZodString =>
  z.string().min(1).max(max).describe(description);
const arn = (description: string): z.ZodString => text(description);
const accountIds = z
  .array(z.string().regex(/^\d{12}$/).describe("12-digit Amazon Web Services account ID."))
  .min(1)
  .max(500)
  .describe("Account identifiers to operate on.");
const nextToken = z
  .string()
  .min(1)
  .max(4096)
  .optional()
  .describe("Pagination token returned with the previous page of results.");
const maxResults = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results to return (1-100).");
const jsonBody = (description: string): z.ZodTypeAny =>
  z.record(z.unknown()).describe(description);
const bodyWith = (shape: Shape, description: string): z.ZodTypeAny =>
  z.object(shape).passthrough().describe(description);

const OP_DEFS: readonly OpDef[] = [
  {
    name: "AcceptAdministratorInvitation",
    method: "POST",
    path: "/administrator",
    description: "Accepts an invitation to become a member account of a Security Hub administrator account.",
    body: bodyWith(
      {
        AdministratorId: text("Account ID of the administrator that sent the invitation.", 12),
        InvitationId: text("Identifier of the invitation."),
      },
      "Administrator invitation to accept."
    ),
  },
  {
    name: "GetAdministratorAccount",
    method: "GET",
    path: "/administrator",
    description: "Returns details about the Security Hub administrator account for the current member account.",
  },
  {
    name: "AcceptInvitation",
    method: "POST",
    path: "/master",
    description: "Deprecated alias of AcceptAdministratorInvitation; accepts an invitation from a master account.",
    body: bodyWith(
      {
        MasterId: text("Account ID of the master account that sent the invitation.", 12),
        InvitationId: text("Identifier of the invitation."),
      },
      "Master account invitation to accept."
    ),
  },
  {
    name: "GetMasterAccount",
    method: "GET",
    path: "/master",
    description: "Deprecated alias of GetAdministratorAccount; returns the master account details.",
  },
  {
    name: "BatchDeleteAutomationRules",
    method: "POST",
    path: "/automationrules/delete",
    description: "Deletes one or more automation rules.",
    body: bodyWith(
      {
        AutomationRulesArns: z
          .array(arn("ARN of an automation rule."))
          .min(1)
          .max(100)
          .describe("Automation rule ARNs to delete."),
      },
      "Automation rules to delete."
    ),
  },
  {
    name: "BatchDisableStandards",
    method: "POST",
    path: "/standards/deregister",
    description: "Disables the standards specified by the provided subscription ARNs.",
    body: bodyWith(
      {
        StandardsSubscriptionArns: z
          .array(arn("ARN of a standards subscription."))
          .min(1)
          .max(25)
          .describe("Standards subscriptions to disable."),
      },
      "Standards subscriptions to disable."
    ),
  },
  {
    name: "BatchEnableStandards",
    method: "POST",
    path: "/standards/register",
    description: "Enables the standards specified by the provided standards ARNs.",
    body: bodyWith(
      {
        StandardsSubscriptionRequests: z
          .array(
            z
              .object({
                StandardsArn: arn("ARN of the standard to enable."),
                StandardsInput: z.record(z.string()).optional().describe("Key-value input for the standard."),
              })
              .passthrough()
              .describe("A standard to enable.")
          )
          .min(1)
          .max(25)
          .describe("Standards to enable."),
      },
      "Standards to enable."
    ),
  },
  {
    name: "BatchGetAutomationRules",
    method: "POST",
    path: "/automationrules/get",
    description: "Retrieves details for automation rules by ARN.",
    body: bodyWith(
      {
        AutomationRulesArns: z
          .array(arn("ARN of an automation rule."))
          .min(1)
          .max(100)
          .describe("Automation rule ARNs to fetch."),
      },
      "Automation rules to fetch."
    ),
  },
  {
    name: "BatchGetSecurityControls",
    method: "POST",
    path: "/securityControls/batchGet",
    description: "Provides details about a batch of security controls for the account and Region.",
    body: bodyWith(
      {
        SecurityControlIds: z
          .array(arn("Security control ID or ARN."))
          .min(1)
          .describe("Security control IDs or ARNs to describe."),
      },
      "Security controls to describe."
    ),
  },
  {
    name: "BatchGetStandardsControlAssociations",
    method: "POST",
    path: "/associations/batchGet",
    description: "Identifies whether each control is enabled or disabled in a standard.",
    body: bodyWith(
      {
        StandardsControlAssociationIds: z
          .array(
            z
              .object({
                SecurityControlId: arn("Security control ID or ARN."),
                StandardsArn: arn("ARN of the standard."),
              })
              .passthrough()
              .describe("A control and standard pair.")
          )
          .min(1)
          .describe("Control and standard pairs to inspect."),
      },
      "Associations to inspect."
    ),
  },
  {
    name: "BatchImportFindings",
    method: "POST",
    path: "/findings/import",
    description: "Imports findings generated by a finding provider into Security Hub.",
    body: bodyWith(
      {
        Findings: z
          .array(z.record(z.unknown()).describe("An ASFF finding."))
          .min(1)
          .max(100)
          .describe("Findings to import in Amazon Web Services Security Finding Format."),
      },
      "Findings to import."
    ),
  },
  {
    name: "BatchUpdateAutomationRules",
    method: "PATCH",
    path: "/automationrules/update",
    description: "Updates one or more automation rules by ARN.",
    body: bodyWith(
      {
        UpdateAutomationRulesRequestItems: z
          .array(
            z
              .object({ RuleArn: arn("ARN of the automation rule.") })
              .passthrough()
              .describe("An automation rule update.")
          )
          .min(1)
          .max(100)
          .describe("Automation rule updates."),
      },
      "Automation rule updates."
    ),
  },
  {
    name: "BatchUpdateFindings",
    method: "PATCH",
    path: "/findings/batchupdate",
    description: "Updates investigation fields of up to 100 findings at a time.",
    body: bodyWith(
      {
        FindingIdentifiers: z
          .array(
            z
              .object({
                Id: arn("Finding identifier."),
                ProductArn: arn("ARN of the finding provider."),
              })
              .passthrough()
              .describe("A finding identifier.")
          )
          .min(1)
          .describe("Findings to update."),
        Note: z
          .object({ Text: text("Note text."), UpdatedBy: text("Principal that updated the note.") })
          .passthrough()
          .optional()
          .describe("Updated note."),
        Severity: z.record(z.unknown()).optional().describe("Updated severity."),
        Confidence: z.number().int().min(0).max(100).optional().describe("Updated confidence."),
        Criticality: z.number().int().min(0).max(100).optional().describe("Updated criticality."),
        Types: z.array(text("Finding type.")).optional().describe("Updated finding types."),
        UserDefinedFields: z.record(z.string()).optional().describe("Updated user-defined fields."),
        VerificationState: z
          .enum(["UNKNOWN", "TRUE_POSITIVE", "FALSE_POSITIVE", "BENIGN_POSITIVE"])
          .optional()
          .describe("Updated verification state."),
        Workflow: z
          .object({ Status: z.enum(["NEW", "NOTIFIED", "RESOLVED", "SUPPRESSED"]).optional() })
          .passthrough()
          .optional()
          .describe("Updated workflow state."),
        RelatedFindings: z
          .array(z.record(z.unknown()))
          .optional()
          .describe("Related findings."),
      },
      "Finding updates."
    ),
  },
  {
    name: "BatchUpdateStandardsControlAssociations",
    method: "PATCH",
    path: "/associations",
    description: "Updates the enablement status of a control in a standard.",
    body: bodyWith(
      {
        StandardsControlAssociationUpdates: z
          .array(
            z
              .object({
                StandardsArn: arn("ARN of the standard."),
                SecurityControlId: arn("Security control ID or ARN."),
                AssociationStatus: z.enum(["ENABLED", "DISABLED"]).describe("Desired status."),
                UpdatedReason: text("Reason for the update.").optional(),
              })
              .passthrough()
              .describe("An association update.")
          )
          .min(1)
          .describe("Association updates."),
      },
      "Association updates."
    ),
  },
  {
    name: "CreateActionTarget",
    method: "POST",
    path: "/actionTargets",
    description: "Creates a custom action target in Security Hub.",
    body: bodyWith(
      {
        Name: text("Name of the custom action target.", 20),
        Description: text("Description of the custom action target."),
        Id: text("ID of the custom action target.", 20),
      },
      "Custom action target to create."
    ),
  },
  {
    name: "CreateAutomationRule",
    method: "POST",
    path: "/automationrules/create",
    description: "Creates an automation rule based on input parameters.",
    body: bodyWith(
      {
        RuleOrder: z.number().int().min(1).max(1000).describe("Order in which the rule is applied."),
        RuleName: text("Name of the rule."),
        Description: text("Description of the rule."),
        Criteria: z.record(z.unknown()).describe("Criteria that select findings."),
        Actions: z.array(z.record(z.unknown())).min(1).max(1).describe("Actions to apply."),
        RuleStatus: z.enum(["ENABLED", "DISABLED"]).optional().describe("Initial rule status."),
        IsTerminal: z.boolean().optional().describe("Whether the rule is terminal."),
        Tags: z.record(z.string()).optional().describe("Tags to label the rule."),
      },
      "Automation rule to create."
    ),
  },
  {
    name: "CreateFindingAggregator",
    method: "POST",
    path: "/findingAggregator/create",
    description: "Enables finding aggregation in the aggregation Region.",
    body: bodyWith(
      {
        RegionLinkingMode: text("Region linking mode."),
        Regions: z.array(text("Region name.")).optional().describe("Regions to link or exclude."),
      },
      "Finding aggregator to create."
    ),
  },
  {
    name: "CreateInsight",
    method: "POST",
    path: "/insights",
    description: "Creates a custom insight that consolidates related findings.",
    body: bodyWith(
      {
        Name: text("Name of the insight."),
        Filters: z.record(z.unknown()).describe("Filters applied to findings."),
        GroupByAttribute: text("Attribute used to group findings."),
      },
      "Insight to create."
    ),
  },
  {
    name: "CreateMembers",
    method: "POST",
    path: "/members",
    description: "Creates a member association between accounts and the administrator account.",
    body: bodyWith(
      {
        AccountDetails: z
          .array(
            z
              .object({
                AccountId: text("Account ID.", 12),
                Email: text("Account email address.").optional(),
              })
              .passthrough()
              .describe("An account to associate.")
          )
          .min(1)
          .describe("Accounts to associate."),
      },
      "Member accounts to create."
    ),
  },
  {
    name: "ListMembers",
    method: "GET",
    path: "/members",
    description: "Lists details about all member accounts of the administrator account.",
    query: {
      OnlyAssociated: z
        .boolean()
        .optional()
        .describe("When true, only member accounts with an ENABLED relationship are returned."),
      MaxResults: z.number().int().min(1).max(50).optional().describe("Maximum items to return."),
      NextToken: nextToken,
    },
  },
  {
    name: "DeclineInvitations",
    method: "POST",
    path: "/invitations/decline",
    description: "Declines invitations to become a member account.",
    body: bodyWith(
      { AccountIds: accountIds.describe("Prospective member account IDs to decline.") },
      "Invitations to decline."
    ),
  },
  {
    name: "DeleteActionTarget",
    method: "DELETE",
    path: "/actionTargets/{ActionTargetArn}",
    description: "Deletes a custom action target.",
    pathParams: { ActionTargetArn: arn("ARN of the custom action target.") },
  },
  {
    name: "UpdateActionTarget",
    method: "PATCH",
    path: "/actionTargets/{ActionTargetArn}",
    description: "Updates the name and description of a custom action target.",
    pathParams: { ActionTargetArn: arn("ARN of the custom action target.") },
    body: bodyWith(
      {
        Name: text("Updated name of the action target.", 20).optional(),
        Description: text("Updated description of the action target.").optional(),
      },
      "Action target update."
    ),
  },
  {
    name: "DeleteFindingAggregator",
    method: "DELETE",
    path: "/findingAggregator/delete/{FindingAggregatorArn}",
    description: "Deletes a finding aggregator, stopping finding aggregation.",
    pathParams: { FindingAggregatorArn: arn("ARN of the finding aggregator.") },
  },
  {
    name: "DeleteInsight",
    method: "DELETE",
    path: "/insights/{InsightArn}",
    description: "Deletes the insight specified by the insight ARN.",
    pathParams: { InsightArn: arn("ARN of the insight.") },
  },
  {
    name: "UpdateInsight",
    method: "PATCH",
    path: "/insights/{InsightArn}",
    description: "Updates the insight identified by the specified insight ARN.",
    pathParams: { InsightArn: arn("ARN of the insight.") },
    body: bodyWith(
      {
        Name: text("Updated name of the insight.").optional(),
        Filters: z.record(z.unknown()).optional().describe("Updated filters."),
        GroupByAttribute: text("Updated grouping attribute.").optional(),
      },
      "Insight update."
    ),
  },
  {
    name: "DeleteInvitations",
    method: "POST",
    path: "/invitations/delete",
    description: "Deletes invitations received by the account to become a member account.",
    body: bodyWith(
      { AccountIds: accountIds.describe("Member account IDs whose invitations are deleted.") },
      "Invitations to delete."
    ),
  },
  {
    name: "DeleteMembers",
    method: "POST",
    path: "/members/delete",
    description: "Deletes the specified member accounts from Security Hub.",
    body: bodyWith(
      { AccountIds: accountIds.describe("Member account IDs to delete.") },
      "Member accounts to delete."
    ),
  },
  {
    name: "DescribeActionTargets",
    method: "POST",
    path: "/actionTargets/get",
    description: "Returns the custom action targets in the account.",
    query: {
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    },
    body: bodyWith(
      {
        ActionTargetArns: z
          .array(arn("ARN of a custom action target."))
          .optional()
          .describe("Action target ARNs to retrieve."),
        NextToken: z.string().optional().describe("Pagination token."),
        MaxResults: z.number().int().min(1).max(100).optional().describe("Maximum results."),
      },
      "Action targets to describe."
    ),
  },
  {
    name: "DescribeHub",
    method: "GET",
    path: "/accounts",
    description: "Returns details about the Hub resource in the account.",
    query: { HubArn: arn("ARN of the Hub resource.").optional() },
  },
  {
    name: "DisableSecurityHub",
    method: "DELETE",
    path: "/accounts",
    description: "Disables Security Hub in the current Region.",
  },
  {
    name: "EnableSecurityHub",
    method: "POST",
    path: "/accounts",
    description: "Enables Security Hub in the current Region.",
    body: bodyWith(
      {
        Tags: z.record(z.string()).optional().describe("Tags to add to the hub resource."),
        EnableDefaultStandards: z
          .boolean()
          .optional()
          .describe("Whether to enable the automatically enabled standards."),
        ControlFindingGenerator: z
          .enum(["STANDARD_CONTROL", "SECURITY_CONTROL"])
          .optional()
          .describe("Consolidated control finding mode."),
      },
      "Security Hub enablement options."
    ),
  },
  {
    name: "UpdateSecurityHubConfiguration",
    method: "PATCH",
    path: "/accounts",
    description: "Updates configuration options for Security Hub.",
    body: bodyWith(
      {
        AutoEnableControls: z.boolean().optional().describe("Whether to enable new controls automatically."),
        ControlFindingGenerator: z
          .enum(["STANDARD_CONTROL", "SECURITY_CONTROL"])
          .optional()
          .describe("Consolidated control finding mode."),
      },
      "Configuration update."
    ),
  },
  {
    name: "DescribeOrganizationConfiguration",
    method: "GET",
    path: "/organization/configuration",
    description: "Returns the Organizations configuration for Security Hub.",
  },
  {
    name: "UpdateOrganizationConfiguration",
    method: "POST",
    path: "/organization/configuration",
    description: "Updates the Organizations configuration for Security Hub.",
    body: bodyWith(
      {
        AutoEnable: z.boolean().describe("Whether to auto-enable Security Hub for new accounts."),
        AutoEnableStandards: z
          .enum(["NONE", "DEFAULT"])
          .optional()
          .describe("Whether to auto-enable default standards for new accounts."),
      },
      "Organizations configuration update."
    ),
  },
  {
    name: "DescribeProducts",
    method: "GET",
    path: "/products",
    description: "Returns information about product integrations in Security Hub.",
    query: {
      NextToken: nextToken,
      MaxResults: maxResults,
      ProductArn: arn("ARN of the integration to return.").optional(),
    },
  },
  {
    name: "DescribeStandards",
    method: "GET",
    path: "/standards",
    description: "Returns the list of available standards.",
    query: { NextToken: nextToken, MaxResults: maxResults },
  },
  {
    name: "DescribeStandardsControls",
    method: "GET",
    path: "/standards/controls/{StandardsSubscriptionArn}",
    description: "Returns the security controls of a standards subscription.",
    pathParams: { StandardsSubscriptionArn: arn("ARN of the standards subscription.") },
    query: { NextToken: nextToken, MaxResults: maxResults },
  },
  {
    name: "DisableImportFindingsForProduct",
    method: "DELETE",
    path: "/productSubscriptions/{ProductSubscriptionArn}",
    description: "Disables the integration of a product with Security Hub.",
    pathParams: { ProductSubscriptionArn: arn("ARN of the product subscription.") },
  },
  {
    name: "DisableOrganizationAdminAccount",
    method: "POST",
    path: "/organization/admin/disable",
    description: "Disables a Security Hub administrator account.",
    body: bodyWith(
      { AdminAccountId: text("Administrator account ID.", 12) },
      "Administrator account to disable."
    ),
  },
  {
    name: "DisassociateFromAdministratorAccount",
    method: "POST",
    path: "/administrator/disassociate",
    description: "Disassociates the member account from its administrator account.",
  },
  {
    name: "DisassociateFromMasterAccount",
    method: "POST",
    path: "/master/disassociate",
    description: "Deprecated alias of DisassociateFromAdministratorAccount.",
  },
  {
    name: "DisassociateMembers",
    method: "POST",
    path: "/members/disassociate",
    description: "Disassociates member accounts from the administrator account.",
    body: bodyWith(
      { AccountIds: accountIds.describe("Member account IDs to disassociate.") },
      "Member accounts to disassociate."
    ),
  },
  {
    name: "EnableImportFindingsForProduct",
    method: "POST",
    path: "/productSubscriptions",
    description: "Enables the integration of a partner product with Security Hub.",
    body: bodyWith({ ProductArn: arn("ARN of the product.") }, "Product to enable."),
  },
  {
    name: "ListEnabledProductsForImport",
    method: "GET",
    path: "/productSubscriptions",
    description: "Lists the findings-generating products the account is subscribed to.",
    query: { NextToken: nextToken, MaxResults: maxResults },
  },
  {
    name: "EnableOrganizationAdminAccount",
    method: "POST",
    path: "/organization/admin/enable",
    description: "Designates the Security Hub administrator account for an organization.",
    body: bodyWith(
      { AdminAccountId: text("Administrator account ID.", 12) },
      "Administrator account to enable."
    ),
  },
  {
    name: "GetEnabledStandards",
    method: "POST",
    path: "/standards/get",
    description: "Returns the standards that are currently enabled.",
    query: {
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    },
    body: bodyWith(
      {
        StandardsSubscriptionArns: z
          .array(arn("ARN of a standards subscription."))
          .min(1)
          .max(25)
          .optional()
          .describe("Standards subscriptions to retrieve."),
        NextToken: z.string().optional().describe("Pagination token."),
        MaxResults: z.number().int().min(1).max(100).optional().describe("Maximum results."),
      },
      "Enabled standards query."
    ),
  },
  {
    name: "GetFindingAggregator",
    method: "GET",
    path: "/findingAggregator/get/{FindingAggregatorArn}",
    description: "Returns the current finding aggregation configuration.",
    pathParams: { FindingAggregatorArn: arn("ARN of the finding aggregator.") },
  },
  {
    name: "GetFindingHistory",
    method: "POST",
    path: "/findingHistory/get",
    description: "Returns history for a finding from the last 90 days.",
    query: {
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    },
    body: bodyWith(
      {
        FindingIdentifier: z
          .object({
            Id: arn("Finding identifier."),
            ProductArn: arn("ARN of the finding provider."),
          })
          .passthrough()
          .describe("Finding to look up."),
        StartTime: z.string().optional().describe("Start of the history window."),
        EndTime: z.string().optional().describe("End of the history window."),
        NextToken: z.string().optional().describe("Pagination token."),
        MaxResults: z.number().int().min(1).max(100).optional().describe("Maximum results."),
      },
      "Finding history query."
    ),
  },
  {
    name: "GetFindings",
    method: "POST",
    path: "/findings",
    description: "Returns findings that match the specified criteria.",
    query: {
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    },
    body: bodyWith(
      {
        Filters: z.record(z.unknown()).optional().describe("Finding filters."),
        SortCriteria: z.array(z.record(z.unknown())).optional().describe("Sort criteria."),
        NextToken: z.string().optional().describe("Pagination token."),
        MaxResults: z.number().int().min(1).max(100).optional().describe("Maximum findings."),
      },
      "Findings query."
    ),
  },
  {
    name: "UpdateFindings",
    method: "PATCH",
    path: "/findings",
    description: "Deprecated; updates the note and record state of matching findings.",
    body: bodyWith(
      {
        Filters: z.record(z.unknown()).describe("Filters selecting findings to update."),
        Note: z
          .object({ Text: text("Note text."), UpdatedBy: text("Principal that updated the note.") })
          .passthrough()
          .optional()
          .describe("Updated note."),
        RecordState: z.enum(["ACTIVE", "ARCHIVED"]).optional().describe("Updated record state."),
      },
      "Findings update."
    ),
  },
  {
    name: "GetInsightResults",
    method: "GET",
    path: "/insights/results/{InsightArn}",
    description: "Lists the results of the insight specified by the insight ARN.",
    pathParams: { InsightArn: arn("ARN of the insight.") },
  },
  {
    name: "GetInsights",
    method: "POST",
    path: "/insights/get",
    description: "Lists and describes insights for the specified insight ARNs.",
    query: {
      MaxResults: z.string().optional().describe("Pagination limit."),
      NextToken: z.string().optional().describe("Pagination token."),
    },
    body: bodyWith(
      {
        InsightArns: z.array(arn("ARN of an insight.")).optional().describe("Insights to describe."),
        NextToken: z.string().optional().describe("Pagination token."),
        MaxResults: z.number().int().min(1).max(100).optional().describe("Maximum results."),
      },
      "Insights query."
    ),
  },
  {
    name: "GetInvitationsCount",
    method: "GET",
    path: "/invitations/count",
    description: "Returns the count of membership invitations sent to this account.",
  },
  {
    name: "GetMembers",
    method: "POST",
    path: "/members/get",
    description: "Returns details for the specified member accounts.",
    body: bodyWith(
      { AccountIds: accountIds.describe("Member account IDs to describe.") },
      "Member accounts to describe."
    ),
  },
  {
    name: "InviteMembers",
    method: "POST",
    path: "/members/invite",
    description: "Invites accounts to become members of the administrator account.",
    body: bodyWith(
      { AccountIds: accountIds.describe("Account IDs to invite.") },
      "Accounts to invite."
    ),
  },
  {
    name: "ListAutomationRules",
    method: "GET",
    path: "/automationrules/list",
    description: "Lists automation rules and their metadata.",
    query: {
      NextToken: nextToken,
      MaxResults: z.number().int().min(1).max(100).optional().describe("Maximum rules to return."),
    },
  },
  {
    name: "ListFindingAggregators",
    method: "GET",
    path: "/findingAggregator/list",
    description: "Lists finding aggregators for the account.",
    query: { NextToken: nextToken, MaxResults: maxResults },
  },
  {
    name: "ListInvitations",
    method: "GET",
    path: "/invitations",
    description: "Lists membership invitations sent to the account.",
    query: {
      MaxResults: z.number().int().min(1).max(50).optional().describe("Maximum items to return."),
      NextToken: nextToken,
    },
  },
  {
    name: "ListOrganizationAdminAccounts",
    method: "GET",
    path: "/organization/admin",
    description: "Lists the Security Hub administrator accounts of the organization.",
    query: {
      MaxResults: z.number().int().min(1).max(10).optional().describe("Maximum items to return."),
      NextToken: nextToken,
    },
  },
  {
    name: "ListSecurityControlDefinitions",
    method: "GET",
    path: "/securityControls/definitions",
    description: "Lists the security controls that apply to a specified standard.",
    query: {
      StandardsArn: arn("ARN of the standard.").optional(),
      NextToken: nextToken,
      MaxResults: maxResults,
    },
  },
  {
    name: "ListStandardsControlAssociations",
    method: "GET",
    path: "/associations#SecurityControlId",
    description: "Specifies whether a control is enabled in each enabled standard.",
    query: {
      SecurityControlId: arn("Security control ID or ARN."),
      NextToken: nextToken,
      MaxResults: maxResults,
    },
  },
  {
    name: "ListTagsForResource",
    method: "GET",
    path: "/tags/{ResourceArn}",
    description: "Returns the tags associated with a resource.",
    pathParams: { ResourceArn: arn("ARN of the resource.") },
  },
  {
    name: "TagResource",
    method: "POST",
    path: "/tags/{ResourceArn}",
    description: "Adds one or more tags to a resource.",
    pathParams: { ResourceArn: arn("ARN of the resource.") },
    body: bodyWith(
      { Tags: z.record(z.string()).describe("Tags to add (up to 50).") },
      "Tags to apply."
    ),
  },
  {
    name: "UntagResource",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    description: "Removes one or more tags from a resource.",
    pathParams: { ResourceArn: arn("ARN of the resource.") },
    query: {
      tagKeys: z
        .array(z.string().min(1).max(256))
        .min(1)
        .max(50)
        .describe("Tag keys to remove (up to 50)."),
    },
  },
  {
    name: "UpdateFindingAggregator",
    method: "PATCH",
    path: "/findingAggregator/update",
    description: "Updates the finding aggregation configuration.",
    body: bodyWith(
      {
        FindingAggregatorArn: arn("ARN of the finding aggregator."),
        RegionLinkingMode: text("Region linking mode."),
        Regions: z.array(text("Region name.")).optional().describe("Regions to link or exclude."),
      },
      "Finding aggregator update."
    ),
  },
  {
    name: "UpdateStandardsControl",
    method: "PATCH",
    path: "/standards/control/{StandardsControlArn}",
    description: "Enables or disables an individual standards control.",
    pathParams: { StandardsControlArn: arn("ARN of the standards control.") },
    body: bodyWith(
      {
        ControlStatus: z.enum(["ENABLED", "DISABLED"]).optional().describe("Updated control status."),
        DisabledReason: text("Reason for disabling the control.").optional(),
      },
      "Standards control update."
    ),
  },
];

/**
 * Builds one MCP tool from its operation definition.
 *
 * The generated schema refuses unknown envelope keys, and every parsed input is
 * additionally checked by {@link assertSafePayload} so hostile keys, cycles,
 * oversized payloads and deep nesting fail validation instead of the transport.
 */
function defineTool(def: OpDef): McpTool {
  const envelope = z.object({
    ...(def.pathParams ?? {}),
    ...(def.query ?? {}),
    ...(def.body === undefined ? {} : { body: def.body.optional() }),
  });
  const schema = envelope.strict().superRefine((value, ctx) => {
    try {
      assertSafePayload(value);
    } catch (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error instanceof Error ? error.message : "unsafe payload",
      });
    }
  });
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    inputSchema: schema,
    handler: async (input: unknown, client?: SecurityHubClient): Promise<unknown> => {
      const parsed = schema.safeParse(input);
      if (!parsed.success) {
        const details = parsed.error.issues
          .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
          .join("; ");
        throw new Error(redactText(`Invalid input for MCP tool ${def.name}: ${details}`));
      }
      const values = parsed.data as Record<string, unknown>;
      const pathParams: Record<string, string> = {};
      for (const key of Object.keys(def.pathParams ?? {})) {
        pathParams[key] = String(values[key]);
      }
      const query: Record<string, QueryValue> = {};
      for (const key of Object.keys(def.query ?? {})) {
        const value = values[key];
        if (value !== undefined) {
          query[key] = value as QueryValue;
        }
      }
      const body = def.body === undefined ? undefined : (values.body as JsonObject | undefined);
      return (client ?? getSharedClient()).call(def.name, { pathParams, query, body });
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OP_DEFS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: SecurityHubClient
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
