/**
 * Semantic MCP server for the Amazon Simple Email Service API (2010-12-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool per HTTP verb with a
 * strict Zod input schema and an executable handler wired to the
 * zero-dependency SDK client.
 */
import { z } from "zod";
import { type JsonObject, type QueryParams, SesClient } from "./client";
import { OPERATIONS, actionPath } from "./operations";
import { PARAMETER_ENUMS, PARAMETER_TYPES } from "./parameters";

const emailSchema = z
  .string()
  .min(1)
  .max(320)
  .describe("Email address, for example user@example.com.");

const identitySchema = z
  .string()
  .min(1)
  .max(320)
  .describe("Verified identity: an email address, a domain, or an identity ARN.");

const ruleSetNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Receipt rule set name: ASCII letters, digits, underscores or dashes.");

const ruleNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Receipt rule name: ASCII letters, digits, underscores or dashes.");

const templateNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Email template name.");

const configurationSetNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Configuration set name.");

const policyNameSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Sending authorization policy name.");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Opaque pagination token returned by a previous truncated response.");

const notificationTypeSchema = z
  .enum(["Bounce", "Complaint", "Delivery"])
  .describe("Notification type published to the Amazon SNS topic.");

const identityTypeSchema = z
  .enum(["EmailAddress", "Domain"])
  .describe("Restrict the listing to email addresses or to domains.");

const behaviorOnMxFailureSchema = z
  .enum(["UseDefaultValue", "RejectMessage"])
  .describe("Action taken when the custom MAIL FROM domain MX record cannot be read.");

const destinationSchema = z
  .object({
    ToAddresses: z.array(emailSchema).optional().describe("Recipients on the To: line."),
    CcAddresses: z.array(emailSchema).optional().describe("Recipients on the CC: line."),
    BccAddresses: z.array(emailSchema).optional().describe("Recipients on the BCC: line."),
  })
  .describe("Destination of a message, composed of To:, CC: and BCC: fields.");

const contentSchema = z
  .object({
    Data: z.string().describe("Content of the message part."),
    Charset: z.string().optional().describe("Character set of the content."),
  })
  .describe("Content of a message part.");

const bodySchema = z
  .object({
    Text: contentSchema.optional().describe("Text-only body."),
    Html: contentSchema.optional().describe("HTML body."),
  })
  .describe("Body of the message.");

const messageSchema = z
  .object({
    Subject: contentSchema.describe("Subject line of the message."),
    Body: bodySchema.describe("Body of the message."),
  })
  .describe("Message to be sent, composed of a subject and a body.");

const messageTagSchema = z
  .object({
    Name: z.string().min(1).describe("Tag name."),
    Value: z.string().min(1).describe("Tag value."),
  })
  .describe("Name/value pair applied to a sent message.");

const bulkDestinationSchema = z
  .object({
    Destination: destinationSchema.describe("Recipients for this destination."),
    ReplacementTags: z
      .array(messageTagSchema)
      .optional()
      .describe("Replacement tags for this destination."),
    ReplacementTemplateData: z
      .string()
      .optional()
      .describe("Replacement template data as a JSON string."),
  })
  .describe("One destination of a bulk templated email.");

const rawMessageSchema = z
  .object({
    Data: z.string().min(1).describe("Raw MIME message, base64-encoded when sent over HTTPS."),
  })
  .describe("Raw data of the message.");

const receiptFilterSchema = z
  .object({
    Name: z.string().min(1).max(64).describe("Name of the IP address filter."),
    IpFilter: z
      .object({
        Policy: z.enum(["Block", "Allow"]).describe("Whether to block or allow the range."),
        Cidr: z.string().min(1).describe("IP address or CIDR range."),
      })
      .describe("IP address range and whether to block or allow it."),
  })
  .describe("Receipt IP address filter.");

const receiptRuleSchema = z
  .object({
    Name: ruleNameSchema,
    Enabled: z.boolean().optional().describe("Whether the receipt rule is active."),
    TlsPolicy: z
      .enum(["Require", "Optional"])
      .optional()
      .describe("Whether incoming mail must arrive over TLS."),
    Recipients: z
      .array(z.string())
      .optional()
      .describe("Recipient domains and addresses this rule applies to."),
    Actions: z.array(z.record(z.string(), z.unknown())).optional().describe("Ordered rule actions."),
    ScanEnabled: z.boolean().optional().describe("Whether to scan for spam and viruses."),
  })
  .describe("Receipt rule applied to incoming mail.");

const templateSchema = z
  .object({
    TemplateName: templateNameSchema,
    SubjectPart: z.string().optional().describe("Subject line of the template."),
    TextPart: z.string().optional().describe("Text-only body of the template."),
    HtmlPart: z.string().optional().describe("HTML body of the template."),
  })
  .describe("Email template content.");

const trackingOptionsSchema = z
  .object({
    CustomRedirectDomain: z
      .string()
      .min(1)
      .describe("Custom subdomain used to redirect recipients for open and click tracking."),
  })
  .describe("Domain used to redirect recipients to an SES-operated tracking domain.");

const deliveryOptionsSchema = z
  .object({
    TlsPolicy: z
      .enum(["Require", "Optional"])
      .optional()
      .describe("Whether messages must use TLS."),
  })
  .describe("Delivery options for a configuration set.");

const eventDestinationSchema = z
  .object({
    Name: z.string().min(1).max(64).describe("Event destination name."),
    Enabled: z.boolean().optional().describe("Whether events are published to this destination."),
    MatchingEventTypes: z.array(z.string()).describe("Email sending events to publish."),
    KinesisFirehoseDestination: z.record(z.string(), z.unknown()).optional(),
    CloudWatchDestination: z.record(z.string(), z.unknown()).optional(),
    SNSDestination: z.record(z.string(), z.unknown()).optional(),
  })
  .describe("AWS service that email sending event information is published to.");

