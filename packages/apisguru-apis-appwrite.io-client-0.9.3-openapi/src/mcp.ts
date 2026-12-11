/**
 * Semantic MCP (Model Context Protocol) server surface for the Appwrite API.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link AppwriteClient}.
 */
import { z } from "zod";
import { AppwriteClient } from "./client";

/** A single MCP tool exposing one Appwrite operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AppwriteClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AppwriteClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: AppwriteClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const id = (label: string) => z.string().min(1).max(128).describe(label);

const sessionId = id("Session unique ID, or the string 'current'");
const provider = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9]+$/, "Provider codes are alphanumeric")
  .describe("OAuth2 provider code, e.g. github");
const avatarCode = z.string().min(1).max(64).describe("Icon code, e.g. aa or amex");
const collectionId = id("Collection unique ID");
const documentId = id("Document unique ID");
const functionId = id("Function unique ID");
const executionId = id("Execution unique ID");
const fileId = id("File unique ID");
const teamId = id("Team unique ID");
const membershipId = id("Membership unique ID");

const imageQuery = {
  width: z.number().int().min(0).max(2000).optional().describe("Image width in pixels"),
  height: z.number().int().min(0).max(2000).optional().describe("Image height in pixels"),
  quality: z.number().int().min(0).max(100).optional().describe("Image quality percentage"),
};

const listQuery = {
  search: z.string().max(256).optional().describe("Free text search term"),
  limit: z.number().int().min(1).max(100).optional().describe("Maximum number of results"),
  offset: z.number().int().min(0).optional().describe("Pagination offset"),
  orderType: z.enum(["ASC", "DESC"]).optional().describe("Sort direction"),
};

const prefs = z.record(z.string(), z.unknown()).describe("Preferences key-value object");
const dataObject = z.record(z.string(), z.unknown()).describe("Document data as JSON object");
const permissions = z.array(z.string().min(1)).describe("Permission strings such as 'user:ID' or 'role:all'");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "account_delete",
    description: "Permanently blocks the currently logged in user account.",
    method: "DELETE",
    path: "/account",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountDelete(),
  }),
  defineTool({
    name: "account_get",
    description: "Returns the currently logged in user as a JSON object.",
    method: "GET",
    path: "/account",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountGet(),
  }),
  defineTool({
    name: "account_create",
    description: "Registers a new user account in the current project.",
    method: "POST",
    path: "/account",
    inputSchema: z
      .object({
        email: z.string().email().describe("User email address"),
        password: z.string().min(6).max(32).describe("User password"),
        name: z.string().max(128).optional().describe("User name"),
      })
      .strict(),
    handler: (input, client) => client.accountCreate(input),
  }),
  defineTool({
    name: "account_update_email",
    description: "Updates the logged in user email address and resets email verification.",
    method: "PATCH",
    path: "/account/email",
    inputSchema: z
      .object({
        email: z.string().email().describe("New user email address"),
        password: z.string().min(6).max(32).describe("Current user password"),
      })
      .strict(),
    handler: (input, client) => client.accountUpdateEmail(input),
  }),
  defineTool({
    name: "account_create_jwt",
    description: "Creates a 15 minute JSON Web Token for the logged in user.",
    method: "POST",
    path: "/account/jwt",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountCreateJWT(),
  }),
  defineTool({
    name: "account_get_logs",
    description: "Lists the latest security activity logs of the logged in user.",
    method: "GET",
    path: "/account/logs",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountGetLogs(),
  }),
  defineTool({
    name: "account_update_name",
    description: "Updates the logged in user name.",
    method: "PATCH",
    path: "/account/name",
    inputSchema: z.object({ name: z.string().min(1).max(128).describe("New user name") }).strict(),
    handler: (input, client) => client.accountUpdateName(input),
  }),
  defineTool({
    name: "account_update_password",
    description: "Updates the logged in user password, optionally proving the old one.",
    method: "PATCH",
    path: "/account/password",
    inputSchema: z
      .object({
        password: z.string().min(6).max(32).describe("New user password"),
        oldPassword: z.string().min(6).max(32).optional().describe("Current user password"),
      })
      .strict(),
    handler: (input, client) => client.accountUpdatePassword(input),
  }),
  defineTool({
    name: "account_get_prefs",
    description: "Reads the logged in user preferences.",
    method: "GET",
    path: "/account/prefs",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountGetPrefs(),
  }),
  defineTool({
    name: "account_update_prefs",
    description: "Merges new preferences into the logged in user account.",
    method: "PATCH",
    path: "/account/prefs",
    inputSchema: z.object({ prefs }).strict(),
    handler: (input, client) => client.accountUpdatePrefs(input),
  }),
  defineTool({
    name: "account_create_recovery",
    description: "Sends a password recovery email with a temporary secret.",
    method: "POST",
    path: "/account/recovery",
    inputSchema: z
      .object({
        email: z.string().email().describe("User email address"),
        url: z.string().url().describe("Redirect URL after the recovery email"),
      })
      .strict(),
    handler: (input, client) => client.accountCreateRecovery(input),
  }),
  defineTool({
    name: "account_update_recovery",
    description: "Completes the password reset flow with the recovery secret.",
    method: "PUT",
    path: "/account/recovery",
    inputSchema: z
      .object({
        userId: z.string().min(1).describe("User account ID"),
        secret: z.string().min(1).describe("Valid reset token"),
        password: z.string().min(6).max(32).describe("New password"),
        passwordAgain: z.string().min(6).max(32).describe("New password repeated"),
      })
      .strict(),
    handler: (input, client) => client.accountUpdateRecovery(input),
  }),
  defineTool({
    name: "account_delete_sessions",
    description: "Deletes every session of the logged in user account.",
    method: "DELETE",
    path: "/account/sessions",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountDeleteSessions(),
  }),
  defineTool({
    name: "account_get_sessions",
    description: "Lists the active sessions of the logged in user across devices.",
    method: "GET",
    path: "/account/sessions",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountGetSessions(),
  }),
  defineTool({
    name: "account_create_session",
    description: "Logs a user in with email and password, creating a new session.",
    method: "POST",
    path: "/account/sessions",
    inputSchema: z
      .object({
        email: z.string().email().describe("User email address"),
        password: z.string().min(6).max(32).describe("User password"),
      })
      .strict(),
    handler: (input, client) => client.accountCreateSession(input),
  }),
  defineTool({
    name: "account_create_anonymous_session",
    description: "Registers an anonymous user and opens a session for it.",
    method: "POST",
    path: "/account/sessions/anonymous",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.accountCreateAnonymousSession(),
  }),
  defineTool({
    name: "account_create_o_auth2_session",
    description: "Starts an OAuth2 login for the given provider and redirects back to the app.",
    method: "GET",
    path: "/account/sessions/oauth2/{provider}",
    inputSchema: z
      .object({
        provider,
        success: z.string().url().optional().describe("Redirect URL after a successful login"),
        failure: z.string().url().optional().describe("Redirect URL after a failed login"),
        scopes: z.array(z.string().min(1)).optional().describe("Custom OAuth2 scopes"),
      })
      .strict(),
    handler: (input, client) =>
      client.accountCreateOAuth2Session(input.provider, {
        success: input.success,
        failure: input.failure,
        scopes: input.scopes,
      }),
  }),
  defineTool({
    name: "account_delete_session",
    description: "Logs out one session, or all sessions when using 'current'.",
    method: "DELETE",
    path: "/account/sessions/{sessionId}",
    inputSchema: z.object({ sessionId }).strict(),
    handler: (input, client) => client.accountDeleteSession(input.sessionId),
  }),
  defineTool({
    name: "account_get_session",
    description: "Fetches a single session of the logged in user by ID.",
    method: "GET",
    path: "/account/sessions/{sessionId}",
    inputSchema: z.object({ sessionId }).strict(),
    handler: (input, client) => client.accountGetSession(input.sessionId),
  }),
  defineTool({
    name: "account_create_verification",
    description: "Sends an email verification message to the logged in user address.",
    method: "POST",
    path: "/account/verification",
    inputSchema: z
      .object({ url: z.string().url().describe("Redirect URL after the verification email") })
      .strict(),
    handler: (input, client) => client.accountCreateVerification(input),
  }),
  defineTool({
    name: "account_update_verification",
    description: "Completes the email verification with the userId and secret tokens.",
    method: "PUT",
    path: "/account/verification",
    inputSchema: z
      .object({
        userId: z.string().min(1).describe("User unique ID"),
        secret: z.string().min(1).describe("Valid verification token"),
      })
      .strict(),
    handler: (input, client) => client.accountUpdateVerification(input),
  }),
  defineTool({
    name: "avatars_get_browser",
    description: "Renders a browser icon image for the given browser code.",
    method: "GET",
    path: "/avatars/browsers/{code}",
    inputSchema: z.object({ code: avatarCode, ...imageQuery }).strict(),
    handler: (input, client) =>
      client.avatarsGetBrowser(input.code, {
        width: input.width,
        height: input.height,
        quality: input.quality,
      }),
  }),
  defineTool({
    name: "avatars_get_credit_card",
    description: "Renders a credit card provider icon image.",
    method: "GET",
    path: "/avatars/credit-cards/{code}",
    inputSchema: z.object({ code: avatarCode, ...imageQuery }).strict(),
    handler: (input, client) =>
      client.avatarsGetCreditCard(input.code, {
        width: input.width,
        height: input.height,
        quality: input.quality,
      }),
  }),
  defineTool({
    name: "avatars_get_favicon",
    description: "Fetches the favicon of a remote website URL.",
    method: "GET",
    path: "/avatars/favicon",
    inputSchema: z.object({ url: z.string().url().describe("Website URL") }).strict(),
    handler: (input, client) => client.avatarsGetFavicon(input.url),
  }),
  defineTool({
    name: "avatars_get_flag",
    description: "Renders the country flag for a two letter country code.",
    method: "GET",
    path: "/avatars/flags/{code}",
    inputSchema: z.object({ code: avatarCode, ...imageQuery }).strict(),
    handler: (input, client) =>
      client.avatarsGetFlag(input.code, {
        width: input.width,
        height: input.height,
        quality: input.quality,
      }),
  }),
  defineTool({
    name: "avatars_get_image",
    description: "Fetches and crops a remote image to the requested size.",
    method: "GET",
    path: "/avatars/image",
    inputSchema: z
      .object({
        url: z.string().url().describe("Image URL to crop"),
        width: z.number().int().min(0).max(2000).optional().describe("Preview width"),
        height: z.number().int().min(0).max(2000).optional().describe("Preview height"),
      })
      .strict(),
    handler: (input, client) => client.avatarsGetImage(input),
  }),
  defineTool({
    name: "avatars_get_initials",
    description: "Renders an initials avatar, defaulting to the logged in user name.",
    method: "GET",
    path: "/avatars/initials",
    inputSchema: z
      .object({
        name: z.string().max(128).optional().describe("Full name to derive initials from"),
        width: z.number().int().min(0).max(2000).optional().describe("Image width"),
        height: z.number().int().min(0).max(2000).optional().describe("Image height"),
        color: z.string().optional().describe("Text color"),
        background: z.string().optional().describe("Background color"),
      })
      .strict(),
    handler: (input, client) => client.avatarsGetInitials(input),
  }),
  defineTool({
    name: "avatars_get_qr",
    description: "Converts plain text into a QR code image.",
    method: "GET",
    path: "/avatars/qr",
    inputSchema: z
      .object({
        text: z.string().min(1).describe("Plain text to encode"),
        size: z.number().int().min(0).max(1000).optional().describe("QR code size"),
        margin: z.number().int().min(0).max(10).optional().describe("Margin from the edge"),
        download: z.boolean().optional().describe("Return an attachment content disposition"),
      })
      .strict(),
    handler: (input, client) => client.avatarsGetQR(input),
  }),
  defineTool({
    name: "database_list_documents",
    description: "Lists and filters the documents of a collection.",
    method: "GET",
    path: "/database/collections/{collectionId}/documents",
    inputSchema: z
      .object({
        collectionId,
        filters: z.array(z.string().min(1)).optional().describe("Filter expressions such as 'name=John Doe'"),
        limit: listQuery.limit,
        offset: listQuery.offset,
        orderField: z.string().optional().describe("Attribute to sort by"),
        orderType: listQuery.orderType,
        orderCast: z.enum(["int", "string", "date", "time", "datetime"]).optional().describe("Sort cast type"),
        search: listQuery.search,
      })
      .strict(),
    handler: (input, client) => client.databaseListDocuments(input.collectionId, input),
  }),
  defineTool({
    name: "database_create_document",
    description: "Creates a document inside a collection.",
    method: "POST",
    path: "/database/collections/{collectionId}/documents",
    inputSchema: z
      .object({
        collectionId,
        data: dataObject,
        read: permissions.optional(),
        write: permissions.optional(),
        parentDocument: z.string().optional().describe("Parent document ID"),
        parentProperty: z.string().optional().describe("Parent document property name"),
        parentPropertyType: z
          .enum(["assign", "append", "prepend"])
          .optional()
          .describe("Parent property connection type"),
      })
      .strict(),
    handler: (input, client) =>
      client.databaseCreateDocument(input.collectionId, {
        data: input.data,
        read: input.read,
        write: input.write,
        parentDocument: input.parentDocument,
        parentProperty: input.parentProperty,
        parentPropertyType: input.parentPropertyType,
      }),
  }),
  defineTool({
    name: "database_delete_document",
    description: "Deletes a document by its unique ID.",
    method: "DELETE",
    path: "/database/collections/{collectionId}/documents/{documentId}",
    inputSchema: z.object({ collectionId, documentId }).strict(),
    handler: (input, client) => client.databaseDeleteDocument(input.collectionId, input.documentId),
  }),
  defineTool({
    name: "database_get_document",
    description: "Fetches a document by its unique ID.",
    method: "GET",
    path: "/database/collections/{collectionId}/documents/{documentId}",
    inputSchema: z.object({ collectionId, documentId }).strict(),
    handler: (input, client) => client.databaseGetDocument(input.collectionId, input.documentId),
  }),
  defineTool({
    name: "database_update_document",
    description: "Updates specific fields of a document.",
    method: "PATCH",
    path: "/database/collections/{collectionId}/documents/{documentId}",
    inputSchema: z
      .object({ collectionId, documentId, data: dataObject, read: permissions.optional(), write: permissions.optional() })
      .strict(),
    handler: (input, client) =>
      client.databaseUpdateDocument(input.collectionId, input.documentId, {
        data: input.data,
        read: input.read,
        write: input.write,
      }),
  }),
  defineTool({
    name: "functions_list_executions",
    description: "Lists the execution logs of a function.",
    method: "GET",
    path: "/functions/{functionId}/executions",
    inputSchema: z.object({ functionId, ...listQuery }).strict(),
    handler: (input, client) =>
      client.functionsListExecutions(input.functionId, {
        search: input.search,
        limit: input.limit,
        offset: input.offset,
        orderType: input.orderType,
      }),
  }),
  defineTool({
    name: "functions_create_execution",
    description: "Triggers an asynchronous function execution.",
    method: "POST",
    path: "/functions/{functionId}/executions",
    inputSchema: z
      .object({
        functionId,
        data: z.string().optional().describe("String of custom data to send to the function"),
      })
      .strict(),
    handler: (input, client) => client.functionsCreateExecution(input.functionId, { data: input.data }),
  }),
  defineTool({
    name: "functions_get_execution",
    description: "Fetches one function execution log by ID.",
    method: "GET",
    path: "/functions/{functionId}/executions/{executionId}",
    inputSchema: z.object({ functionId, executionId }).strict(),
    handler: (input, client) => client.functionsGetExecution(input.functionId, input.executionId),
  }),
  defineTool({
    name: "locale_get",
    description: "Returns the caller location derived from the request IP.",
    method: "GET",
    path: "/locale",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.localeGet(),
  }),
  defineTool({
    name: "locale_get_continents",
    description: "Lists all continents with their two letter codes.",
    method: "GET",
    path: "/locale/continents",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.localeGetContinents(),
  }),
  defineTool({
    name: "locale_get_countries",
    description: "Lists all countries with their ISO 3166-1 alpha-2 codes.",
    method: "GET",
    path: "/locale/countries",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.localeGetCountries(),
  }),
  defineTool({
    name: "locale_get_countries_eu",
    description: "Lists the countries that are currently members of the EU.",
    method: "GET",
    path: "/locale/countries/eu",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.localeGetCountriesEU(),
  }),
  defineTool({
    name: "locale_get_countries_phones",
    description: "Lists the dialing codes of every country.",
    method: "GET",
    path: "/locale/countries/phones",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.localeGetCountriesPhones(),
  }),
  defineTool({
    name: "locale_get_currencies",
    description: "Lists currencies with symbol, name, plural and decimal digits.",
    method: "GET",
    path: "/locale/currencies",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.localeGetCurrencies(),
  }),
  defineTool({
    name: "locale_get_languages",
    description: "Lists languages classified by ISO 639-1 code.",
    method: "GET",
    path: "/locale/languages",
    inputSchema: z.object({}).strict(),
    handler: (_input, client) => client.localeGetLanguages(),
  }),
  defineTool({
    name: "storage_list_files",
    description: "Lists and filters the files of the project.",
    method: "GET",
    path: "/storage/files",
    inputSchema: z.object({ ...listQuery }).strict(),
    handler: (input, client) =>
      client.storageListFiles({
        search: input.search,
        limit: input.limit,
        offset: input.offset,
        orderType: input.orderType,
      }),
  }),
  defineTool({
    name: "storage_create_file",
    description: "Uploads a new file, optionally with explicit read and write permissions.",
    method: "POST",
    path: "/storage/files",
    inputSchema: z
      .object({
        file: z.union([z.instanceof(Blob), z.string().min(1)]).describe("Binary file content"),
        read: permissions.optional(),
        write: permissions.optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.storageCreateFile({ file: input.file, read: input.read, write: input.write }),
  }),
  defineTool({
    name: "storage_delete_file",
    description: "Deletes a file by its unique ID.",
    method: "DELETE",
    path: "/storage/files/{fileId}",
    inputSchema: z.object({ fileId }).strict(),
    handler: (input, client) => client.storageDeleteFile(input.fileId),
  }),
  defineTool({
    name: "storage_get_file",
    description: "Fetches the metadata of a file by its unique ID.",
    method: "GET",
    path: "/storage/files/{fileId}",
    inputSchema: z.object({ fileId }).strict(),
    handler: (input, client) => client.storageGetFile(input.fileId),
  }),
  defineTool({
    name: "storage_update_file",
    description: "Replaces the read and write permissions of a file.",
    method: "PUT",
    path: "/storage/files/{fileId}",
    inputSchema: z.object({ fileId, read: permissions, write: permissions }).strict(),
    handler: (input, client) =>
      client.storageUpdateFile(input.fileId, { read: input.read, write: input.write }),
  }),
  defineTool({
    name: "storage_get_file_download",
    description: "Downloads the raw content of a file as an attachment.",
    method: "GET",
    path: "/storage/files/{fileId}/download",
    inputSchema: z.object({ fileId }).strict(),
    handler: (input, client) => client.storageGetFileDownload(input.fileId),
  }),
  defineTool({
    name: "storage_get_file_preview",
    description: "Renders a resized and styled preview image of a file.",
    method: "GET",
    path: "/storage/files/{fileId}/preview",
    inputSchema: z
      .object({
        fileId,
        width: z.number().int().min(0).max(4000).optional().describe("Preview width"),
        height: z.number().int().min(0).max(4000).optional().describe("Preview height"),
        gravity: z
          .enum([
            "center",
            "top-left",
            "top",
            "top-right",
            "left",
            "right",
            "bottom-left",
            "bottom",
            "bottom-right",
          ])
          .optional()
          .describe("Crop gravity"),
        quality: z.number().int().min(0).max(100).optional().describe("Preview quality"),
        borderWidth: z.number().int().min(0).max(100).optional().describe("Border width in pixels"),
        borderColor: z.string().optional().describe("Border color as HEX without the # prefix"),
        borderRadius: z.number().int().min(0).max(4000).optional().describe("Border radius in pixels"),
        opacity: z.number().min(0).max(1).optional().describe("Opacity for images with an alpha channel"),
        rotation: z.number().int().min(0).max(360).optional().describe("Rotation in degrees"),
        background: z.string().optional().describe("Background color as HEX without the # prefix"),
        output: z.enum(["jpeg", "jpg", "png", "gif", "webp"]).optional().describe("Output format"),
      })
      .strict(),
    handler: (input, client) => client.storageGetFilePreview(input.fileId, input),
  }),
  defineTool({
    name: "storage_get_file_view",
    description: "Streams the file content inline instead of as an attachment.",
    method: "GET",
    path: "/storage/files/{fileId}/view",
    inputSchema: z.object({ fileId }).strict(),
    handler: (input, client) => client.storageGetFileView(input.fileId),
  }),
  defineTool({
    name: "teams_list",
    description: "Lists and filters the teams of the current user.",
    method: "GET",
    path: "/teams",
    inputSchema: z.object({ ...listQuery }).strict(),
    handler: (input, client) =>
      client.teamsList({
        search: input.search,
        limit: input.limit,
        offset: input.offset,
        orderType: input.orderType,
      }),
  }),
  defineTool({
    name: "teams_create",
    description: "Creates a team, making the caller its owner.",
    method: "POST",
    path: "/teams",
    inputSchema: z
      .object({
        name: z.string().min(1).max(128).describe("Team name"),
        roles: z.array(z.string().max(32)).optional().describe("Roles for the creating user"),
      })
      .strict(),
    handler: (input, client) => client.teamsCreate(input),
  }),
  defineTool({
    name: "teams_delete",
    description: "Deletes a team by its unique ID.",
    method: "DELETE",
    path: "/teams/{teamId}",
    inputSchema: z.object({ teamId }).strict(),
    handler: (input, client) => client.teamsDelete(input.teamId),
  }),
  defineTool({
    name: "teams_get",
    description: "Fetches a team by its unique ID.",
    method: "GET",
    path: "/teams/{teamId}",
    inputSchema: z.object({ teamId }).strict(),
    handler: (input, client) => client.teamsGet(input.teamId),
  }),
  defineTool({
    name: "teams_update",
    description: "Renames a team by its unique ID.",
    method: "PUT",
    path: "/teams/{teamId}",
    inputSchema: z.object({ teamId, name: z.string().min(1).max(128).describe("New team name") }).strict(),
    handler: (input, client) => client.teamsUpdate(input.teamId, { name: input.name }),
  }),
  defineTool({
    name: "teams_get_memberships",
    description: "Lists the memberships of a team.",
    method: "GET",
    path: "/teams/{teamId}/memberships",
    inputSchema: z.object({ teamId, ...listQuery }).strict(),
    handler: (input, client) =>
      client.teamsGetMemberships(input.teamId, {
        search: input.search,
        limit: input.limit,
        offset: input.offset,
        orderType: input.orderType,
      }),
  }),
  defineTool({
    name: "teams_create_membership",
    description: "Invites a new member to a team by email.",
    method: "POST",
    path: "/teams/{teamId}/memberships",
    inputSchema: z
      .object({
        teamId,
        email: z.string().email().describe("New team member email"),
        roles: z.array(z.string().max(32)).min(1).describe("Roles granted to the member"),
        url: z.string().url().describe("Redirect URL from the invitation email"),
        name: z.string().max(128).optional().describe("New team member name"),
      })
      .strict(),
    handler: (input, client) =>
      client.teamsCreateMembership(input.teamId, {
        email: input.email,
        roles: input.roles,
        url: input.url,
        name: input.name,
      }),
  }),
  defineTool({
    name: "teams_delete_membership",
    description: "Removes a member from a team, or leaves it when called by the member.",
    method: "DELETE",
    path: "/teams/{teamId}/memberships/{membershipId}",
    inputSchema: z.object({ teamId, membershipId }).strict(),
    handler: (input, client) => client.teamsDeleteMembership(input.teamId, input.membershipId),
  }),
  defineTool({
    name: "teams_update_membership_roles",
    description: "Replaces the roles of an existing team membership.",
    method: "PATCH",
    path: "/teams/{teamId}/memberships/{membershipId}",
    inputSchema: z
      .object({ teamId, membershipId, roles: z.array(z.string().max(32)).describe("New member roles") })
      .strict(),
    handler: (input, client) =>
      client.teamsUpdateMembershipRoles(input.teamId, input.membershipId, { roles: input.roles }),
  }),
  defineTool({
    name: "teams_update_membership_status",
    description: "Accepts or rejects a team invitation using the userId and secret.",
    method: "PATCH",
    path: "/teams/{teamId}/memberships/{membershipId}/status",
    inputSchema: z
      .object({
        teamId,
        membershipId,
        userId: z.string().min(1).describe("User unique ID"),
        secret: z.string().min(1).describe("Secret key from the invitation"),
      })
      .strict(),
    handler: (input, client) =>
      client.teamsUpdateMembershipStatus(input.teamId, input.membershipId, {
        userId: input.userId,
        secret: input.secret,
      }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(
  MCP_TOOLS.map((tool) => [tool.name, tool])
);

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AppwriteClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
