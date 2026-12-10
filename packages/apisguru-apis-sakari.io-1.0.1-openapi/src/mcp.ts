import { z } from "zod";
import {
  SakariClient,
  type CampaignRequest,
  type ClientOptions,
  type ContactRequest,
  type SendMessagesRequest,
  type SubscribeWebhookRequest,
  type TemplateRequest,
} from "./client.js";

const accountId = z.string().min(1).describe("Account to apply operations to.");

const offset = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Results to skip when paginating through a result set.");
const limit = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("Maximum number of results to return.");
const nameFilter = z.string().min(1).optional().describe("Filter by name or part of.");

const mobileNumber = z
  .object({ number: z.string().optional(), country: z.string().optional() })
  .strict()
  .describe("Mobile number in E.164 form plus its ISO country code.");

const contactIdentifiers = {
  id: z.string().optional(),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  email: z.string().optional(),
  mobile: mobileNumber.optional(),
};

const tag = z.object({ tag: z.string().optional(), visible: z.boolean().optional() }).strict();

const contactRequest = z
  .object({
    ...contactIdentifiers,
    attributes: z.record(z.unknown()).optional(),
    tags: z.array(tag).optional(),
  })
  .strict()
  .describe("Contact to create or update.");

const campaignRequest = z
  .object({
    name: z.string().optional(),
    template: z.string().optional(),
    trigger: z
      .object({ code: z.enum(["M", "S", "FU"]).optional() })
      .strict()
      .optional()
      .describe("Campaign type: M manual, S scheduled, FU file upload."),
    filters: z
      .object({
        attributes: z.array(z.string()).optional(),
        contacts: z.array(z.string()).optional(),
        tags: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const templateRequest = z
  .object({
    name: z.string().optional(),
    template: z.string().optional(),
    type: z.enum(["SMS", "Web"]).optional(),
  })
  .strict();

const sendMessagesRequest = z
  .object({
    contacts: z.array(contactRequest).optional(),
    conversations: z.array(z.string()).optional(),
    conversationStrategy: z.string().optional(),
    filters: z
      .object({
        attributes: z.array(z.record(z.unknown())).optional(),
        tags: z.array(z.string()).optional(),
      })
      .strict()
      .optional(),
    media: z.array(z.object({ url: z.string().optional() }).strict()).optional(),
    phoneNumberFilter: z
      .object({ group: z.object({ id: z.string().optional() }).strict().optional() })
      .strict()
      .optional(),
    template: z.string().optional(),
    type: z.enum(["SMS", "MMS"]).optional(),
  })
  .strict();

const subscribeWebhookRequest = z
  .object({
    url: z.string().min(1).optional().describe("Callback URL that receives the events."),
    callbackUrl: z.string().min(1).optional().describe("Alias for the callback URL."),
    eventTypes: z.array(z.string()).optional(),
  })
  .strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

function tool<TInput, TOutput>(
  options: ClientOptions,
  spec: {
    name: string;
    description: string;
    method: string;
    path: string;
    operationId: string;
    inputSchema: z.ZodType<TInput>;
    run: (client: SakariClient, input: TInput) => Promise<TOutput>;
  }
): McpTool<TInput, TOutput> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: TInput): Promise<TOutput> => {
      const parsed = spec.inputSchema.parse(input);
      return spec.run(new SakariClient(options), parsed);
    },
  };
}

export function createSdkTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const list = [
    tool(options, {
      name: "auth_token",
      description: "Exchange a Sakari client id and secret for a JWT access token.",
      method: "POST",
      path: "/oauth2/token",
      operationId: "auth.token",
      inputSchema: z
        .object({
          grant_type: z.string().optional(),
          client_id: z.string().min(1),
          client_secret: z.string().min(1),
        })
        .strict(),
      run: (client, input) => client.authToken(input),
    }),
    tool(options, {
      name: "campaigns_fetch_all",
      description: "Fetch campaigns for an account with optional pagination and name filter.",
      method: "GET",
      path: "/v1/accounts/{accountId}/campaigns",
      operationId: "campaigns.fetchAll",
      inputSchema: z.object({ accountId, offset, limit, name: nameFilter }).strict(),
      run: (client, input) =>
        client.campaignsFetchAll(input.accountId, {
          offset: input.offset,
          limit: input.limit,
          name: input.name,
        }),
    }),
    tool(options, {
      name: "campaigns_create",
      description: "Create a campaign with a trigger, template and optional contact filters.",
      method: "POST",
      path: "/v1/accounts/{accountId}/campaigns",
      operationId: "campaigns.create",
      inputSchema: z.object({ accountId, campaign: campaignRequest }).strict(),
      run: (client, input) =>
        client.campaignsCreate(input.accountId, input.campaign as CampaignRequest),
    }),
    tool(options, {
      name: "campaigns_fetch",
      description: "Fetch a single campaign by id.",
      method: "GET",
      path: "/v1/accounts/{accountId}/campaigns/{campaignId}",
      operationId: "campaigns.fetch",
      inputSchema: z.object({ accountId, campaignId: z.string().min(1) }).strict(),
      run: (client, input) => client.campaignsFetch(input.accountId, input.campaignId),
    }),
    tool(options, {
      name: "campaigns_update",
      description: "Update an existing campaign.",
      method: "PUT",
      path: "/v1/accounts/{accountId}/campaigns/{campaignId}",
      operationId: "campaigns.update",
      inputSchema: z
        .object({ accountId, campaignId: z.string().min(1), campaign: campaignRequest })
        .strict(),
      run: (client, input) =>
        client.campaignsUpdate(input.accountId, input.campaignId, input.campaign as CampaignRequest),
    }),
    tool(options, {
      name: "campaigns_remove",
      description: "Delete a campaign by id.",
      method: "DELETE",
      path: "/v1/accounts/{accountId}/campaigns/{campaignId}",
      operationId: "campaigns.remove",
      inputSchema: z.object({ accountId, campaignId: z.string().min(1) }).strict(),
      run: (client, input) => client.campaignsRemove(input.accountId, input.campaignId),
    }),
    tool(options, {
      name: "contacts_fetch_all",
      description: "Fetch contacts filtered by name, mobile, email or tags.",
      method: "GET",
      path: "/v1/accounts/{accountId}/contacts",
      operationId: "contacts.fetchAll",
      inputSchema: z
        .object({
          accountId,
          offset,
          limit,
          firstName: z.string().optional(),
          lastName: z.string().optional(),
          mobile: z.string().optional(),
          email: z.string().optional(),
          tags: z.string().optional(),
        })
        .strict(),
      run: (client, input) =>
        client.contactsFetchAll(input.accountId, {
          offset: input.offset,
          limit: input.limit,
          firstName: input.firstName,
          lastName: input.lastName,
          mobile: input.mobile,
          email: input.email,
          tags: input.tags,
        }),
    }),
    tool(options, {
      name: "contacts_create",
      description: "Create a contact, optionally merging with existing contacts by mobile number.",
      method: "POST",
      path: "/v1/accounts/{accountId}/contacts",
      operationId: "contacts.create",
      inputSchema: z
        .object({
          accountId,
          contact: contactRequest,
          mergeStrategy: z.enum(["append", "core", "remove"]).optional(),
        })
        .strict(),
      run: (client, input) =>
        client.contactsCreate(
          input.accountId,
          input.contact as ContactRequest,
          input.mergeStrategy ? { mergeStrategy: input.mergeStrategy } : {}
        ),
    }),
    tool(options, {
      name: "contacts_fetch",
      description: "Fetch a single contact by id.",
      method: "GET",
      path: "/v1/accounts/{accountId}/contacts/{contactId}",
      operationId: "contacts.fetch",
      inputSchema: z.object({ accountId, contactId: z.string().min(1) }).strict(),
      run: (client, input) => client.contactsFetch(input.accountId, input.contactId),
    }),
    tool(options, {
      name: "contacts_update",
      description: "Update an existing contact.",
      method: "PUT",
      path: "/v1/accounts/{accountId}/contacts/{contactId}",
      operationId: "contacts.update",
      inputSchema: z
        .object({ accountId, contactId: z.string().min(1), contact: contactRequest })
        .strict(),
      run: (client, input) =>
        client.contactsUpdate(input.accountId, input.contactId, input.contact as ContactRequest),
    }),
    tool(options, {
      name: "contacts_remove",
      description: "Delete a contact by id.",
      method: "DELETE",
      path: "/v1/accounts/{accountId}/contacts/{contactId}",
      operationId: "contacts.remove",
      inputSchema: z.object({ accountId, contactId: z.string().min(1) }).strict(),
      run: (client, input) => client.contactsRemove(input.accountId, input.contactId),
    }),
    tool(options, {
      name: "conversations_fetch_all",
      description: "Fetch conversations grouping message history per contact.",
      method: "GET",
      path: "/v1/accounts/{accountId}/conversations",
      operationId: "conversations.fetchAll",
      inputSchema: z.object({ accountId, offset, limit }).strict(),
      run: (client, input) =>
        client.conversationsFetchAll(input.accountId, {
          offset: input.offset,
          limit: input.limit,
        }),
    }),
    tool(options, {
      name: "conversations_fetch",
      description: "Fetch a single conversation by id.",
      method: "GET",
      path: "/v1/accounts/{accountId}/conversations/{conversationId}",
      operationId: "conversations.fetch",
      inputSchema: z.object({ accountId, conversationId: z.string().min(1) }).strict(),
      run: (client, input) => client.conversationsFetch(input.accountId, input.conversationId),
    }),
    tool(options, {
      name: "conversations_close",
      description: "Close an open conversation.",
      method: "PUT",
      path: "/v1/accounts/{accountId}/conversations/{conversationId}/close",
      operationId: "conversations.close",
      inputSchema: z.object({ accountId, conversationId: z.string().min(1) }).strict(),
      run: (client, input) => client.conversationsClose(input.accountId, input.conversationId),
    }),
    tool(options, {
      name: "messages_fetch_all",
      description: "Fetch messages filtered by contact or conversation.",
      method: "GET",
      path: "/v1/accounts/{accountId}/messages",
      operationId: "messages.fetchAll",
      inputSchema: z
        .object({
          accountId,
          offset,
          limit,
          contactId: z.string().optional(),
          conversationId: z.string().optional(),
        })
        .strict(),
      run: (client, input) =>
        client.messagesFetchAll(input.accountId, {
          offset: input.offset,
          limit: input.limit,
          contactId: input.contactId,
          conversationId: input.conversationId,
        }),
    }),
    tool(options, {
      name: "messages_send",
      description: "Send messages to contacts, conversations or filtered audiences.",
      method: "POST",
      path: "/v1/accounts/{accountId}/messages",
      operationId: "messages.send",
      inputSchema: z.object({ accountId, message: sendMessagesRequest }).strict(),
      run: (client, input) =>
        client.messagesSend(input.accountId, input.message as SendMessagesRequest),
    }),
    tool(options, {
      name: "messages_fetch",
      description: "Fetch a single message by id.",
      method: "GET",
      path: "/v1/accounts/{accountId}/messages/{messageId}",
      operationId: "messages.fetch",
      inputSchema: z.object({ accountId, messageId: z.string().min(1) }).strict(),
      run: (client, input) => client.messagesFetch(input.accountId, input.messageId),
    }),
    tool(options, {
      name: "templates_fetch_all",
      description: "Fetch message and web templates for an account.",
      method: "GET",
      path: "/v1/accounts/{accountId}/templates",
      operationId: "templates.fetchAll",
      inputSchema: z.object({ accountId, offset, limit, name: nameFilter }).strict(),
      run: (client, input) =>
        client.templatesFetchAll(input.accountId, {
          offset: input.offset,
          limit: input.limit,
          name: input.name,
        }),
    }),
    tool(options, {
      name: "templates_create",
      description: "Create a reusable SMS or web template.",
      method: "POST",
      path: "/v1/accounts/{accountId}/templates",
      operationId: "templates.create",
      inputSchema: z.object({ accountId, template: templateRequest }).strict(),
      run: (client, input) =>
        client.templatesCreate(input.accountId, input.template as TemplateRequest),
    }),
    tool(options, {
      name: "templates_fetch",
      description: "Fetch a single template by id.",
      method: "GET",
      path: "/v1/accounts/{accountId}/templates/{templateId}",
      operationId: "templates.fetch",
      inputSchema: z.object({ accountId, templateId: z.string().min(1) }).strict(),
      run: (client, input) => client.templatesFetch(input.accountId, input.templateId),
    }),
    tool(options, {
      name: "templates_update",
      description: "Update an existing template.",
      method: "PUT",
      path: "/v1/accounts/{accountId}/templates/{templateId}",
      operationId: "templates.update",
      inputSchema: z
        .object({ accountId, templateId: z.string().min(1), template: templateRequest })
        .strict(),
      run: (client, input) =>
        client.templatesUpdate(input.accountId, input.templateId, input.template as TemplateRequest),
    }),
    tool(options, {
      name: "templates_remove",
      description: "Delete a template by id.",
      method: "DELETE",
      path: "/v1/accounts/{accountId}/templates/{templateId}",
      operationId: "templates.remove",
      inputSchema: z.object({ accountId, templateId: z.string().min(1) }).strict(),
      run: (client, input) => client.templatesRemove(input.accountId, input.templateId),
    }),
    tool(options, {
      name: "webhooks_fetch_all",
      description: "Fetch the active webhook subscriptions for an account.",
      method: "GET",
      path: "/v1/accounts/{accountId}/webhooks",
      operationId: "webhooks.fetchAll",
      inputSchema: z.object({ accountId }).strict(),
      run: (client, input) => client.webhooksFetchAll(input.accountId),
    }),
    tool(options, {
      name: "webhooks_subscribe",
      description: "Subscribe a callback URL to message and contact events.",
      method: "POST",
      path: "/v1/accounts/{accountId}/webhooks",
      operationId: "webhooks.subscribe",
      inputSchema: z.object({ accountId, webhook: subscribeWebhookRequest }).strict(),
      run: (client, input) =>
        client.webhooksSubscribe(input.accountId, input.webhook as SubscribeWebhookRequest),
    }),
    tool(options, {
      name: "webhooks_unsubscribe",
      description: "Delete the webhook subscription for a callback URL.",
      method: "DELETE",
      path: "/v1/accounts/{accountId}/webhooks/{url}",
      operationId: "webhooks.unsubscribe",
      inputSchema: z.object({ accountId, url: z.string().min(1) }).strict(),
      run: async (client, input) => {
        await client.webhooksUnsubscribe(input.accountId, input.url);
        return { success: true };
      },
    }),
    tool(options, {
      name: "tools_share_file",
      description: "Host a file and generate a short link usable in a message or MMS media.",
      method: "POST",
      path: "/v1/tools/sharefile",
      operationId: "tools.shareFile",
      inputSchema: z
        .object({
          content: z.string().describe("UTF-8 file content to upload."),
          fileName: z.string().optional(),
          mediaType: z.string().optional(),
        })
        .strict(),
      run: (client, input) =>
        client.toolsShareFile(
          new TextEncoder().encode(input.content),
          input.fileName ?? "upload.txt",
          input.mediaType ?? "text/plain"
        ),
    }),
  ];
  return list as unknown as McpTool<unknown, unknown>[];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createSdkTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
