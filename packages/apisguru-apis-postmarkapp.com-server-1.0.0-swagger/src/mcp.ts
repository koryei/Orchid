import { z } from "zod";
import { ApiError, OrchidClient, type JsonValue } from "./client";
import { assertSafeStructure, MAX_INPUT_DEPTH } from "./guards";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Postmark server API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-postmarkapp.com-server-1.0.0-swagger";
const SERVER_VERSION = "0.0.1";

/** Recursive JSON value schema shared by the free-form request/response bodies. */
const jsonValue: z.ZodType<JsonValue> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValue), z.record(jsonValue)])
);

const trackLinksSchema = z.enum(["None", "HtmlAndText", "HtmlOnly", "TextOnly"]);

const bounceTypeSchema = z.enum([
  "HardBounce",
  "Transient",
  "Unsubscribe",
  "Subscribe",
  "AutoResponder",
  "AddressChange",
  "DnsError",
  "SpamNotification",
  "OpenRelayTest",
  "Unknown",
  "SoftBounce",
  "VirusNotification",
  "MailFrontier Matador.",
  "BadEmailAddress",
  "SpamComplaint",
  "ManuallyDeactivated",
  "Unconfirmed",
  "Blocked",
  "SMTPApiError",
  "InboundError",
  "DMARCPolicy",
  "TemplateRenderingFailed",
]);

const serverColorSchema = z.enum(["purple", "blue", "turqoise", "green", "red", "yellow", "grey"]);

const headerSchema = z
  .object({
    Name: z.string().describe("The header name."),
    Value: z.string().describe("The header value."),
  })
  .strict();

const attachmentSchema = z
  .object({
    Name: z.string().describe("Attachment file name."),
    Content: z.string().describe("Base64 encoded attachment content."),
    ContentType: z.string().optional().describe("MIME type of the attachment."),
    ContentID: z.string().optional().describe("Content-ID for inline attachments."),
  })
  .strict();

const sendEmailBody = z
  .object({
    From: z.string().describe("Sender address, must be a confirmed Sender Signature."),
    To: z.string().describe("Recipient address(es), comma separated, max 50."),
    Subject: z.string().optional(),
    HtmlBody: z.string().optional(),
    TextBody: z.string().optional(),
    Cc: z.string().optional(),
    Bcc: z.string().optional(),
    ReplyTo: z.string().optional(),
    Tag: z.string().optional(),
    TrackOpens: z.boolean().optional(),
    TrackLinks: trackLinksSchema.optional(),
    Headers: z.array(headerSchema).optional(),
    Attachments: z.array(attachmentSchema).optional(),
  })
  .strict();

const emailWithTemplateBody = z
  .object({
    TemplateId: z.number().int().optional().describe("Required if TemplateAlias is not specified."),
    TemplateAlias: z.string().optional().describe("Required if TemplateId is not specified."),
    TemplateModel: z.record(jsonValue).describe("Model used to render the template."),
    To: z.string(),
    From: z.string(),
    Cc: z.string().optional(),
    Bcc: z.string().optional(),
    ReplyTo: z.string().optional(),
    Tag: z.string().optional(),
    TrackOpens: z.boolean().optional(),
    TrackLinks: trackLinksSchema.optional(),
    InlineCss: z.boolean().optional(),
    Headers: z.array(headerSchema).optional(),
    Attachments: z.array(attachmentSchema).optional(),
  })
  .strict();

const templateRequestSchema = z
  .object({
    Name: z.string().optional(),
    Subject: z.string().optional(),
    HtmlBody: z.string().optional(),
    TextBody: z.string().optional(),
    Alias: z.string().optional(),
  })
  .strict();

const templateValidationSchema = z
  .object({
    Subject: z.string().optional(),
    HtmlBody: z.string().optional(),
    TextBody: z.string().optional(),
    TestRenderModel: z.record(jsonValue).optional(),
    InlineCssForHtmlTestRender: z.boolean().optional(),
  })
  .strict();

