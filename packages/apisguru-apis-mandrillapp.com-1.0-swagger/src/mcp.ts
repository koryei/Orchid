import { z } from "zod";
import { ApiError, MandrillClient, type JsonObject } from "./client";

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
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Mandrill API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mandrillapp.com-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const optStr = z.string().optional();
const optInt = z.number().int().optional();
const optBool = z.boolean().optional();
const optStrArr = z.array(z.string()).optional();
const nullableFlag = z.union([z.boolean(), z.string()]).nullable().optional();

const keyField = optStr.describe("Mandrill API key");

const attachmentSchema = z.object({ content: optStr, name: optStr, type: optStr }).strict();
const imageSchema = z.object({ content: optStr, name: optStr, type: optStr }).strict();
const nameVarSchema = z.object({ content: optStr, name: optStr }).strict();
const recipientSchema = z.object({ email: optStr, name: optStr, type: optStr }).strict();
const mergeVarSchema = z.object({ rcpt: optStr, vars: z.array(nameVarSchema).optional() }).strict();
const recipientMetaSchema = z
  .object({ rcpt: optStr, values: z.object({ user_id: optInt }).strict().optional() })
  .strict();

const messageSchema = z
  .object({
    attachments: z.array(attachmentSchema).optional(),
    auto_html: nullableFlag,
    auto_text: nullableFlag,
    bcc_address: optStr,
    from_email: optStr,
    from_name: optStr,
    global_merge_vars: z.array(nameVarSchema).optional(),
    google_analytics_campaign: optStr,
    google_analytics_domains: optStrArr,
    headers: z.object({ "Reply-To": optStr }).strict().optional(),
    html: optStr,
    images: z.array(imageSchema).optional(),
    important: optBool,
    inline_css: nullableFlag,
    merge: optBool,
    merge_vars: z.array(mergeVarSchema).optional(),
    metadata: z.object({ website: optStr }).strict().optional(),
    preserve_recipients: nullableFlag,
    recipient_metadata: z.array(recipientMetaSchema).optional(),
    return_path_domain: nullableFlag,
    signing_domain: nullableFlag,
    subaccount: optStr,
    subject: optStr,
    tags: optStrArr,
    text: optStr,
    to: z.array(recipientSchema).optional(),
    track_clicks: nullableFlag,
    track_opens: nullableFlag,
    tracking_domain: nullableFlag,
    url_strip_qs: nullableFlag,
    view_content_link: nullableFlag,
  })
  .strict();

const apiKeySchema = z.object({ key: keyField }).strict();
const domainSchema = z.object({ domain: optStr, key: keyField }).strict();
const emailSchema = z.object({ email: optStr, key: keyField }).strict();
const idSchema = z.object({ id: optStr, key: keyField }).strict();
const nameSchema = z.object({ key: keyField, name: optStr }).strict();
const ipSchema = z.object({ ip: optStr, key: keyField }).strict();
const ipDomainSchema = z.object({ domain: optStr, ip: optStr, key: keyField }).strict();
const metadataTemplateSchema = z.object({ key: keyField, name: optStr, view_template: optStr }).strict();
const notifyEmailSchema = z.object({ key: keyField, notify_email: optStr }).strict();
const poolKeySchema = z.object({ key: keyField, pool: optStr }).strict();
const senderAddressSchema = z.object({ address: optStr, key: keyField }).strict();
const subaccountInfoSchema = z
  .object({ custom_quota: optInt, id: optStr, key: keyField, name: optStr, notes: optStr })
  .strict();
const tagKeySchema = z.object({ key: keyField, tag: optStr }).strict();
const templateSchema = z
  .object({
    code: optStr,
    from_email: optStr,
    from_name: optStr,
    key: keyField,
    labels: optStrArr,
    name: optStr,
    publish: optBool,
    subject: optStr,
    text: optStr,
  })
  .strict();
const urlKeySchema = z.object({ key: keyField, q: optStr }).strict();
const webhookKeySchema = z.object({ id: optInt, key: keyField }).strict();

const exportsActivitySchema = z
  .object({
    api_keys: optStrArr,
    date_from: optStr,
    date_to: optStr,
    key: keyField,
    notify_email: optStr,
    senders: optStrArr,
    states: optStrArr,
    tags: optStrArr,
  })
  .strict();

const inboundAddRouteSchema = z.object({ domain: optStr, key: keyField, pattern: optStr, url: optStr }).strict();