const configurationSetSchema = z
  .object({ Name: configurationSetNameSchema })
  .describe("Configuration set to create.");

const structuredValueSchema = z
  .record(z.string(), z.unknown())
  .describe("Structured request value.");

/** Per-parameter schema overrides that carry real validation rules. */
const PARAMETER_SCHEMAS: Readonly<Record<string, z.ZodTypeAny>> = {
  Action: z.string().min(1),
  Version: z.string().min(1),
  After: z.string().min(1),
  BehaviorOnMXFailure: behaviorOnMxFailureSchema,
  BounceSender: emailSchema,
  BounceSenderArn: z.string().min(1),
  BouncedRecipientInfoList: z.array(structuredValueSchema),
  ConfigurationSet: configurationSetSchema,
  ConfigurationSetAttributeNames: z.array(z.string()),
  ConfigurationSetName: configurationSetNameSchema,
  DefaultTags: z.array(messageTagSchema),
  DefaultTemplateData: z.string().max(262144),
  DeliveryOptions: deliveryOptionsSchema,
  Destination: destinationSchema,
  Destinations: z.array(z.union([emailSchema, bulkDestinationSchema])),
  DkimEnabled: z.boolean(),
  Domain: z.string().min(1),
  EmailAddress: emailSchema,
  Enabled: z.boolean(),
  EventDestination: eventDestinationSchema,
  EventDestinationName: z.string().min(1),
  Explanation: z.string(),
  FailureRedirectionURL: z.string().min(1),
  Filter: receiptFilterSchema,
  FilterName: z.string().min(1),
  ForwardingEnabled: z.boolean(),
  FromArn: z.string().min(1),
  FromEmailAddress: emailSchema,
  Identities: z.array(identitySchema),
  Identity: identitySchema,
  IdentityType: identityTypeSchema,
  MailFromDomain: z.string().min(1),
  MaxItems: z.number().int().min(1).max(1000),
  MaxResults: z.number().int().min(1).max(50),
  Message: messageSchema,
  MessageDsn: structuredValueSchema,
  NextToken: nextTokenSchema,
  NotificationType: notificationTypeSchema,
  OriginalMessageId: z.string().min(1),
  OriginalRuleSetName: ruleSetNameSchema,
  Policy: z.string().min(1),
  PolicyName: policyNameSchema,
  PolicyNames: z.array(policyNameSchema),
  RawMessage: rawMessageSchema,
  ReplyToAddresses: z.array(emailSchema),
  ReturnPath: emailSchema,
  ReturnPathArn: z.string().min(1),
  Rule: receiptRuleSchema,
  RuleName: ruleNameSchema,
  RuleNames: z.array(ruleNameSchema),
  RuleSetName: ruleSetNameSchema,
  SnsTopic: z.string().min(1),
  Source: emailSchema,
  SourceArn: z.string().min(1),
  SuccessRedirectionURL: z.string().min(1),
  Tags: z.array(messageTagSchema),
  Template: z.union([templateSchema, templateNameSchema]),
  TemplateArn: z.string().min(1),
  TemplateContent: z.string().min(1),
  TemplateData: z.string().max(262144),
  TemplateName: templateNameSchema,
  TemplateSubject: z.string().min(1),
  TrackingOptions: trackingOptionsSchema,
};

/**
 * Builds the strict schema for one OpenAPI query parameter from the metadata
 * extracted from the specification.
 */
export function schemaForParameter(name: string): z.ZodTypeAny {
  const override = PARAMETER_SCHEMAS[name];
  if (override) {
    return override;
  }
  const enumValues = PARAMETER_ENUMS[name];
  if (enumValues && enumValues.length > 0) {
    return z.enum(enumValues as [string, ...string[]]);
  }
  switch (PARAMETER_TYPES[name]) {
    case "integer":
      return z.number().int();
    case "boolean":
      return z.boolean();
    case "array":
      return z.array(z.union([z.string(), z.number(), z.boolean()]));
    case "object":
      return structuredValueSchema;
    default:
      return z.string();
  }
}

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: SesClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly action: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SesClient) => Promise<unknown>;
}

interface ToolSpec {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly action: string;
  readonly inputSchema: z.ZodTypeAny;
}

function defineTool(spec: ToolSpec): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    action: spec.action,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: SesClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as QueryParams;
      const active = client ?? getSharedClient();
      const params: QueryParams = {};
      for (const [key, value] of Object.entries(parsed)) {
        if (value !== undefined) {
          params[key] = value;
        }
      }
      if (spec.method === "POST") {
        return active.post(spec.action, params);
      }
      return active.get(spec.action, params);
    },
  };
}

let sharedClient: SesClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SesClient {
  if (sharedClient === null) {
    sharedClient = new SesClient();
  }
  return sharedClient;
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.flatMap((operation) =>
  operation.methods.map((method) => {
    const shape: Record<string, z.ZodTypeAny> = {};
    for (const name of operation.parameters) {
      const schema = schemaForParameter(name);
      shape[name] = operation.required.includes(name) ? schema : schema.optional();
    }
    const readOnly = method === "GET";
    return defineTool({
      name: `${method}_${operation.action}`,
      description:
        `Amazon SES ${operation.action} over HTTP ${method}. ` +
        (readOnly
          ? "Read-only variant: parameters are sent in the query string only."
          : "Mutation-capable variant: parameters are sent in the request body.") +
        (operation.parameters.length > 0
          ? ` Parameters: ${operation.parameters.join(", ")}.`
          : " This operation takes no parameters."),
      method,
      path: actionPath(operation.action),
      action: operation.action,
      inputSchema: z.object(shape).strict().describe(`${operation.action} (${method})`),
    });
  })
);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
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