const serverConfigurationEditSchema = z
  .object({
    Name: z.string().optional(),
    Color: serverColorSchema.optional(),
    SmtpApiActivated: z.boolean().optional(),
    RawEmailEnabled: z.boolean().optional(),
    DeliveryHookUrl: z.string().optional(),
    InboundHookUrl: z.string().optional(),
    BounceHookUrl: z.string().optional(),
    OpenHookUrl: z.string().optional(),
    ClickHookUrl: z.string().optional(),
    PostFirstOpenOnly: z.boolean().optional(),
    TrackOpens: z.boolean().optional(),
    TrackLinks: trackLinksSchema.optional(),
    InboundDomain: z.string().optional(),
    InboundSpamThreshold: z.number().int().optional(),
  })
  .strict();

const statsRange = {
  tag: z.string().optional().describe("Filter by tag."),
  fromdate: z.string().optional().describe("Start date, e.g. 2014-01-01."),
  todate: z.string().optional().describe("End date, e.g. 2014-02-01."),
};

const statsRangeSchema = z.object(statsRange).strict();

const pageSchema = z
  .object({
    count: z.number().int().min(0).describe("Number of records to return."),
    offset: z.number().int().min(0).describe("Number of records to skip."),
  })
  .strict();

const bounceIdSchema = z.object({ bounceid: z.number().int().describe("The bounce ID.") }).strict();

const messageIdSchema = z.object({ messageid: z.string().min(1).describe("The message ID.") }).strict();

const templateKeySchema = z
  .object({ templateIdOrAlias: z.string().min(1).describe("Template ID or alias.") })
  .strict();

const inboundQuerySchema = z
  .object({
    count: z.number().int().min(0),
    offset: z.number().int().min(0),
    recipient: z.string().optional(),
    fromemail: z.string().optional(),
    subject: z.string().optional(),
    mailboxhash: z.string().optional(),
    tag: z.string().optional(),
    status: z.enum(["blocked", "processed", "queued", "failed", "scheduled"]).optional(),
    todate: z.string().optional(),
    fromdate: z.string().optional(),
  })
  .strict();

const outboundQuerySchema = z
  .object({
    count: z.number().int().min(0),
    offset: z.number().int().min(0),
    recipient: z.string().optional(),
    fromemail: z.string().optional(),
    tag: z.string().optional(),
    status: z.enum(["queued", "sent"]).optional(),
    todate: z.string().optional(),
    fromdate: z.string().optional(),
  })
  .strict();

const eventSearchSchema = z
  .object({
    count: z.number().int().min(0),
    offset: z.number().int().min(0),
    recipient: z.string().optional(),
    tag: z.string().optional(),
    client_name: z.string().optional(),
    client_company: z.string().optional(),
    client_family: z.string().optional(),
    os_name: z.string().optional(),
    os_family: z.string().optional(),
    os_company: z.string().optional(),
    platform: z.string().optional(),
    country: z.string().optional(),
    region: z.string().optional(),
    city: z.string().optional(),
  })
  .strict();

const messageEventSchema = z
  .object({
    messageid: z.string().min(1),
    count: z.number().int().min(1).max(500),
    offset: z.number().int().min(0),
  })
  .strict();

/**
 * Parse untrusted tool input: structural guards (prototype pollution keys and
 * nesting depth) run first, so a hostile payload is refused before the
 * recursive Zod schema ever walks it.
 */
export function parseToolInput<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  assertSafeStructure(input);
  return schema.parse(input) as z.infer<S>;
}

/** Maximum nesting depth accepted by {@link parseToolInput}. */
export const MAX_TOOL_INPUT_DEPTH = MAX_INPUT_DEPTH;

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly invoke: (client: OrchidClient, input: unknown) => Promise<unknown>;
}