const inboundSendRawSchema = z
  .object({
    client_address: optStr,
    helo: optStr,
    key: keyField,
    mail_from: optStr,
    raw_message: optStr,
    to: optStrArr,
  })
  .strict();

const inboundUpdateRouteSchema = z.object({ id: optStr, key: keyField, pattern: optStr, url: optStr }).strict();

const ipsProvisionSchema = z.object({ key: keyField, pool: optStr, warmup: optBool }).strict();

const ipsSetPoolSchema = z.object({ create_pool: optBool, ip: optStr, key: keyField, pool: optStr }).strict();

const messagesCancelScheduledSchema = z.object({ id: z.string().nullable().optional(), key: keyField }).strict();

const messagesListScheduledSchema = z.object({ key: keyField, to: optStr }).strict();

const messagesParseSchema = z.object({ key: keyField, raw_message: optStr }).strict();

const messagesRescheduleSchema = z.object({ id: optStr, key: keyField, send_at: optStr }).strict();

const messagesSearchSchema = z
  .object({
    api_keys: optStrArr,
    date_from: optStr,
    date_to: optStr,
    key: keyField,
    limit: optInt,
    query: optStr,
    senders: optStrArr,
    tags: optStrArr,
  })
  .strict();

const messagesSearchTimeSeriesSchema = z
  .object({
    date_from: optStr,
    date_to: optStr,
    key: keyField,
    query: optStr,
    senders: optStrArr,
    tags: optStrArr,
  })
  .strict();

const messagesSendSchema = z
  .object({
    async: optBool,
    ip_pool: optStr,
    key: keyField,
    message: messageSchema.optional(),
    send_at: optStr,
  })
  .strict();

const messagesSendRawSchema = z
  .object({
    async: optBool,
    from_email: optStr,
    from_name: optStr,
    ip_pool: optStr,
    key: keyField,
    raw_message: optStr,
    return_path_domain: nullableFlag,
    send_at: optStr,
    to: optStrArr,
  })
  .strict();

const messagesSendTemplateSchema = z
  .object({
    async: optBool,
    ip_pool: optStr,
    key: keyField,
    message: messageSchema.optional(),
    send_at: optStr,
    template_content: z.array(nameVarSchema).optional(),
    template_name: optStr,
  })
  .strict();

const rejectsAddSchema = z.object({ comment: optStr, email: optStr, key: keyField, subaccount: optStr }).strict();

const rejectsDeleteSchema = z.object({ email: optStr, key: keyField, subaccount: optStr }).strict();

const rejectsListSchema = z
  .object({ email: optStr, include_expired: optBool, key: keyField, subaccount: optStr })
  .strict();

const sendersVerifyDomainSchema = z.object({ domain: optStr, key: keyField, mailbox: optStr }).strict();

const templatesListSchema = z.object({ key: keyField, label: optStr }).strict();

const templatesRenderSchema = z
  .object({
    key: keyField,
    merge_vars: z.array(nameVarSchema).optional(),
    template_content: z.array(nameVarSchema).optional(),
    template_name: optStr,
  })
  .strict();

const urlsTimeSeriesSchema = z.object({ key: keyField, url: optStr }).strict();

const webhooksAddSchema = z.object({ description: optStr, events: optStrArr, key: keyField, url: optStr }).strict();

const webhooksUpdateSchema = z
  .object({ description: optStr, events: optStrArr, id: optInt, key: keyField, url: optStr })
  .strict();

type ToolRow = readonly [name: string, operationId: string, path: string, description: string, schema: z.ZodTypeAny];

