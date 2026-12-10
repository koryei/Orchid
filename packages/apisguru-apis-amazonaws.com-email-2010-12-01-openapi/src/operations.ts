/**
 * Operation table for the Amazon SES API (2010-12-01).
 *
 * One entry per OpenAPI path item. Every SES path is `/#Action=<Action>`, and
 * each path item declares both a GET and a POST variant of the operation, so
 * `methods` lists every verb the specification defines for the action.
 */
export interface SesOperation {
  readonly action: string;
  readonly methods: readonly string[];
  readonly parameters: readonly string[];
  readonly required: readonly string[];
}

/** Canonical SES path for an action name. */
export function actionPath(action: string): string {
  return `/#Action=${action}`;
}

export const OPERATIONS: readonly SesOperation[] = [
  {
    action: "CloneReceiptRuleSet",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName", "OriginalRuleSetName"],
    required: ["RuleSetName", "OriginalRuleSetName"],
  },
  {
    action: "CreateConfigurationSet",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSet"],
    required: ["ConfigurationSet"],
  },
  {
    action: "CreateConfigurationSetEventDestination",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "EventDestination"],
    required: ["ConfigurationSetName", "EventDestination"],
  },
  {
    action: "CreateConfigurationSetTrackingOptions",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "TrackingOptions"],
    required: ["ConfigurationSetName", "TrackingOptions"],
  },
  {
    action: "CreateCustomVerificationEmailTemplate",
    methods: ["GET", "POST"],
    parameters: ["TemplateName", "FromEmailAddress", "TemplateSubject", "TemplateContent", "SuccessRedirectionURL", "FailureRedirectionURL"],
    required: ["TemplateName", "FromEmailAddress", "TemplateSubject", "TemplateContent", "SuccessRedirectionURL", "FailureRedirectionURL"],
  },
  {
    action: "CreateReceiptFilter",
    methods: ["GET", "POST"],
    parameters: ["Filter"],
    required: ["Filter"],
  },
  {
    action: "CreateReceiptRule",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName", "After", "Rule"],
    required: ["RuleSetName", "Rule"],
  },
  {
    action: "CreateReceiptRuleSet",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName"],
    required: ["RuleSetName"],
  },
  {
    action: "CreateTemplate",
    methods: ["GET", "POST"],
    parameters: ["Template"],
    required: ["Template"],
  },
  {
    action: "DeleteConfigurationSet",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName"],
    required: ["ConfigurationSetName"],
  },
  {
    action: "DeleteConfigurationSetEventDestination",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "EventDestinationName"],
    required: ["ConfigurationSetName", "EventDestinationName"],
  },
  {
    action: "DeleteConfigurationSetTrackingOptions",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName"],
    required: ["ConfigurationSetName"],
  },
  {
    action: "DeleteCustomVerificationEmailTemplate",
    methods: ["GET", "POST"],
    parameters: ["TemplateName"],
    required: ["TemplateName"],
  },
  {
    action: "DeleteIdentity",
    methods: ["GET", "POST"],
    parameters: ["Identity"],
    required: ["Identity"],
  },
  {
    action: "DeleteIdentityPolicy",
    methods: ["GET", "POST"],
    parameters: ["Identity", "PolicyName"],
    required: ["Identity", "PolicyName"],
  },
  {
    action: "DeleteReceiptFilter",
    methods: ["GET", "POST"],
    parameters: ["FilterName"],
    required: ["FilterName"],
  },
  {
    action: "DeleteReceiptRule",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName", "RuleName"],
    required: ["RuleSetName", "RuleName"],
  },
  {
    action: "DeleteReceiptRuleSet",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName"],
    required: ["RuleSetName"],
  },
  {
    action: "DeleteTemplate",
    methods: ["GET", "POST"],
    parameters: ["TemplateName"],
    required: ["TemplateName"],
  },
  {
    action: "DeleteVerifiedEmailAddress",
    methods: ["GET", "POST"],
    parameters: ["EmailAddress"],
    required: ["EmailAddress"],
  },
  {
    action: "DescribeActiveReceiptRuleSet",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "DescribeConfigurationSet",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "ConfigurationSetAttributeNames"],
    required: ["ConfigurationSetName"],
  },
  {
    action: "DescribeReceiptRule",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName", "RuleName"],
    required: ["RuleSetName", "RuleName"],
  },
  {
    action: "DescribeReceiptRuleSet",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName"],
    required: ["RuleSetName"],
  },
  {
    action: "GetAccountSendingEnabled",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "GetCustomVerificationEmailTemplate",
    methods: ["GET", "POST"],
    parameters: ["TemplateName"],
    required: ["TemplateName"],
  },
  {
    action: "GetIdentityDkimAttributes",
    methods: ["GET", "POST"],
    parameters: ["Identities"],
    required: ["Identities"],
  },
  {
    action: "GetIdentityMailFromDomainAttributes",
    methods: ["GET", "POST"],
    parameters: ["Identities"],
    required: ["Identities"],
  },
  {
    action: "GetIdentityNotificationAttributes",
    methods: ["GET", "POST"],
    parameters: ["Identities"],
    required: ["Identities"],
  },
  {
    action: "GetIdentityPolicies",
    methods: ["GET", "POST"],
    parameters: ["Identity", "PolicyNames"],
    required: ["Identity", "PolicyNames"],
  },
  {
    action: "GetIdentityVerificationAttributes",
    methods: ["GET", "POST"],
    parameters: ["Identities"],
    required: ["Identities"],
  },
  {
    action: "GetSendQuota",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "GetSendStatistics",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "GetTemplate",
    methods: ["GET", "POST"],
    parameters: ["TemplateName"],
    required: ["TemplateName"],
  },
  {
    action: "ListConfigurationSets",
    methods: ["GET", "POST"],
    parameters: ["NextToken", "MaxItems"],
    required: [],
  },
  {
    action: "ListCustomVerificationEmailTemplates",
    methods: ["GET", "POST"],
    parameters: ["NextToken", "MaxResults"],
    required: [],
  },
  {
    action: "ListIdentities",
    methods: ["GET", "POST"],
    parameters: ["IdentityType", "NextToken", "MaxItems"],
    required: [],
  },
  {
    action: "ListIdentityPolicies",
    methods: ["GET", "POST"],
    parameters: ["Identity"],
    required: ["Identity"],
  },
  {
    action: "ListReceiptFilters",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "ListReceiptRuleSets",
    methods: ["GET", "POST"],
    parameters: ["NextToken"],
    required: [],
  },
  {
    action: "ListTemplates",
    methods: ["GET", "POST"],
    parameters: ["NextToken", "MaxItems"],
    required: [],
  },
  {
    action: "ListVerifiedEmailAddresses",
    methods: ["GET", "POST"],
    parameters: [],
    required: [],
  },
  {
    action: "PutConfigurationSetDeliveryOptions",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "DeliveryOptions"],
    required: ["ConfigurationSetName"],
  },
  {
    action: "PutIdentityPolicy",
    methods: ["GET", "POST"],
    parameters: ["Identity", "PolicyName", "Policy"],
    required: ["Identity", "PolicyName", "Policy"],
  },
  {
    action: "ReorderReceiptRuleSet",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName", "RuleNames"],
    required: ["RuleSetName", "RuleNames"],
  },
  {
    action: "SendBounce",
    methods: ["GET", "POST"],
    parameters: ["OriginalMessageId", "BounceSender", "Explanation", "MessageDsn", "BouncedRecipientInfoList", "BounceSenderArn"],
    required: ["OriginalMessageId", "BounceSender", "BouncedRecipientInfoList"],
  },
  {
    action: "SendBulkTemplatedEmail",
    methods: ["GET", "POST"],
    parameters: ["Source", "SourceArn", "ReplyToAddresses", "ReturnPath", "ReturnPathArn", "ConfigurationSetName", "DefaultTags", "Template", "TemplateArn", "DefaultTemplateData", "Destinations"],
    required: ["Source", "Template", "Destinations"],
  },
  {
    action: "SendCustomVerificationEmail",
    methods: ["GET", "POST"],
    parameters: ["EmailAddress", "TemplateName", "ConfigurationSetName"],
    required: ["EmailAddress", "TemplateName"],
  },
  {
    action: "SendEmail",
    methods: ["GET", "POST"],
    parameters: ["Source", "Destination", "Message", "ReplyToAddresses", "ReturnPath", "SourceArn", "ReturnPathArn", "Tags", "ConfigurationSetName"],
    required: ["Source", "Destination", "Message"],
  },
  {
    action: "SendRawEmail",
    methods: ["GET", "POST"],
    parameters: ["Source", "Destinations", "RawMessage", "FromArn", "SourceArn", "ReturnPathArn", "Tags", "ConfigurationSetName"],
    required: ["RawMessage"],
  },
  {
    action: "SendTemplatedEmail",
    methods: ["GET", "POST"],
    parameters: ["Source", "Destination", "ReplyToAddresses", "ReturnPath", "SourceArn", "ReturnPathArn", "Tags", "ConfigurationSetName", "Template", "TemplateArn", "TemplateData"],
    required: ["Source", "Destination", "Template", "TemplateData"],
  },
  {
    action: "SetActiveReceiptRuleSet",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName"],
    required: [],
  },
  {
    action: "SetIdentityDkimEnabled",
    methods: ["GET", "POST"],
    parameters: ["Identity", "DkimEnabled"],
    required: ["Identity", "DkimEnabled"],
  },
  {
    action: "SetIdentityFeedbackForwardingEnabled",
    methods: ["GET", "POST"],
    parameters: ["Identity", "ForwardingEnabled"],
    required: ["Identity", "ForwardingEnabled"],
  },
  {
    action: "SetIdentityHeadersInNotificationsEnabled",
    methods: ["GET", "POST"],
    parameters: ["Identity", "NotificationType", "Enabled"],
    required: ["Identity", "NotificationType", "Enabled"],
  },
  {
    action: "SetIdentityMailFromDomain",
    methods: ["GET", "POST"],
    parameters: ["Identity", "MailFromDomain", "BehaviorOnMXFailure"],
    required: ["Identity"],
  },
  {
    action: "SetIdentityNotificationTopic",
    methods: ["GET", "POST"],
    parameters: ["Identity", "NotificationType", "SnsTopic"],
    required: ["Identity", "NotificationType"],
  },
  {
    action: "SetReceiptRulePosition",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName", "RuleName", "After"],
    required: ["RuleSetName", "RuleName"],
  },
  {
    action: "TestRenderTemplate",
    methods: ["GET", "POST"],
    parameters: ["TemplateName", "TemplateData"],
    required: ["TemplateName", "TemplateData"],
  },
  {
    action: "UpdateAccountSendingEnabled",
    methods: ["GET", "POST"],
    parameters: ["Enabled"],
    required: [],
  },
  {
    action: "UpdateConfigurationSetEventDestination",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "EventDestination"],
    required: ["ConfigurationSetName", "EventDestination"],
  },
  {
    action: "UpdateConfigurationSetReputationMetricsEnabled",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "Enabled"],
    required: ["ConfigurationSetName", "Enabled"],
  },
  {
    action: "UpdateConfigurationSetSendingEnabled",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "Enabled"],
    required: ["ConfigurationSetName", "Enabled"],
  },
  {
    action: "UpdateConfigurationSetTrackingOptions",
    methods: ["GET", "POST"],
    parameters: ["ConfigurationSetName", "TrackingOptions"],
    required: ["ConfigurationSetName", "TrackingOptions"],
  },
  {
    action: "UpdateCustomVerificationEmailTemplate",
    methods: ["GET", "POST"],
    parameters: ["TemplateName", "FromEmailAddress", "TemplateSubject", "TemplateContent", "SuccessRedirectionURL", "FailureRedirectionURL"],
    required: ["TemplateName"],
  },
  {
    action: "UpdateReceiptRule",
    methods: ["GET", "POST"],
    parameters: ["RuleSetName", "Rule"],
    required: ["RuleSetName", "Rule"],
  },
  {
    action: "UpdateTemplate",
    methods: ["GET", "POST"],
    parameters: ["Template"],
    required: ["Template"],
  },
  {
    action: "VerifyDomainDkim",
    methods: ["GET", "POST"],
    parameters: ["Domain"],
    required: ["Domain"],
  },
  {
    action: "VerifyDomainIdentity",
    methods: ["GET", "POST"],
    parameters: ["Domain"],
    required: ["Domain"],
  },
  {
    action: "VerifyEmailAddress",
    methods: ["GET", "POST"],
    parameters: ["EmailAddress"],
    required: ["EmailAddress"],
  },
  {
    action: "VerifyEmailIdentity",
    methods: ["GET", "POST"],
    parameters: ["EmailAddress"],
    required: ["EmailAddress"],
  },
];

/** Union of every action name declared by the specification. */
export type SesAction = (typeof OPERATIONS)[number]["action"];

const BY_ACTION: ReadonlyMap<string, SesOperation> = new Map(
  OPERATIONS.map((op) => [op.action, op])
);

/** Looks up the operation metadata for an action name. */
export function findOperation(action: string): SesOperation | undefined {
  return BY_ACTION.get(action);
}