function defineTool<S extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  schema: S,
  execute: (client: OrchidClient, input: z.infer<S>) => Promise<unknown>
): ToolDefinition {
  return {
    ...meta,
    inputSchema: schema,
    invoke: async (client, input) => {
      const parsed = parseToolInput(schema, input);
      return execute(client, parsed);
    },
  };
}

const emptySchema = z.object({}).strict();

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  defineTool(
    {
      name: "get_bounces",
      description: "Search the bounces recorded for this server, filtered by type, tag, address or date.",
      method: "GET",
      path: "/bounces",
      operationId: "getBounces",
    },
    z
      .object({
        count: z.number().int().min(0).max(500).describe("Bounces per request, max 500."),
        offset: z.number().int().min(0).describe("Bounces to skip."),
        type: bounceTypeSchema.optional().describe("Filter by bounce type."),
        inactive: z.boolean().optional().describe("Filter by deactivated addresses."),
        emailFilter: z.string().optional().describe("Filter by email address."),
        messageID: z.string().optional().describe("Filter by message ID."),
        tag: z.string().optional().describe("Filter by tag."),
        todate: z.string().optional().describe("Upper date bound, e.g. 2014-02-01."),
        fromdate: z.string().optional().describe("Lower date bound, e.g. 2014-02-01."),
      })
      .strict(),
    (client, input) => client.getBounces(input)
  ),
  defineTool(
    {
      name: "get_single_bounce",
      description: "Retrieve the details of one bounce by its ID.",
      method: "GET",
      path: "/bounces/{bounceid}",
      operationId: "getSingleBounce",
    },
    bounceIdSchema,
    (client, input) => client.getSingleBounce(input.bounceid)
  ),
  defineTool(
    {
      name: "activate_bounce",
      description: "Reactivate a deactivated bounce so the address can receive mail again.",
      method: "PUT",
      path: "/bounces/{bounceid}/activate",
      operationId: "activateBounce",
    },
    bounceIdSchema,
    (client, input) => client.activateBounce(input.bounceid)
  ),
  defineTool(
    {
      name: "get_bounce_dump",
      description: "Return the raw SMTP dump of a bounce.",
      method: "GET",
      path: "/bounces/{bounceid}/dump",
      operationId: "getBounceDump",
    },
    bounceIdSchema,
    (client, input) => client.getBounceDump(input.bounceid)
  ),
  defineTool(
    {
      name: "get_delivery_stats",
      description: "Delivery statistics for this server, including bounce counts by type.",
      method: "GET",
      path: "/deliverystats",
      operationId: "getDeliveryStats",
    },
    emptySchema,
    (client) => client.getDeliveryStats()
  ),
  defineTool(
    {
      name: "send_email",
      description: "Send a single transactional email through this server.",
      method: "POST",
      path: "/email",
      operationId: "sendEmail",
    },
    z.object({ body: sendEmailBody }).strict(),
    (client, input) => client.sendEmail(input.body)
  ),
  defineTool(
    {
      name: "send_email_batch",
      description: "Send a batch of up to 500 emails in one request.",
      method: "POST",
      path: "/email/batch",
      operationId: "sendEmailBatch",
    },
    z.object({ body: z.array(sendEmailBody).min(1) }).strict(),
    (client, input) => client.sendEmailBatch(input.body)
  ),
  defineTool(
    {
      name: "send_email_batch_with_templates",
      description: "Send a batch of templated emails.",
      method: "POST",
      path: "/email/batchWithTemplates",
      operationId: "sendEmailBatchWithTemplates",
    },
    z.object({ body: z.object({ Messages: z.array(emailWithTemplateBody).min(1) }).strict() }).strict(),
    (client, input) => client.sendEmailBatchWithTemplates(input.body)
  ),
  defineTool(
    {
      name: "send_email_with_template",
      description: "Send a single email rendered from a stored template.",
      method: "POST",
      path: "/email/withTemplate",
      operationId: "sendEmailWithTemplate",
    },
    z.object({ body: emailWithTemplateBody }).strict(),
    (client, input) => client.sendEmailWithTemplate(input.body)
  ),
  defineTool(
    {
      name: "search_inbound_messages",
      description: "Search inbound messages received by this server.",
      method: "GET",
      path: "/messages/inbound",
      operationId: "searchInboundMessages",
    },
    inboundQuerySchema,
    (client, input) => client.searchInboundMessages(input)
  ),
  defineTool(
    {
      name: "bypass_rules_for_inbound_message",
      description: "Bypass the inbound rules for a blocked inbound message.",
      method: "PUT",
      path: "/messages/inbound/{messageid}/bypass",
      operationId: "bypassRulesForInboundMessage",
    },
    messageIdSchema,
    (client, input) => client.bypassRulesForInboundMessage(input.messageid)
  ),
  defineTool(
    {
      name: "get_inbound_message_details",
      description: "Full details, headers and bodies of one inbound message.",
      method: "GET",
      path: "/messages/inbound/{messageid}/details",
      operationId: "getInboundMessageDetails",
    },
    messageIdSchema,
    (client, input) => client.getInboundMessageDetails(input.messageid)
  ),
  defineTool(
    {
      name: "retry_inbound_message_processing",
      description: "Retry processing of a failed inbound message.",
      method: "PUT",
      path: "/messages/inbound/{messageid}/retry",
      operationId: "retryInboundMessageProcessing",
    },
    messageIdSchema,
    (client, input) => client.retryInboundMessageProcessing(input.messageid)
  ),
  defineTool(
    {
      name: "search_outbound_messages",
      description: "Search outbound messages sent by this server.",
      method: "GET",
      path: "/messages/outbound",
      operationId: "searchOutboundMessages",
    },
    outboundQuerySchema,
    (client, input) => client.searchOutboundMessages(input)
  ),
  defineTool(
    {
      name: "search_clicks_for_outbound_messages",
      description: "Search click events across outbound messages.",
      method: "GET",
      path: "/messages/outbound/clicks",
      operationId: "searchClicksForOutboundMessages",
    },
    eventSearchSchema,
    (client, input) => client.searchClicksForOutboundMessages(input)
  ),
  defineTool(
    {
      name: "get_clicks_for_single_outbound_message",
      description: "Click statistics for one outbound message.",
      method: "GET",
      path: "/messages/outbound/clicks/{messageid}",
      operationId: "getClicksForSingleOutboundMessage",
    },
    messageEventSchema,
    (client, input) =>
      client.getClicksForSingleOutboundMessage(input.messageid, { count: input.count, offset: input.offset })
  ),
  defineTool(
    {
      name: "search_opens_for_outbound_messages",
      description: "Search open events across outbound messages.",
      method: "GET",
      path: "/messages/outbound/opens",
      operationId: "searchOpensForOutboundMessages",
    },
    eventSearchSchema,
    (client, input) => client.searchOpensForOutboundMessages(input)
  ),
  defineTool(
    {
      name: "get_opens_for_single_outbound_message",
      description: "Open statistics for one outbound message.",
      method: "GET",
      path: "/messages/outbound/opens/{messageid}",
      operationId: "getOpensForSingleOutboundMessage",
    },
    messageEventSchema,
    (client, input) =>
      client.getOpensForSingleOutboundMessage(input.messageid, { count: input.count, offset: input.offset })
  ),
  defineTool(
    {
      name: "get_outbound_message_details",
      description: "Details and events of one outbound message.",
      method: "GET",
      path: "/messages/outbound/{messageid}/details",
      operationId: "getOutboundMessageDetails",
    },
    messageIdSchema,
    (client, input) => client.getOutboundMessageDetails(input.messageid)
  ),
  defineTool(
    {
      name: "get_outbound_message_dump",
      description: "Raw source dump of one outbound message.",
      method: "GET",
      path: "/messages/outbound/{messageid}/dump",
      operationId: "getOutboundMessageDump",
    },
    messageIdSchema,
    (client, input) => client.getOutboundMessageDump(input.messageid)
  ),
  defineTool(
    {
      name: "get_current_server_configuration",
      description: "Read the configuration of the current server.",
      method: "GET",
      path: "/server",
      operationId: "getCurrentServerConfiguration",
    },
    emptySchema,
    (client) => client.getCurrentServerConfiguration()
  ),
  defineTool(
    {
      name: "edit_current_server_configuration",
      description: "Update the settings of the current server.",
      method: "PUT",
      path: "/server",
      operationId: "editCurrentServerConfiguration",
    },
    z.object({ body: serverConfigurationEditSchema }).strict(),
    (client, input) => client.editCurrentServerConfiguration(input.body)
  ),
  defineTool(
    {
      name: "get_outbound_overview_statistics",
      description: "Outbound overview statistics such as sent, bounced and opened counts.",
      method: "GET",
      path: "/stats/outbound",
      operationId: "getOutboundOverviewStatistics",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundOverviewStatistics(input)
  ),
  defineTool(
    {
      name: "get_bounce_counts",
      description: "Bounce counts grouped by day and bounce category.",
      method: "GET",
      path: "/stats/outbound/bounces",
      operationId: "getBounceCounts",
    },
    statsRangeSchema,
    (client, input) => client.getBounceCounts(input)
  ),
  defineTool(
    {
      name: "get_outbound_click_counts",
      description: "Click counts for outbound messages.",
      method: "GET",
      path: "/stats/outbound/clicks",
      operationId: "getOutboundClickCounts",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundClickCounts(input)
  ),
  defineTool(
    {
      name: "get_outbound_click_counts_by_browser_family",
      description: "Click counts grouped by browser family.",
      method: "GET",
      path: "/stats/outbound/clicks/browserfamilies",
      operationId: "getOutboundClickCountsByBrowserFamily",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundClickCountsByBrowserFamily(input)
  ),
  defineTool(
    {
      name: "get_outbound_click_counts_by_location",
      description: "Click counts grouped by geographic location.",
      method: "GET",
      path: "/stats/outbound/clicks/location",
      operationId: "getOutboundClickCountsByLocation",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundClickCountsByLocation(input)
  ),
  defineTool(
    {
      name: "get_outbound_click_counts_by_platform",
      description: "Click counts grouped by platform.",
      method: "GET",
      path: "/stats/outbound/clicks/platforms",
      operationId: "getOutboundClickCountsByPlatform",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundClickCountsByPlatform(input)
  ),
  defineTool(
    {
      name: "get_outbound_open_counts",
      description: "Open counts for outbound messages.",
      method: "GET",
      path: "/stats/outbound/opens",
      operationId: "getOutboundOpenCounts",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundOpenCounts(input)
  ),
  defineTool(
    {
      name: "get_outbound_open_counts_by_email_client",
      description: "Open counts grouped by email client.",
      method: "GET",
      path: "/stats/outbound/opens/emailclients",
      operationId: "getOutboundOpenCountsByEmailClient",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundOpenCountsByEmailClient(input)
  ),
  defineTool(
    {
      name: "get_outbound_open_counts_by_platform",
      description: "Open counts grouped by platform.",
      method: "GET",
      path: "/stats/outbound/opens/platforms",
      operationId: "getOutboundOpenCountsByPlatform",
    },
    statsRangeSchema,
    (client, input) => client.getOutboundOpenCountsByPlatform(input)
  ),
  defineTool(
    {
      name: "get_sent_counts",
      description: "Number of emails sent per day.",
      method: "GET",
      path: "/stats/outbound/sends",
      operationId: "getSentCounts",
    },
    statsRangeSchema,
    (client, input) => client.getSentCounts(input)
  ),
  defineTool(
    {
      name: "get_spam_complaints",
      description: "Spam complaint counts per day.",
      method: "GET",
      path: "/stats/outbound/spam",
      operationId: "getSpamComplaints",
    },
    statsRangeSchema,
    (client, input) => client.getSpamComplaints(input)
  ),
  defineTool(
    {
      name: "get_tracked_email_counts",
      description: "Tracked email counts per day.",
      method: "GET",
      path: "/stats/outbound/tracked",
      operationId: "getTrackedEmailCounts",
    },
    statsRangeSchema,
    (client, input) => client.getTrackedEmailCounts(input)
  ),
  defineTool(
    {
      name: "list_templates",
      description: "List the templates associated with this server.",
      method: "GET",
      path: "/templates",
      operationId: "listTemplates",
    },
    pageSchema,
    (client, input) => client.listTemplates(input)
  ),
  defineTool(
    {
      name: "create_template",
      description: "Create a new email template on this server.",
      method: "POST",
      path: "/templates",
      operationId: "createTemplate",
    },
    z.object({ body: templateRequestSchema }).strict(),
    (client, input) => client.createTemplate(input.body)
  ),
  defineTool(
    {
      name: "test_template_content",
      description: "Validate template content and render a test preview.",
      method: "POST",
      path: "/templates/validate",
      operationId: "testTemplateContent",
    },
    z.object({ body: templateValidationSchema }).strict(),
    (client, input) => client.testTemplateContent(input.body)
  ),
  defineTool(
    {
      name: "delete_template",
      description: "Delete a template by ID or alias.",
      method: "DELETE",
      path: "/templates/{templateIdOrAlias}",
      operationId: "deleteTemplate",
    },
    templateKeySchema,
    (client, input) => client.deleteTemplate(input.templateIdOrAlias)
  ),
  defineTool(
    {
      name: "get_single_template",
      description: "Retrieve a template by ID or alias.",
      method: "GET",
      path: "/templates/{templateIdOrAlias}",
      operationId: "getSingleTemplate",
    },
    templateKeySchema,
    (client, input) => client.getSingleTemplate(input.templateIdOrAlias)
  ),
  defineTool(
    {
      name: "update_template",
      description: "Update a template by ID or alias.",
      method: "PUT",
      path: "/templates/{templateIdOrAlias}",
      operationId: "updateTemplate",
    },
    z.object({ templateIdOrAlias: z.string().min(1), body: templateRequestSchema }).strict(),
    (client, input) => client.updateTemplate(input.templateIdOrAlias, input.body)
  ),
  defineTool(
    {
      name: "list_inbound_rules",
      description: "List the inbound rule triggers of this server.",
      method: "GET",
      path: "/triggers/inboundrules",
      operationId: "listInboundRules",
    },
    pageSchema,
    (client, input) => client.listInboundRules(input)
  ),
  defineTool(
    {
      name: "create_inbound_rule",
      description: "Create an inbound rule trigger for a webhook address.",
      method: "POST",
      path: "/triggers/inboundrules",
      operationId: "createInboundRule",
    },
    z.object({ body: z.object({ Rule: z.string().min(1).describe("Webhook URL to trigger.") }).strict() }).strict(),
    (client, input) => client.createInboundRule(input.body)
  ),
  defineTool(
    {
      name: "delete_inbound_rule",
      description: "Delete a single inbound rule trigger by ID.",
      method: "DELETE",
      path: "/triggers/inboundrules/{triggerid}",
      operationId: "deleteInboundRule",
    },
    z.object({ triggerid: z.number().int().describe("Inbound rule ID.") }).strict(),
    (client, input) => client.deleteInboundRule(input.triggerid)
  ),
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: ${message}` }], isError: true };
  }
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${issues.join("; ")}` }], isError: true };
  }
  return { content: [{ type: "text", text: message }], isError: true };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => ({
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        return textResult(await definition.invoke(client, input));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());