const TOOL_TABLE: readonly ToolRow[] = [
  ["exports_activity", "exportsActivity", "/exports/activity.json", "Begins an export of your activity history to a zip archive containing activity.csv.", exportsActivitySchema],
  ["exports_info", "exportsInfo", "/exports/info.json", "Returns information about an export job, including a result URL when complete.", idSchema],
  ["exports_list", "exportsList", "/exports/list.json", "Returns a list of your exports.", apiKeySchema],
  ["exports_rejects", "exportsRejects", "/exports/rejects.json", "Begins an export of your rejection blacklist to rejects.csv.", notifyEmailSchema],
  ["exports_whitelist", "exportsWhitelist", "/exports/whitelist.json", "Begins an export of your rejection whitelist to whitelist.csv.", notifyEmailSchema],
  ["inbound_add_domain", "inboundAddDomain", "/inbound/add-domain.json", "Add an inbound domain to your account.", domainSchema],
  ["inbound_add_route", "inboundAddRoute", "/inbound/add-route.json", "Add a new mailbox route to an inbound domain.", inboundAddRouteSchema],
  ["inbound_check_domain", "inboundCheckDomain", "/inbound/check-domain.json", "Check the MX settings for an inbound domain that was added with add-domain.", domainSchema],
  ["inbound_delete_domain", "inboundDeleteDomain", "/inbound/delete-domain.json", "Delete an inbound domain; all mail stops routing for it immediately.", domainSchema],
  ["inbound_delete_route", "inboundDeleteRoute", "/inbound/delete-route.json", "Delete an existing inbound mailbox route.", idSchema],
  ["inbound_domains", "inboundDomains", "/inbound/domains.json", "List the domains configured for inbound delivery.", apiKeySchema],
  ["inbound_routes", "inboundRoutes", "/inbound/routes.json", "List the mailbox routes defined for an inbound domain.", domainSchema],
  ["inbound_send_raw", "inboundSendRaw", "/inbound/send-raw.json", "Send a raw MIME document to the inbound hook exactly as if it arrived over SMTP.", inboundSendRawSchema],
  ["inbound_update_route", "inboundUpdateRoute", "/inbound/update-route.json", "Update the pattern or webhook of an inbound mailbox route; null fields stay unchanged.", inboundUpdateRouteSchema],
  ["ips_cancel_warmup", "ipsCancelWarmup", "/ips/cancel-warmup.json", "Cancels the warmup process for a dedicated IP.", ipSchema],
  ["ips_check_custom_dns", "ipsCheckCustomDns", "/ips/check-custom-dns.json", "Tests whether a domain name is valid as custom reverse DNS for a dedicated IP.", ipDomainSchema],
  ["ips_create_pool", "ipsCreatePool", "/ips/create-pool.json", "Creates an IP pool and returns it; no action if the pool already exists.", poolKeySchema],
  ["ips_delete_pool", "ipsDeletePool", "/ips/delete-pool.json", "Deletes a pool; the pool must be empty and cannot be the default pool.", poolKeySchema],
  ["ips_delete", "ipsDelete", "/ips/delete.json", "Deletes a dedicated IP permanently.", ipSchema],
  ["ips_info", "ipsInfo", "/ips/info.json", "Retrieves information about a single dedicated IP.", ipSchema],
  ["ips_list_pools", "ipsListPools", "/ips/list-pools.json", "Lists your dedicated IP pools.", apiKeySchema],
  ["ips_list", "ipsList", "/ips/list.json", "Lists your dedicated IPs.", apiKeySchema],
  ["ips_pool_info", "ipsPoolInfo", "/ips/pool-info.json", "Describes a single dedicated IP pool.", poolKeySchema],
  ["ips_provision", "ipsProvision", "/ips/provision.json", "Requests an additional dedicated IP for your account.", ipsProvisionSchema],
  ["ips_set_custom_dns", "ipsSetCustomDns", "/ips/set-custom-dns.json", "Configures the custom DNS name for a dedicated IP.", ipDomainSchema],
  ["ips_set_pool", "ipsSetPool", "/ips/set-pool.json", "Moves a dedicated IP to a different pool.", ipsSetPoolSchema],
  ["ips_start_warmup", "ipsStartWarmup", "/ips/start-warmup.json", "Begins the warmup process for a dedicated IP.", ipSchema],
  ["messages_cancel_scheduled", "messagesCancelScheduled", "/messages/cancel-scheduled.json", "Cancels a scheduled email.", messagesCancelScheduledSchema],
  ["messages_content", "messagesContent", "/messages/content.json", "Get the full content of a recently sent message.", idSchema],
  ["messages_info", "messagesInfo", "/messages/info.json", "Get the information for a single recently sent message.", idSchema],
  ["messages_list_scheduled", "messagesListScheduled", "/messages/list-scheduled.json", "Queries your scheduled emails by sender or recipient, or both.", messagesListScheduledSchema],
  ["messages_parse", "messagesParse", "/messages/parse.json", "Parse a full MIME document into its constituent message pieces.", messagesParseSchema],
  ["messages_reschedule", "messagesReschedule", "/messages/reschedule.json", "Reschedules a scheduled email.", messagesRescheduleSchema],
  ["messages_search_time_series", "messagesSearchTimeSeries", "/messages/search-time-series.json", "Aggregated hourly stats for recently sent messages matching a search.", messagesSearchTimeSeriesSchema],
  ["messages_search", "messagesSearch", "/messages/search.json", "Search recently sent message content, optionally narrowed by date range, tags and senders.", messagesSearchSchema],
  ["messages_send_raw", "messagesSendRaw", "/messages/send-raw.json", "Send a raw MIME document exactly as if it were sent through Mandrill SMTP servers.", messagesSendRawSchema],
  ["messages_send_template", "messagesSendTemplate", "/messages/send-template.json", "Send a new transactional message through Mandrill using a template.", messagesSendTemplateSchema],
  ["messages_send", "messagesSend", "/messages/send.json", "Send a new transactional message through Mandrill.", messagesSendSchema],
  ["metadata_add", "metadataAdd", "/metadata/add.json", "Add a new custom metadata field to be indexed for the account.", metadataTemplateSchema],
  ["metadata_delete", "metadataDelete", "/metadata/delete.json", "Delete an existing custom metadata field (asynchronous).", nameSchema],
  ["metadata_list", "metadataList", "/metadata/list.json", "Get the list of custom metadata fields indexed for the account.", apiKeySchema],
  ["metadata_update", "metadataUpdate", "/metadata/update.json", "Update an existing custom metadata field.", metadataTemplateSchema],
  ["rejects_add", "rejectsAdd", "/rejects/add.json", "Adds an email to your rejection blacklist.", rejectsAddSchema],
  ["rejects_delete", "rejectsDelete", "/rejects/delete.json", "Deletes an email rejection from your blacklist.", rejectsDeleteSchema],
  ["rejects_list", "rejectsList", "/rejects/list.json", "Retrieves your rejection blacklist, up to 1000 results.", rejectsListSchema],
  ["senders_add_domain", "sendersAddDomain", "/senders/add-domain.json", "Adds a sender domain to your account.", domainSchema],
  ["senders_check_domain", "sendersCheckDomain", "/senders/check-domain.json", "Checks SPF and DKIM settings for a domain, adding it when missing.", domainSchema],
  ["senders_domains", "sendersDomains", "/senders/domains.json", "Returns the sender domains added to this account.", apiKeySchema],
  ["senders_info", "sendersInfo", "/senders/info.json", "Detailed information about a single sender including aggregate stats.", senderAddressSchema],
  ["senders_list", "sendersList", "/senders/list.json", "Return the senders that have tried to use this account.", apiKeySchema],
  ["senders_time_series", "sendersTimeSeries", "/senders/time-series.json", "Hourly stats for the last 30 days for a sender.", senderAddressSchema],
  ["senders_verify_domain", "sendersVerifyDomain", "/senders/verify-domain.json", "Sends a verification email to prove ownership of a domain.", sendersVerifyDomainSchema],
  ["subaccounts_add", "subaccountsAdd", "/subaccounts/add.json", "Add a new subaccount.", subaccountInfoSchema],
  ["subaccounts_delete", "subaccountsDelete", "/subaccounts/delete.json", "Delete an existing subaccount; mail is kept but stats and future sends fail.", idSchema],
  ["subaccounts_info", "subaccountsInfo", "/subaccounts/info.json", "Given the ID of an existing subaccount, return its data.", idSchema],
  ["subaccounts_list", "subaccountsList", "/subaccounts/list.json", "Get the subaccounts defined for the account, optionally filtered by prefix.", urlKeySchema],
  ["subaccounts_pause", "subaccountsPause", "/subaccounts/pause.json", "Pause a subaccount's sending; queued mail is held up to 3 days.", idSchema],
  ["subaccounts_resume", "subaccountsResume", "/subaccounts/resume.json", "Resume a paused subaccount's sending.", idSchema],
  ["subaccounts_update", "subaccountsUpdate", "/subaccounts/update.json", "Update an existing subaccount.", subaccountInfoSchema],
  ["tags_all_time_series", "tagsAllTimeSeries", "/tags/all-time-series.json", "Hourly stats for the last 30 days for all tags.", apiKeySchema],
  ["tags_delete", "tagsDelete", "/tags/delete.json", "Deletes a tag permanently together with its stats.", tagKeySchema],
  ["tags_info", "tagsInfo", "/tags/info.json", "Detailed information about a single tag including aggregate stats.", tagKeySchema],
  ["tags_list", "tagsList", "/tags/list.json", "Return all of the user-defined tag information.", apiKeySchema],
  ["tags_time_series", "tagsTimeSeries", "/tags/time-series.json", "Hourly stats for the last 30 days for a tag.", tagKeySchema],
  ["templates_add", "templatesAdd", "/templates/add.json", "Add a new template.", templateSchema],
  ["templates_delete", "templatesDelete", "/templates/delete.json", "Delete a template.", nameSchema],
  ["templates_info", "templatesInfo", "/templates/info.json", "Get the information for an existing template.", nameSchema],
  ["templates_list", "templatesList", "/templates/list.json", "Return a list of all templates available to this user.", templatesListSchema],
  ["templates_publish", "templatesPublish", "/templates/publish.json", "Publish the draft content of a template so new messages use it.", nameSchema],
  ["templates_render", "templatesRender", "/templates/render.json", "Inject content and merge fields into a template, returning the resulting HTML.", templatesRenderSchema],
  ["templates_time_series", "templatesTimeSeries", "/templates/time-series.json", "Hourly stats for the last 30 days for a template.", nameSchema],
  ["templates_update", "templatesUpdate", "/templates/update.json", "Update the code for an existing template; null fields stay unchanged.", templateSchema],
  ["urls_add_tracking_domain", "urlsAddTrackingDomain", "/urls/add-tracking-domain.json", "Add a tracking domain to your account.", domainSchema],
  ["urls_check_tracking_domain", "urlsCheckTrackingDomain", "/urls/check-tracking-domain.json", "Checks the CNAME settings for an already added tracking domain.", domainSchema],
  ["urls_list", "urlsList", "/urls/list.json", "Get the 100 most clicked URLs.", apiKeySchema],
  ["urls_search", "urlsSearch", "/urls/search.json", "Return the 100 most clicked URLs matching a search query.", urlKeySchema],
  ["urls_time_series", "urlsTimeSeries", "/urls/time-series.json", "Hourly stats for the last 30 days for a URL.", urlsTimeSeriesSchema],
  ["urls_tracking_domains", "urlsTrackingDomains", "/urls/tracking-domains.json", "Get the tracking domains set up for this account.", apiKeySchema],
  ["users_info", "usersInfo", "/users/info.json", "Return the information about the API-connected user.", apiKeySchema],
  ["users_ping", "usersPing", "/users/ping.json", "Validate an API key and respond to a ping.", apiKeySchema],
  ["users_ping2", "usersPing2", "/users/ping2.json", "Validate an API key and respond to a ping with the JSON parser version.", apiKeySchema],
  ["users_senders", "usersSenders", "/users/senders.json", "Return the senders that have tried to use this account, verified and unverified.", apiKeySchema],
  ["webhooks_add", "webhooksAdd", "/webhooks/add.json", "Add a new webhook.", webhooksAddSchema],
  ["webhooks_delete", "webhooksDelete", "/webhooks/delete.json", "Delete an existing webhook.", webhookKeySchema],
  ["webhooks_info", "webhooksInfo", "/webhooks/info.json", "Given the ID of an existing webhook, return its data.", webhookKeySchema],
  ["webhooks_list", "webhooksList", "/webhooks/list.json", "Get the list of all webhooks defined on the account.", apiKeySchema],
  ["webhooks_update", "webhooksUpdate", "/webhooks/update.json", "Update an existing webhook.", webhooksUpdateSchema],
  ["whitelists_add", "whitelistsAdd", "/whitelists/add.json", "Adds an email to your rejection whitelist, removing any blacklist entry.", emailSchema],
  ["whitelists_delete", "whitelistsDelete", "/whitelists/delete.json", "Removes an email address from the whitelist.", emailSchema],
  ["whitelists_list", "whitelistsList", "/whitelists/list.json", "Retrieves your whitelist, up to 1000 results.", emailSchema],
];

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MandrillClient): readonly McpTool[] {
  return TOOL_TABLE.map(([name, operationId, path, description, schema]) => ({
    name,
    description,
    method: "POST",
    path,
    operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: unknown;
      try {
        parsed = schema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await client.call(operationId, parsed as JsonObject));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MandrillClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MandrillClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MandrillClient());
