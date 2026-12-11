/**
 * Semantic MCP server for the ExaVault 2.0 REST API.
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link ExaVaultClient}.
 */
import { z } from "zod";
import {
  ExaVaultClient,
  type AccountQuery,
  type AddEmailListBody,
  type AddFolderBody,
  type AddNotificationBody,
  type AddShareBody,
  type AddSSHKeyBody,
  type AddUserBody,
  type AddWebhookBody,
  type ClientConfig,
  type CompressFilesBody,
  type CopyResourcesBody,
  type DeleteResourcesBody,
  type DownloadQuery,
  type ExtractFilesBody,
  type FormByShareHashQuery,
  type FormQuery,
  type EntriesQuery,
  type Json,
  type ListQuery,
  type MoveResourcesBody,
  type NotificationListQuery,
  type PreviewQuery,
  type ResourceQuery,
  type SearchResourceQuery,
  type SendReferralEmailBody,
  type SessionLogQuery,
  type ShareListQuery,
  type SSHKeyListQuery,
  type UpdateAccountBody,
  type UpdateEmailListBody,
  type UpdateFormByIdBody,
  type UpdateNotificationBody,
  type UpdateResourceByIdBody,
  type UpdateShareBody,
  type UpdateUserBody,
  type UploadQuery,
  type UserListQuery,
  type WebhookLogQuery,
} from "./client.js";
import { assertSafePayload } from "./security.js";

const MAX_TEXT_LENGTH = 65_536;
const MAX_COLLECTION_LENGTH = 1_000;

const text = (max: number = MAX_TEXT_LENGTH) => z.string().max(max);

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string().max(MAX_TEXT_LENGTH),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema).max(MAX_COLLECTION_LENGTH),
    z.record(jsonSchema),
  ])
);

const idInt = z.number().int().describe("Numeric record identifier.");
const idStr = text(256).min(1).describe("String record identifier.");
const include = text(1_024).optional().describe("Comma separated list of related records to include in the response.");

const pageShape = {
  offset: z.number().int().min(0).optional().describe("Records to skip before returning results."),
  limit: z.number().int().min(1).max(MAX_COLLECTION_LENGTH).optional().describe("Maximum number of records to return."),
  sort: text(1_024).optional().describe("Comma separated sort fields; prefix with '-' for descending order."),
};

const permissionsSchema = z
  .object({
    changePassword: z.boolean().optional(),
    delete: z.boolean().optional(),
    deleteFormData: z.boolean().optional(),
    download: z.boolean().optional(),
    list: z.boolean().optional(),
    modify: z.boolean().optional(),
    notification: z.boolean().optional(),
    share: z.boolean().optional(),
    upload: z.boolean().optional(),
    viewFormData: z.boolean().optional(),
  })
  .strict();

const accessModeSchema = z
  .object({
    delete: z.boolean().optional(),
    download: z.boolean().optional(),
    modify: z.boolean().optional(),
    upload: z.boolean().optional(),
  })
  .strict();

const accountUpdateSchema = z
  .object({
    accountOnboarding: z.boolean().optional(),
    allowedIpRanges: z
      .array(z.object({ ipStart: text(64).optional(), ipEnd: text(64).optional() }).strict())
      .max(MAX_COLLECTION_LENGTH)
      .optional(),
    brandingSettings: z
      .object({
        companyName: text(256).optional(),
        customEmail: text(320).optional(),
        theme: text(256).optional(),
      })
      .strict()
      .optional(),
    complexPasswords: z.boolean().optional(),
    customSignature: z.string().optional(),
    emailContent: z.string().optional(),
    emailSubject: text(998).optional(),
    externalDomain: text(253).optional(),
    quota: z
      .object({
        noticeEnabled: z.boolean().optional(),
        noticeThreshold: z.number().int().optional(),
        transactionsNoticeEnabled: z.boolean().optional(),
        transactionsNoticeThreshold: z.number().int().optional(),
      })
      .strict()
      .optional(),
    secureOnly: z.boolean().optional(),
    showReferralLinks: z.boolean().optional(),
  })
  .strict();

const notificationBodySchema = z
  .object({
    type: z.enum(["file", "folder"]),
    resource: text().min(1),
    action: z.enum(["upload", "download", "delete", "all"]),
    usernames: z.array(text(256)).max(MAX_COLLECTION_LENGTH),
    sendEmail: z.boolean(),
    message: z.string().optional(),
    recipients: z.array(text(320)).max(MAX_COLLECTION_LENGTH).optional(),
  })
  .strict();

