import { z } from "zod";
import {
  ApiError,
  MirrorClient,
  type Account,
  type Attachment,
  type BodyCallOptions,
  type CallOptions,
  type ClientOptions,
  type Contact,
  type Subscription,
  type TimelineItem,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Google Mirror API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-mirror-v1-openapi";
const SERVER_VERSION = "v1";

/** Opaque identifier segment used by path parameters. */
const idSchema = z
  .string()
  .min(1)
  .max(512)
  .refine(
    (value) => !value.includes("/") && !value.includes("\\") && !value.includes(".."),
    "must not contain path traversal characters"
  );

const commonShape = {
  alt: z.literal("json").optional(),
  fields: z.string().optional(),
  key: z.string().optional(),
  oauth_token: z.string().optional(),
  prettyPrint: z.boolean().optional(),
  quotaUser: z.string().max(40).optional(),
  userIp: z.string().optional(),
};

const contentTypeField = { contentType: z.string().min(1).optional() };

const authTokenBody = z
  .object({ authToken: z.string().optional(), type: z.string().optional() })
  .strict();
const userDataBody = z.object({ key: z.string().optional(), value: z.string().optional() }).strict();

const accountBody: z.ZodType<Account> = z
  .object({
    authTokens: z.array(authTokenBody).optional(),
    features: z.array(z.string()).optional(),
    password: z.string().optional(),
    userData: z.array(userDataBody).optional(),
  })
  .strict();

const attachmentBody: z.ZodType<Attachment> = z
  .object({
    contentType: z.string().optional(),
    contentUrl: z.string().optional(),
    id: z.string().optional(),
    isProcessingContent: z.boolean().optional(),
  })
  .strict();

const commandBody = z.object({ type: z.string().optional() }).strict();

const contactBody: z.ZodType<Contact> = z
  .object({
    acceptCommands: z.array(commandBody).optional(),
    acceptTypes: z.array(z.string()).optional(),
    displayName: z.string().optional(),
    id: z.string().optional(),
    imageUrls: z.array(z.string()).optional(),
    kind: z.string().optional(),
    phoneNumber: z.string().optional(),
    priority: z.number().int().min(0).optional(),
    sharingFeatures: z.array(z.string()).optional(),
    source: z.string().optional(),
    speakableName: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const locationBody = z
  .object({
    accuracy: z.number().optional(),
    address: z.string().optional(),
    displayName: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    timestamp: z.string().optional(),
  })
  .strict();

const menuValueBody = z
  .object({
    displayName: z.string().optional(),
    iconUrl: z.string().optional(),
    state: z.string().optional(),
  })
  .strict();

const menuItemBody = z
  .object({
    action: z.string().optional(),
    contextual_command: z.string().optional(),
    id: z.string().optional(),
    payload: z.string().optional(),
    removeWhenSelected: z.boolean().optional(),
    values: z.array(menuValueBody).optional(),
  })
  .strict();

const notificationConfigBody = z
  .object({ deliveryTime: z.string().optional(), level: z.string().optional() })
  .strict();

const timelineBody: z.ZodType<TimelineItem> = z
  .object({
    attachments: z.array(attachmentBody).optional(),
    bundleId: z.string().optional(),
    canonicalUrl: z.string().optional(),
    created: z.string().optional(),
    creator: contactBody.optional(),
    displayTime: z.string().optional(),
    etag: z.string().optional(),
    html: z.string().optional(),
    id: z.string().optional(),
    inReplyTo: z.string().optional(),
    isBundleCover: z.boolean().optional(),
    isDeleted: z.boolean().optional(),
    isPinned: z.boolean().optional(),
    kind: z.string().optional(),
    location: locationBody.optional(),
    menuItems: z.array(menuItemBody).optional(),
    notification: notificationConfigBody.optional(),
    pinScore: z.number().int().optional(),
    recipients: z.array(contactBody).optional(),
    selfLink: z.string().optional(),
    sourceItemId: z.string().optional(),
    speakableText: z.string().optional(),
    speakableType: z.string().optional(),
    text: z.string().optional(),
    title: z.string().optional(),
    updated: z.string().optional(),
  })
  .strict();

const subscriptionBody: z.ZodType<Subscription> = z
  .object({
    callbackUrl: z.string().min(1).optional(),
    collection: z.string().optional(),
    id: z.string().optional(),
    kind: z.string().optional(),
    notification: z
      .object({
        collection: z.string().optional(),
        itemId: z.string().optional(),
        operation: z.string().optional(),
        userActions: z
          .array(z.object({ payload: z.string().optional(), type: z.string().optional() }).strict())
          .optional(),
        userToken: z.string().optional(),
        verifyToken: z.string().optional(),
      })
      .strict()
      .optional(),
    operation: z.array(z.string()).optional(),
    updated: z.string().optional(),
    userToken: z.string().optional(),
    verifyToken: z.string().optional(),
  })
  .strict();

const timelineQueryShape = {
  bundleId: z.string().optional(),
  includeDeleted: z.boolean().optional(),
  maxResults: z.number().int().min(1).optional(),
  orderBy: z.enum(["displayTime", "writeTime"]).optional(),
  pageToken: z.string().optional(),
  pinnedOnly: z.boolean().optional(),
  sourceItemId: z.string().optional(),
};

/** Subset of the parsed input that maps onto the SDK call options. */
interface CommonInput {
  alt?: "json";
  fields?: string;
  key?: string;
  oauth_token?: string;
  prettyPrint?: boolean;
  quotaUser?: string;
  userIp?: string;
  signal?: AbortSignal;
}

function toOptions(input: CommonInput): CallOptions {
  const options: CallOptions = {};
  if (input.alt !== undefined) {
    options.alt = input.alt;
  }
  if (input.fields !== undefined) {
    options.fields = input.fields;
  }
  if (input.key !== undefined) {
    options.key = input.key;
  }
  if (input.oauth_token !== undefined) {
    options.oauth_token = input.oauth_token;
  }
  if (input.prettyPrint !== undefined) {
    options.prettyPrint = input.prettyPrint;
  }
  if (input.quotaUser !== undefined) {
    options.quotaUser = input.quotaUser;
  }
  if (input.userIp !== undefined) {
    options.userIp = input.userIp;
  }
  if (input.signal !== undefined) {
    options.signal = input.signal;
  }
  return options;
}

function toBodyOptions(input: CommonInput & { contentType?: string }): BodyCallOptions {
  const options: BodyCallOptions = toOptions(input);
  if (input.contentType !== undefined) {
    options.contentType = input.contentType;
  }
  return options;
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: MirrorClient): readonly McpTool[] {
  const accountInsertSchema = z
    .object({
      userToken: idSchema,
      accountType: idSchema,
      accountName: idSchema,
      body: accountBody,
      ...commonShape,
      ...contentTypeField,
    })
    .strict();

  const contactsListSchema = z.object({ ...commonShape }).strict();
  const contactInsertSchema = z
    .object({ body: contactBody, ...commonShape, ...contentTypeField })
    .strict();
  const contactIdSchema = z.object({ id: idSchema, ...commonShape }).strict();
  const contactUpdateSchema = z
    .object({ id: idSchema, body: contactBody, ...commonShape, ...contentTypeField })
    .strict();

  const locationsListSchema = z.object({ ...commonShape }).strict();
  const locationGetSchema = z.object({ id: idSchema, ...commonShape }).strict();
  const settingGetSchema = z.object({ id: idSchema, ...commonShape }).strict();

  const subscriptionsListSchema = z.object({ ...commonShape }).strict();
  const subscriptionInsertSchema = z
    .object({ body: subscriptionBody, ...commonShape, ...contentTypeField })
    .strict();
  const subscriptionIdSchema = z.object({ id: idSchema, ...commonShape }).strict();
  const subscriptionUpdateSchema = z
    .object({ id: idSchema, body: subscriptionBody, ...commonShape, ...contentTypeField })
    .strict();

  const timelineListSchema = z.object({ ...timelineQueryShape, ...commonShape }).strict();
  const timelineInsertSchema = z
    .object({ body: timelineBody, ...commonShape, ...contentTypeField })
    .strict();
  const timelineIdSchema = z.object({ id: idSchema, ...commonShape }).strict();
  const timelineUpdateSchema = z
    .object({ id: idSchema, body: timelineBody, ...commonShape, ...contentTypeField })
    .strict();

  const attachmentsListSchema = z.object({ itemId: idSchema, ...commonShape }).strict();
  const attachmentInsertSchema = z
    .object({ itemId: idSchema, body: attachmentBody, ...commonShape, ...contentTypeField })
    .strict();
  const attachmentIdSchema = z
    .object({ itemId: idSchema, attachmentId: idSchema, ...commonShape })
    .strict();

  return [
    {
      name: "accounts_insert",
      description:
        "Inserts a new account for a user into the Android Account Manager (POST /accounts/{userToken}/{accountType}/{accountName}).",
      method: "POST",
      path: "/accounts/{userToken}/{accountType}/{accountName}",
      operationId: "mirror.accounts.insert",
      inputSchema: accountInsertSchema,
      handler: (input) =>
        run(accountInsertSchema, input, async (parsed) =>
          client.insertAccount(
            parsed.userToken,
            parsed.accountType,
            parsed.accountName,
            parsed.body,
            toBodyOptions(parsed)
          )
        ),
    },
    {
      name: "contacts_list",
      description: "Retrieves a list of contacts for the authenticated user (GET /contacts).",
      method: "GET",
      path: "/contacts",
      operationId: "mirror.contacts.list",
      inputSchema: contactsListSchema,
      handler: (input) =>
        run(contactsListSchema, input, async (parsed) => client.listContacts(toOptions(parsed))),
    },
    {
      name: "contacts_insert",
      description: "Inserts a new contact (POST /contacts).",
      method: "POST",
      path: "/contacts",
      operationId: "mirror.contacts.insert",
      inputSchema: contactInsertSchema,
      handler: (input) =>
        run(contactInsertSchema, input, async (parsed) =>
          client.insertContact(parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "contacts_delete",
      description: "Deletes a contact by ID (DELETE /contacts/{id}).",
      method: "DELETE",
      path: "/contacts/{id}",
      operationId: "mirror.contacts.delete",
      inputSchema: contactIdSchema,
      handler: (input) =>
        run(contactIdSchema, input, async (parsed) =>
          client.deleteContact(parsed.id, toOptions(parsed))
        ),
    },
    {
      name: "contacts_get",
      description: "Gets a single contact by ID (GET /contacts/{id}).",
      method: "GET",
      path: "/contacts/{id}",
      operationId: "mirror.contacts.get",
      inputSchema: contactIdSchema,
      handler: (input) =>
        run(contactIdSchema, input, async (parsed) =>
          client.getContact(parsed.id, toOptions(parsed))
        ),
    },
    {
      name: "contacts_patch",
      description: "Updates a contact in place with patch semantics (PATCH /contacts/{id}).",
      method: "PATCH",
      path: "/contacts/{id}",
      operationId: "mirror.contacts.patch",
      inputSchema: contactUpdateSchema,
      handler: (input) =>
        run(contactUpdateSchema, input, async (parsed) =>
          client.patchContact(parsed.id, parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "contacts_update",
      description: "Updates a contact in place (PUT /contacts/{id}).",
      method: "PUT",
      path: "/contacts/{id}",
      operationId: "mirror.contacts.update",
      inputSchema: contactUpdateSchema,
      handler: (input) =>
        run(contactUpdateSchema, input, async (parsed) =>
          client.updateContact(parsed.id, parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "locations_list",
      description: "Retrieves a list of locations for the user (GET /locations).",
      method: "GET",
      path: "/locations",
      operationId: "mirror.locations.list",
      inputSchema: locationsListSchema,
      handler: (input) =>
        run(locationsListSchema, input, async (parsed) => client.listLocations(toOptions(parsed))),
    },
    {
      name: "locations_get",
      description:
        "Gets a single location by ID, or `latest` for the last known location (GET /locations/{id}).",
      method: "GET",
      path: "/locations/{id}",
      operationId: "mirror.locations.get",
      inputSchema: locationGetSchema,
      handler: (input) =>
        run(locationGetSchema, input, async (parsed) =>
          client.getLocation(parsed.id, toOptions(parsed))
        ),
    },
    {
      name: "settings_get",
      description: "Gets a single setting by ID - `locale` or `timezone` (GET /settings/{id}).",
      method: "GET",
      path: "/settings/{id}",
      operationId: "mirror.settings.get",
      inputSchema: settingGetSchema,
      handler: (input) =>
        run(settingGetSchema, input, async (parsed) =>
          client.getSetting(parsed.id, toOptions(parsed))
        ),
    },
    {
      name: "subscriptions_list",
      description:
        "Retrieves a list of subscriptions for the authenticated user (GET /subscriptions).",
      method: "GET",
      path: "/subscriptions",
      operationId: "mirror.subscriptions.list",
      inputSchema: subscriptionsListSchema,
      handler: (input) =>
        run(subscriptionsListSchema, input, async (parsed) =>
          client.listSubscriptions(toOptions(parsed))
        ),
    },
    {
      name: "subscriptions_insert",
      description: "Creates a new subscription (POST /subscriptions).",
      method: "POST",
      path: "/subscriptions",
      operationId: "mirror.subscriptions.insert",
      inputSchema: subscriptionInsertSchema,
      handler: (input) =>
        run(subscriptionInsertSchema, input, async (parsed) =>
          client.insertSubscription(parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "subscriptions_delete",
      description: "Deletes a subscription by ID (DELETE /subscriptions/{id}).",
      method: "DELETE",
      path: "/subscriptions/{id}",
      operationId: "mirror.subscriptions.delete",
      inputSchema: subscriptionIdSchema,
      handler: (input) =>
        run(subscriptionIdSchema, input, async (parsed) =>
          client.deleteSubscription(parsed.id, toOptions(parsed))
        ),
    },
    {
      name: "subscriptions_update",
      description: "Updates an existing subscription in place (PUT /subscriptions/{id}).",
      method: "PUT",
      path: "/subscriptions/{id}",
      operationId: "mirror.subscriptions.update",
      inputSchema: subscriptionUpdateSchema,
      handler: (input) =>
        run(subscriptionUpdateSchema, input, async (parsed) =>
          client.updateSubscription(parsed.id, parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "timeline_list",
      description:
        "Retrieves a list of timeline items, filterable by bundleId, sourceItemId, pinnedOnly, includeDeleted and pageable via maxResults/pageToken (GET /timeline).",
      method: "GET",
      path: "/timeline",
      operationId: "mirror.timeline.list",
      inputSchema: timelineListSchema,
      handler: (input) =>
        run(timelineListSchema, input, async (parsed) =>
          client.listTimeline(
            {
              bundleId: parsed.bundleId,
              includeDeleted: parsed.includeDeleted,
              maxResults: parsed.maxResults,
              orderBy: parsed.orderBy,
              pageToken: parsed.pageToken,
              pinnedOnly: parsed.pinnedOnly,
              sourceItemId: parsed.sourceItemId,
            },
            toOptions(parsed)
          )
        ),
    },
    {
      name: "timeline_insert",
      description: "Inserts a new item into the timeline (POST /timeline).",
      method: "POST",
      path: "/timeline",
      operationId: "mirror.timeline.insert",
      inputSchema: timelineInsertSchema,
      handler: (input) =>
        run(timelineInsertSchema, input, async (parsed) =>
          client.insertTimelineItem(parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "timeline_delete",
      description: "Deletes a timeline item by ID (DELETE /timeline/{id}).",
      method: "DELETE",
      path: "/timeline/{id}",
      operationId: "mirror.timeline.delete",
      inputSchema: timelineIdSchema,
      handler: (input) =>
        run(timelineIdSchema, input, async (parsed) =>
          client.deleteTimelineItem(parsed.id, toOptions(parsed))
        ),
    },
    {
      name: "timeline_get",
      description: "Gets a single timeline item by ID (GET /timeline/{id}).",
      method: "GET",
      path: "/timeline/{id}",
      operationId: "mirror.timeline.get",
      inputSchema: timelineIdSchema,
      handler: (input) =>
        run(timelineIdSchema, input, async (parsed) =>
          client.getTimelineItem(parsed.id, toOptions(parsed))
        ),
    },
    {
      name: "timeline_patch",
      description: "Updates a timeline item in place with patch semantics (PATCH /timeline/{id}).",
      method: "PATCH",
      path: "/timeline/{id}",
      operationId: "mirror.timeline.patch",
      inputSchema: timelineUpdateSchema,
      handler: (input) =>
        run(timelineUpdateSchema, input, async (parsed) =>
          client.patchTimelineItem(parsed.id, parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "timeline_update",
      description: "Updates a timeline item in place (PUT /timeline/{id}).",
      method: "PUT",
      path: "/timeline/{id}",
      operationId: "mirror.timeline.update",
      inputSchema: timelineUpdateSchema,
      handler: (input) =>
        run(timelineUpdateSchema, input, async (parsed) =>
          client.updateTimelineItem(parsed.id, parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "timeline_attachments_list",
      description:
        "Returns a list of attachments for a timeline item (GET /timeline/{itemId}/attachments).",
      method: "GET",
      path: "/timeline/{itemId}/attachments",
      operationId: "mirror.timeline.attachments.list",
      inputSchema: attachmentsListSchema,
      handler: (input) =>
        run(attachmentsListSchema, input, async (parsed) =>
          client.listAttachments(parsed.itemId, toOptions(parsed))
        ),
    },
    {
      name: "timeline_attachments_insert",
      description:
        "Adds a new attachment to a timeline item (POST /timeline/{itemId}/attachments).",
      method: "POST",
      path: "/timeline/{itemId}/attachments",
      operationId: "mirror.timeline.attachments.insert",
      inputSchema: attachmentInsertSchema,
      handler: (input) =>
        run(attachmentInsertSchema, input, async (parsed) =>
          client.insertAttachment(parsed.itemId, parsed.body, toBodyOptions(parsed))
        ),
    },
    {
      name: "timeline_attachments_delete",
      description:
        "Deletes an attachment from a timeline item (DELETE /timeline/{itemId}/attachments/{attachmentId}).",
      method: "DELETE",
      path: "/timeline/{itemId}/attachments/{attachmentId}",
      operationId: "mirror.timeline.attachments.delete",
      inputSchema: attachmentIdSchema,
      handler: (input) =>
        run(attachmentIdSchema, input, async (parsed) =>
          client.deleteAttachment(parsed.itemId, parsed.attachmentId, toOptions(parsed))
        ),
    },
    {
      name: "timeline_attachments_get",
      description:
        "Retrieves an attachment on a timeline item by item ID and attachment ID (GET /timeline/{itemId}/attachments/{attachmentId}).",
      method: "GET",
      path: "/timeline/{itemId}/attachments/{attachmentId}",
      operationId: "mirror.timeline.attachments.get",
      inputSchema: attachmentIdSchema,
      handler: (input) =>
        run(attachmentIdSchema, input, async (parsed) =>
          client.getAttachment(parsed.itemId, parsed.attachmentId, toOptions(parsed))
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: MirrorClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new MirrorClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new MirrorClient());

export type { ClientOptions };