const updateNotificationSchema = z
  .object({
    action: z.enum(["upload", "download", "delete", "all"]).optional(),
    message: z.string().optional(),
    recipients: z.array(text(320)).max(MAX_COLLECTION_LENGTH).optional(),
    sendEmail: z.boolean().optional(),
    usernames: z.array(text(256)).max(MAX_COLLECTION_LENGTH).optional(),
  })
  .strict();

const shareRecipientSchema = z.object({ email: text(320).optional(), type: text(64).optional() }).strict();

const shareBodyShape = {
  name: text(256).min(1).describe("Name of the share, visible to recipients."),
  accessMode: accessModeSchema.optional(),
  embed: z.boolean().optional(),
  expiration: text(64).optional().describe("Expiration timestamp in ISO-8601 format."),
  fileDropCreateFolders: z.boolean().optional(),
  hasNotification: z.boolean().optional(),
  isPublic: z.boolean().optional(),
  messageBody: z.string().max(MAX_TEXT_LENGTH).nullable().optional(),
  messageSubject: text(998).optional(),
  notificationEmails: z.array(text(320)).max(MAX_COLLECTION_LENGTH).optional(),
  password: z.string().max(1_024).nullable().optional(),
  recipients: z.array(shareRecipientSchema).max(MAX_COLLECTION_LENGTH).optional(),
  requireEmail: z.boolean().optional(),
  resources: z.array(text()).max(MAX_COLLECTION_LENGTH).optional(),
};

const addShareSchema = z
  .object({
    ...shareBodyShape,
    type: z.enum(["shared_folder", "receive", "send"]),
    sendingLocalFiles: z.boolean().optional(),
  })
  .strict();

const updateShareSchema = z.object({ ...shareBodyShape, status: z.number().int().optional() }).strict();

const webhookTriggersSchema = z
  .object({
    resources: z
      .object({
        compress: z.boolean().optional(),
        copy: z.boolean().optional(),
        createFolder: z.boolean().optional(),
        delete: z.boolean().optional(),
        download: z.boolean().optional(),
        extract: z.boolean().optional(),
        move: z.boolean().optional(),
        rename: z.boolean().optional(),
        upload: z.boolean().optional(),
      })
      .strict()
      .optional(),
    shares: z.object({ formSubmit: z.boolean().optional() }).strict().optional(),
  })
  .strict();

const addWebhookSchema = z
  .object({
    endpointUrl: text(2_048).min(1),
    resource: text().optional(),
    responseVersion: z.enum(["v1", "v2"]).optional(),
    triggers: webhookTriggersSchema.optional(),
  })
  .strict();

const addUserSchema = z
  .object({
    username: text(256).min(1),
    homeResource: text().min(1),
    email: text(320).min(1),
    password: z.string().min(1).max(1_024),
    role: z.enum(["user", "admin"]),
    permissions: permissionsSchema,
    timeZone: text(64).min(1),
    expiration: text(64).optional(),
    locked: z.boolean().optional(),
    nickname: text(256).optional(),
    onboarding: z.boolean().optional(),
    welcomeEmail: z.boolean().optional(),
  })
  .strict();

const updateUserSchema = z
  .object({
    email: text(320).optional(),
    expiration: text(64).optional(),
    homeResource: text().optional(),
    locked: z.boolean().optional(),
    nickname: text(256).optional(),
    onboarding: z.boolean().optional(),
    password: z.string().max(1_024).optional(),
    permissions: permissionsSchema.optional(),
    role: z.enum(["user", "admin"]).optional(),
    timeZone: text(64).optional(),
    username: text(256).optional(),
  })
  .strict();

const formUpdateSchema = z
  .object({
    cssStyles: z.string().optional(),
    elements: z
      .array(
        z
          .object({
            id: z.number().int().optional(),
            name: text(256).optional(),
            order: z.number().int().optional(),
            settings: z
              .object({
                isRequired: z.boolean().optional(),
                senderEmail: z.boolean().optional(),
                useAsFolderName: z.boolean().optional(),
              })
              .strict()
              .optional(),
            type: z.enum(["name", "email", "text", "textarea", "upload_area"]).optional(),
          })
          .strict()
      )
      .max(MAX_COLLECTION_LENGTH)
      .optional(),
    formDescription: z.string().optional(),
    submitButtonText: text(256).optional(),
    successMessage: z.string().optional(),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: ExaVaultClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      assertSafePayload(input);
      const parsed = definition.inputSchema.parse(input);
      assertSafePayload(parsed);
      return definition.handler(parsed, context);
    },
  };
}

interface IncludeInput {
  readonly include?: string;
}

interface IdInput {
  readonly id: number;
}

interface StrIdInput {
  readonly id: string;
}

const includeSchema = z.object({ include }).strict();
const idSchema = z.object({ id: idInt }).strict();
const strIdSchema = z.object({ id: idStr }).strict();

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "exavault_getAccount",
    description: "Get settings for your account, such as space usage, webhook settings and IP restrictions.",
    method: "GET",
    path: "/account",
    operationId: "getAccount",
    inputSchema: includeSchema,
    handler: (input: IncludeInput, { client }) => client.getAccount(toAccountQuery(input)),
  }),
  defineTool({
    name: "exavault_updateAccount",
    description: "Update account settings such as welcome email content, IP restrictions and webhooks.",
    method: "PATCH",
    path: "/account",
    operationId: "updateAccount",
    inputSchema: accountUpdateSchema,
    handler: (input: UpdateAccountBody, { client }) => client.updateAccount(input),
  }),
  defineTool({
    name: "exavault_getSessionLogs",
    description: "Returns the detailed session activity logs for your account, optionally filtered.",
    method: "GET",
    path: "/activity/session",
    operationId: "getSessionLogs",
    inputSchema: z
      .object({
        startDate: text(64).optional(),
        endDate: text(64).optional(),
        ipAddress: text(64).optional(),
        username: text(256).optional(),
        path: text().optional(),
        type: text(64).optional(),
        ...pageShape,
      })
      .strict(),
    handler: (input: SessionLogQuery, { client }) => client.getSessionLogs(input),
  }),
  defineTool({
    name: "exavault_getWebhookLogs",
    description: "Returns the outbound webhook logs for your account, optionally filtered.",
    method: "GET",
    path: "/activity/webhooks",
    operationId: "getWebhookLogs",
    inputSchema: z
      .object({
        startDate: text(64).optional(),
        endDate: text(64).optional(),
        endpointUrl: text(2_048).optional(),
        event: text(64).optional(),
        statusCode: z.number().int().optional(),
        resourcePath: text().optional(),
        username: text(256).optional(),
        ...pageShape,
      })
      .strict(),
    handler: (input: WebhookLogQuery, { client }) => client.getWebhookLogs(input),
  }),
  defineTool({
    name: "exavault_getEmailLists",
    description: "List all email groups for the authenticated user.",
    method: "GET",
    path: "/email-lists",
    operationId: "getEmailLists",
    inputSchema: includeSchema,
    handler: (input: IncludeInput, { client }) => client.getEmailLists(input),
  }),
  defineTool({
    name: "exavault_addEmailList",
    description: "Create a new email list used to send files or share folders with a group.",
    method: "POST",
    path: "/email-lists",
    operationId: "addEmailList",
    inputSchema: z
      .object({
        name: text(256).min(1),
        emails: z.array(text(320)).max(MAX_COLLECTION_LENGTH).describe("Email addresses in the list."),
      })
      .strict(),
    handler: (input: AddEmailListBody, { client }) => client.addEmailList(input),
  }),
  defineTool({
    name: "exavault_deleteEmailListById",
    description: "Permanently delete an email group with the given id.",
    method: "DELETE",
    path: "/email-lists/{id}",
    operationId: "deleteEmailListById",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.deleteEmailListById(input.id),
  }),
  defineTool({
    name: "exavault_getEmailListById",
    description: "Retrieve the details of a specific email list.",
    method: "GET",
    path: "/email-lists/{id}",
    operationId: "getEmailListById",
    inputSchema: z.object({ id: idInt, include }).strict(),
    handler: (input: IdInput & IncludeInput, { client }) =>
      client.getEmailListById(input.id, { include: input.include }),
  }),
  defineTool({
    name: "exavault_updateEmailListById",
    description: "Replace the name and members of an email list.",
    method: "PATCH",
    path: "/email-lists/{id}",
    operationId: "updateEmailListById",
    inputSchema: z
      .object({
        id: idInt,
        name: text(256).optional(),
        emails: z.array(text(320)).max(MAX_COLLECTION_LENGTH).optional(),
      })
      .strict(),
    handler: (input: UpdateEmailListBody & IdInput, { client }) => {
      const { id, ...body } = input;
      return client.updateEmailListById(id, body);
    },
  }),
  defineTool({
    name: "exavault_sendReferralEmail",
    description: "Send a referral invitation email to the given addresses.",
    method: "POST",
    path: "/email/referral",
    operationId: "sendReferralEmail",
    inputSchema: z
      .object({
        emails: z.array(text(320)).max(MAX_COLLECTION_LENGTH),
        message: z.string().max(MAX_TEXT_LENGTH),
      })
      .strict(),
    handler: (input: SendReferralEmailBody, { client }) => client.sendReferralEmail(input),
  }),
  defineTool({
    name: "exavault_sendWelcomeEmail",
    description: "Resend the welcome email to a specific user.",
    method: "POST",
    path: "/email/welcome/{username}",
    operationId: "sendWelcomeEmail",
    inputSchema: z.object({ username: text(256).min(1) }).strict(),
    handler: (input: { username: string }, { client }) => client.sendWelcomeEmail(input.username),
  }),
  defineTool({
    name: "exavault_getFormByShareHash",
    description: "Get the file upload form assigned to a receive folder by its share hash.",
    method: "GET",
    path: "/forms",
    operationId: "getFormByShareHash",
    inputSchema: z.object({ shareHash: text(256).min(1), include: z.enum(["share"]).optional() }).strict(),
    handler: (input: FormByShareHashQuery, { client }) => client.getFormByShareHash(input),
  }),
  defineTool({
    name: "exavault_deleteFormMessageById",
    description: "Delete a form submission entry record.",
    method: "DELETE",
    path: "/forms/entries/{id}",
    operationId: "deleteFormMessageById",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.deleteFormMessageById(input.id),
  }),
  defineTool({
    name: "exavault_getFormEntries",
    description: "Returns the form data entries for a specific form of a receive folder.",
    method: "GET",
    path: "/forms/entries/{id}",
    operationId: "getFormEntries",
    inputSchema: z.object({ id: idInt, limit: pageShape.limit, offset: pageShape.offset }).strict(),
    handler: (input: EntriesQuery & IdInput, { client }) =>
      client.getFormEntries(input.id, { limit: input.limit, offset: input.offset }),
  }),
  defineTool({
    name: "exavault_getFormById",
    description: "Get the receive folder form by its numeric id.",
    method: "GET",
    path: "/forms/{id}",
    operationId: "getFormById",
    inputSchema: z.object({ id: idInt, include }).strict(),
    handler: (input: FormQuery & IdInput, { client }) => client.getFormById(input.id, { include: input.include }),
  }),
  defineTool({
    name: "exavault_updateFormById",
    description: "Replace the parameters, fields and styling of an existing form.",
    method: "PATCH",
    path: "/forms/{id}",
    operationId: "updateFormById",
    inputSchema: formUpdateSchema.extend({ id: idInt }).strict(),
    handler: (input: UpdateFormByIdBody & IdInput, { client }) => {
      const { id, ...body } = input;
      return client.updateFormById(id, body);
    },
  }),
  defineTool({
    name: "exavault_listNotifications",
    description: "Get a list of all notifications you have access to.",
    method: "GET",
    path: "/notifications",
    operationId: "listNotifications",
    inputSchema: z
      .object({
        type: z.enum(["file", "folder", "shared_folder", "send_receipt", "share_receipt", "file_drop"]).optional(),
        offset: z.number().int().min(0).optional(),
        sort: text(1_024).optional(),
        limit: z.number().int().min(1).max(MAX_COLLECTION_LENGTH).optional(),
        include: z.enum(["resource", "share", "user"]).optional(),
        action: z.enum(["connect", "download", "upload", "delete", "all"]).optional(),
      })
      .strict(),
    handler: (input: NotificationListQuery, { client }) => client.listNotifications(input),
  }),
  defineTool({
    name: "exavault_addNotification",
    description: "Create a new notification for a resource in your account.",
    method: "POST",
    path: "/notifications",
    operationId: "addNotification",
    inputSchema: notificationBodySchema,
    handler: (input: AddNotificationBody, { client }) => client.addNotification(input),
  }),
  defineTool({
    name: "exavault_deleteNotificationById",
    description: "Delete a notification without deleting the underlying resource.",
    method: "DELETE",
    path: "/notifications/{id}",
    operationId: "deleteNotificationById",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.deleteNotificationById(input.id),
  }),
  defineTool({
    name: "exavault_getNotificationById",
    description: "Get the details of a single notification including path, triggers and recipients.",
    method: "GET",
    path: "/notifications/{id}",
    operationId: "getNotificationById",
    inputSchema: z.object({ id: idInt, include }).strict(),
    handler: (input: IdInput & IncludeInput, { client }) =>
      client.getNotificationById(input.id, { include: input.include }),
  }),
  defineTool({
    name: "exavault_updateNotificationById",
    description: "Update an existing notification's action, recipients or message.",
    method: "PATCH",
    path: "/notifications/{id}",
    operationId: "updateNotificationById",
    inputSchema: updateNotificationSchema.extend({ id: idInt }).strict(),
    handler: (input: UpdateNotificationBody & IdInput, { client }) => {
      const { id, ...body } = input;
      return client.updateNotificationById(id, body);
    },
  }),
  defineTool({
    name: "exavault_resendInvitationsForShare",
    description: "Resend invitations to one or all recipients attached to a share.",
    method: "POST",
    path: "/recipients/shares/invites/{shareId}",
    operationId: "resendInvitationsForShare",
    inputSchema: z.object({ shareId: z.number().int(), recipientId: z.number().int().optional() }).strict(),
    handler: (input: { shareId: number; recipientId?: number }, { client }) => {
      const { shareId, recipientId } = input;
      return client.resendInvitationsForShare(shareId, recipientId === undefined ? undefined : { recipientId });
    },
  }),
  defineTool({
    name: "exavault_deleteResources",
    description: "Delete multiple file or folder resources in one request.",
    method: "DELETE",
    path: "/resources",
    operationId: "deleteResources",
    inputSchema: z.object({ resources: z.array(text()).min(1).max(MAX_COLLECTION_LENGTH) }).strict(),
    handler: (input: DeleteResourcesBody, { client }) => client.deleteResources(input),
  }),
  defineTool({
    name: "exavault_getResourceInfo",
    description: "Returns details for the specified file or folder resource.",
    method: "GET",
    path: "/resources",
    operationId: "getResourceInfo",
    inputSchema: z.object({ resource: text().min(1), include }).strict(),
    handler: (input: ResourceQuery, { client }) => client.getResourceInfo(input),
  }),
  defineTool({
    name: "exavault_addFolder",
    description: "Create a new empty folder at the specified path.",
    method: "POST",
    path: "/resources",
    operationId: "addFolder",
    inputSchema: z
      .object({ path: text().optional(), name: text(256).optional(), parentResource: text().optional() })
      .strict(),
    handler: (input: AddFolderBody, { client }) => client.addFolder(input),
  }),
  defineTool({
    name: "exavault_compressFiles",
    description: "Create a zip archive from a set of resources.",
    method: "POST",
    path: "/resources/compress",
    operationId: "compressFiles",
    inputSchema: z
      .object({
        resources: z.array(text()).min(1).max(MAX_COLLECTION_LENGTH),
        archiveName: text(256).optional(),
        parentResource: text().optional(),
      })
      .strict(),
    handler: (input: CompressFilesBody, { client }) => client.compressFiles(input),
  }),
  defineTool({
    name: "exavault_copyResources",
    description: "Copy files or folders to a destination folder.",
    method: "POST",
    path: "/resources/copy",
    operationId: "copyResources",
    inputSchema: z
      .object({
        resources: z.array(text()).min(1).max(MAX_COLLECTION_LENGTH),
        parentResource: text().min(1),
      })
      .strict(),
    handler: (input: CopyResourcesBody, { client }) => client.copyResources(input),
  }),
  defineTool({
    name: "exavault_download",
    description: "Download one or more resources; multiple files are zipped before download.",
    method: "GET",
    path: "/resources/download",
    operationId: "download",
    inputSchema: z
      .object({
        "resources[]": z
          .array(text())
          .min(1)
          .max(MAX_COLLECTION_LENGTH)
          .describe("Paths of files or folders to download."),
        downloadArchiveName: text(256).optional(),
      })
      .strict(),
    handler: (input: DownloadQuery, { client }) => client.download(input),
  }),
  defineTool({
    name: "exavault_extractFiles",
    description: "Extract the contents of a zip archive into a directory.",
    method: "POST",
    path: "/resources/extract",
    operationId: "extractFiles",
    inputSchema: z.object({ resource: text().min(1), parentResource: text().min(1) }).strict(),
    handler: (input: ExtractFilesBody, { client }) => client.extractFiles(input),
  }),
  defineTool({
    name: "exavault_listResources",
    description: "List files and folders, optionally searching by wildcard name.",
    method: "GET",
    path: "/resources/list",
    operationId: "listResources",
    inputSchema: z
      .object({
        resource: text().min(1),
        name: text(256).optional(),
        type: text(64).optional(),
        include,
        ...pageShape,
      })
      .strict(),
    handler: (input: SearchResourceQuery, { client }) => client.listResources(input),
  }),
  defineTool({
    name: "exavault_listResourceContents",
    description: "List the contents of a folder by parent resource id.",
    method: "GET",
    path: "/resources/list/{id}",
    operationId: "listResourceContents",
    inputSchema: z.object({ id: idInt, type: text(64).optional(), include, ...pageShape }).strict(),
    handler: (input: ListQuery & IdInput, { client }) => {
      const { id, ...query } = input;
      return client.listResourceContents(id, query);
    },
  }),
  defineTool({
    name: "exavault_moveResources",
    description: "Move files or folders to a destination folder.",
    method: "POST",
    path: "/resources/move",
    operationId: "moveResources",
    inputSchema: z
      .object({
        resources: z.array(text()).min(1).max(MAX_COLLECTION_LENGTH),
        parentResource: text().min(1),
      })
      .strict(),
    handler: (input: MoveResourcesBody, { client }) => client.moveResources(input),
  }),
  defineTool({
    name: "exavault_getPreviewImage",
    description: "Returns a resized base64 image preview of a supported document.",
    method: "GET",
    path: "/resources/preview",
    operationId: "getPreviewImage",
    inputSchema: z
      .object({
        resource: text().min(1),
        size: z.enum(["small", "medium", "large"]),
        width: z.number().int().optional(),
        height: z.number().int().optional(),
        page: z.number().int().min(0).optional(),
      })
      .strict(),
    handler: (input: PreviewQuery, { client }) => client.getPreviewImage(input),
  }),
  defineTool({
    name: "exavault_uploadFile",
    description: "Upload a UTF-8 text file to a destination path, optionally resuming.",
    method: "POST",
    path: "/resources/upload",
    operationId: "uploadFile",
    inputSchema: z
      .object({
        path: text().min(1),
        fileSize: z.number().int().min(0),
        content: z.string().max(MAX_TEXT_LENGTH).describe("Text content of the file to upload."),
        filename: text(256).optional(),
        resume: z.boolean().optional(),
        allowOverwrite: z.boolean().optional(),
        offsetBytes: z.number().int().min(0).optional(),
      })
      .strict(),
    handler: (input: UploadQuery & { content: string; filename?: string }, { client }) => {
      const { content, filename, ...query } = input;
      return client.uploadFile(query, new Blob([content], { type: "text/plain" }), filename);
    },
  }),
  defineTool({
    name: "exavault_deleteResourceById",
    description: "Delete a single file or folder resource by id.",
    method: "DELETE",
    path: "/resources/{id}",
    operationId: "deleteResourceById",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.deleteResourceById(input.id),
  }),
  defineTool({
    name: "exavault_getResourceInfoById",
    description: "Returns metadata for a file or folder by resource id.",
    method: "GET",
    path: "/resources/{id}",
    operationId: "getResourceInfoById",
    inputSchema: z.object({ id: idInt, include }).strict(),
    handler: (input: IdInput & IncludeInput, { client }) =>
      client.getResourceInfoById(input.id, { include: input.include }),
  }),
  defineTool({
    name: "exavault_updateResourceById",
    description: "Rename a file or folder resource.",
    method: "PATCH",
    path: "/resources/{id}",
    operationId: "updateResourceById",
    inputSchema: z.object({ id: idInt, name: text(256).min(1) }).strict(),
    handler: (input: UpdateResourceByIdBody & IdInput, { client }) => {
      const { id, ...body } = input;
      return client.updateResourceById(id, body);
    },
  }),
  defineTool({
    name: "exavault_listShares",
    description: "Get a list of shares visible to the authenticated user.",
    method: "GET",
    path: "/shares",
    operationId: "listShares",
    inputSchema: z
      .object({
        offset: pageShape.offset,
        limit: pageShape.limit,
        sort: z.enum(["created", "-created"]).optional(),
        scope: z.enum(["all", "active", "currentUser"]).optional(),
        type: z.enum(["receive", "shared_folder", "send"]).optional(),
        include,
        name: text(256).optional(),
        recipient: text(320).optional(),
        message: z.string().max(MAX_TEXT_LENGTH).optional(),
        username: text(256).optional(),
        search: text(1_024).optional(),
      })
      .strict(),
    handler: (input: ShareListQuery, { client }) => client.listShares(input),
  }),
  defineTool({
    name: "exavault_addShare",
    description: "Creates a new shared folder, send or receive share.",
    method: "POST",
    path: "/shares",
    operationId: "addShare",
    inputSchema: addShareSchema,
    handler: (input: AddShareBody, { client }) => client.addShare(input),
  }),
  defineTool({
    name: "exavault_completeDirectSend",
    description: "Finish a send share after uploading local files, triggering invitations.",
    method: "POST",
    path: "/shares/complete-send/{id}",
    operationId: "completeDirectSend",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.completeDirectSend(input.id),
  }),
  defineTool({
    name: "exavault_deleteShareById",
    description: "Deactivate a share by id.",
    method: "DELETE",
    path: "/shares/{id}",
    operationId: "deleteShareById",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.deleteShareById(input.id),
  }),
  defineTool({
    name: "exavault_getShareById",
    description: "Get the details of a specific share.",
    method: "GET",
    path: "/shares/{id}",
    operationId: "getShareById",
    inputSchema: z.object({ id: idInt, include }).strict(),
    handler: (input: IdInput & IncludeInput, { client }) => client.getShareById(input.id, { include: input.include }),
  }),
  defineTool({
    name: "exavault_updateShareById",
    description: "Change the settings and recipients of an active share.",
    method: "PATCH",
    path: "/shares/{id}",
    operationId: "updateShareById",
    inputSchema: updateShareSchema.extend({ id: idInt }).strict(),
    handler: (input: UpdateShareBody & IdInput, { client }) => {
      const { id, ...body } = input;
      return client.updateShareById(id, body);
    },
  }),
  defineTool({
    name: "exavault_getSSHKeysList",
    description: "Returns a list of SSH keys within the account, optionally for one user.",
    method: "GET",
    path: "/ssh-keys",
    operationId: "getSSHKeysList",
    inputSchema: z
      .object({
        userId: text(64).optional(),
        limit: z.number().int().max(MAX_COLLECTION_LENGTH).optional(),
        offset: z.number().int().min(0).optional(),
      })
      .strict(),
    handler: (input: SSHKeyListQuery, { client }) => client.getSSHKeysList(input),
  }),
  defineTool({
    name: "exavault_addSSHKey",
    description: "Create a new SSH key for a user.",
    method: "POST",
    path: "/ssh-keys",
    operationId: "addSSHKey",
    inputSchema: z.object({ userId: z.number().int(), publicKey: text(16_384).min(1) }).strict(),
    handler: (input: AddSSHKeyBody, { client }) => client.addSSHKey(input),
  }),
  defineTool({
    name: "exavault_deleteSSHKey",
    description: "Delete the specified SSH key.",
    method: "DELETE",
    path: "/ssh-keys/{id}",
    operationId: "deleteSSHKey",
    inputSchema: strIdSchema,
    handler: (input: StrIdInput, { client }) => client.deleteSSHKey(input.id),
  }),
  defineTool({
    name: "exavault_getSSHKey",
    description: "Return the information for a single SSH key.",
    method: "GET",
    path: "/ssh-keys/{id}",
    operationId: "getSSHKey",
    inputSchema: strIdSchema,
    handler: (input: StrIdInput, { client }) => client.getSSHKey(input.id),
  }),
  defineTool({
    name: "exavault_listUsers",
    description: "Get a list of the users in your account, with optional filters.",
    method: "GET",
    path: "/users",
    operationId: "listUsers",
    inputSchema: z
      .object({
        username: text(256).optional(),
        homeResource: text().optional(),
        nickname: text(256).optional(),
        email: text(320).optional(),
        role: text(64).optional(),
        status: z.number().int().optional(),
        search: text(1_024).optional(),
        ...pageShape,
        include,
      })
      .strict(),
    handler: (input: UserListQuery, { client }) => client.listUsers(input),
  }),
  defineTool({
    name: "exavault_addUser",
    description: "Adds a new user to the account with a role, home directory and permissions.",
    method: "POST",
    path: "/users",
    operationId: "addUser",
    inputSchema: addUserSchema,
    handler: (input: AddUserBody, { client }) => client.addUser(input),
  }),
  defineTool({
    name: "exavault_deleteUser",
    description: "Delete a user from the account without deleting their files.",
    method: "DELETE",
    path: "/users/{id}",
    operationId: "deleteUser",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.deleteUser(input.id),
  }),
  defineTool({
    name: "exavault_getUserById",
    description: "Get the details for a specific user.",
    method: "GET",
    path: "/users/{id}",
    operationId: "getUserById",
    inputSchema: z.object({ id: idInt, include }).strict(),
    handler: (input: IdInput & IncludeInput, { client }) => client.getUserById(input.id, { include: input.include }),
  }),
  defineTool({
    name: "exavault_updateUser",
    description: "Updates the settings for a user identified by internal id.",
    method: "PATCH",
    path: "/users/{id}",
    operationId: "updateUser",
    inputSchema: updateUserSchema.extend({ id: idInt }).strict(),
    handler: (input: UpdateUserBody & IdInput, { client }) => {
      const { id, ...body } = input;
      return client.updateUser(id, body);
    },
  }),
  defineTool({
    name: "exavault_getWehooksList",
    description: "Returns a list of webhooks configured on the account.",
    method: "GET",
    path: "/webhooks",
    operationId: "getWehooksList",
    inputSchema: z.object({ offset: pageShape.offset, limit: pageShape.limit, include }).strict(),
    handler: (input: { offset?: number; limit?: number; include?: string }, { client }) =>
      client.getWehooksList(input),
  }),
  defineTool({
    name: "exavault_addWebhook",
    description: "Create a new webhook with an endpoint URL, resource and triggers.",
    method: "POST",
    path: "/webhooks",
    operationId: "addWebhook",
    inputSchema: addWebhookSchema,
    handler: (input: AddWebhookBody, { client }) => client.addWebhook(input),
  }),
  defineTool({
    name: "exavault_regenerateWebhookToken",
    description: "Regenerate the security token of a webhook.",
    method: "POST",
    path: "/webhooks/regenerate-token/{id}",
    operationId: "regenerateWebhookToken",
    inputSchema: strIdSchema,
    handler: (input: StrIdInput, { client }) => client.regenerateWebhookToken(input.id),
  }),
  defineTool({
    name: "exavault_resendWebhookActivityEntry",
    description: "Resend a previously sent webhook message by activity id.",
    method: "POST",
    path: "/webhooks/resend/{activityId}",
    operationId: "resendWebhookActivityEntry",
    inputSchema: z.object({ activityId: text(256).min(1) }).strict(),
    handler: (input: { activityId: string }, { client }) => client.resendWebhookActivityEntry(input.activityId),
  }),
  defineTool({
    name: "exavault_deleteWebhook",
    description: "Delete the specified webhook.",
    method: "DELETE",
    path: "/webhooks/{id}",
    operationId: "deleteWebhook",
    inputSchema: idSchema,
    handler: (input: IdInput, { client }) => client.deleteWebhook(input.id),
  }),
  defineTool({
    name: "exavault_getWebhookById",
    description: "Returns the metadata for a specific webhook.",
    method: "GET",
    path: "/webhooks/{id}",
    operationId: "getWebhookById",
    inputSchema: z.object({ id: idInt, include }).strict(),
    handler: (input: IdInput & IncludeInput, { client }) => client.getWebhookById(input.id, { include: input.include }),
  }),
  defineTool({
    name: "exavault_updateWebhook",
    description: "Update the endpoint, resource, version or triggers of a webhook.",
    method: "PATCH",
    path: "/webhooks/{id}",
    operationId: "updateWebhook",
    inputSchema: addWebhookSchema.extend({ id: idInt }).strict(),
    handler: (input: AddWebhookBody & IdInput, { client }) => {
      const { id, ...body } = input;
      return client.updateWebhook(id, body);
    },
  }),
];

function toAccountQuery(input: IncludeInput): AccountQuery {
  return { include: input.include };
}

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new ExaVaultClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema }));
}

export const jsonValueSchema = jsonSchema;
