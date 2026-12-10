import { z } from "zod";
import { ApiError, OrchidClient, SecurityError, assertSafePayload, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every Gmail API operation. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-gmail-v1-openapi";
const SERVER_VERSION = "0.0.1";

const UNSAFE_SEGMENT = /[\\/\u0000-\u001f\u007f]|%2e|%2f|%5c|:\/\//i;
const TOOL_NAME = /^[a-z][a-z0-9_]*$/i;
const MAX_QUERY_STRING = 4_096;
const MAX_QUERY_ARRAY_ITEMS = 100;

function pathParam(description: string): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(320)
    .refine((value) => !UNSAFE_SEGMENT.test(value), { message: "Path parameter contains unsafe characters" })
    .describe(description);
}

function boundedQueryString(description: string): z.ZodString {
  return z.string().max(MAX_QUERY_STRING).describe(description);
}

function boundedQueryList(description: string): z.ZodArray<z.ZodString> {
  return z.array(z.string().min(1).max(256)).max(MAX_QUERY_ARRAY_ITEMS).describe(description);
}

const paramSchemas: Record<string, z.ZodTypeAny> = {
  userId: pathParam("The user's email address. The special value `me` indicates the authenticated user."),
  id: pathParam("Immutable resource identifier from the URL path."),
  messageId: pathParam("The ID of the message containing the attachment."),
  cseEmailAddress: pathParam("Primary email address of the CSE identity configuration."),
  emailAddress: pathParam("Email address of the CSE identity to update."),
  keyPairId: pathParam("Identifier of the client-side encryption key pair."),
  delegateEmail: pathParam("Email address of the delegate."),
  forwardingEmail: pathParam("Forwarding address email."),
  sendAsEmail: pathParam("The send-as alias email address."),
};

const fieldSchemas: Record<string, z.ZodTypeAny> = {
  includeSpamTrash: z.boolean().describe("Include items from SPAM and TRASH in the results."),
  maxResults: z.number().int().min(0).max(500).describe("Maximum number of items to return (default 100, max 500)."),
  pageToken: boundedQueryString("Page token to retrieve a specific page of results."),
  q: z.string().max(2_048).describe("Gmail search query, same format as the Gmail search box."),
  format: z.enum(["minimal", "full", "raw", "metadata"]).describe("Format to return the resource in."),
  metadataHeaders: boundedQueryList("Headers to include when format is metadata."),
  labelIds: boundedQueryList("Only return items matching all of these label IDs."),
  historyTypes: z
    .array(z.enum(["messageAdded", "messageDeleted", "labelAdded", "labelRemoved"]))
    .max(MAX_QUERY_ARRAY_ITEMS)
    .describe("History types to be returned by the function."),
  labelId: boundedQueryString("Only return messages with a label matching the ID."),
  startHistoryId: boundedQueryString("Return history records after the specified startHistoryId."),
  deleted: z.boolean().describe("Mark the email as permanently deleted instead of TRASH."),
  internalDateSource: z.enum(["receivedTime", "dateHeader"]).describe("Source for Gmail's internal date of the message."),
  neverMarkSpam: z.boolean().describe("Ignore the spam classifier and never mark the email as SPAM."),
  processForCalendar: z.boolean().describe("Process calendar invites and add extracted meetings to the calendar."),
  pageSize: z.number().int().min(0).max(500).describe("Number of entries to return per page."),
};

const baseShape: z.ZodRawShape = {
  alt: z.enum(["json", "media", "proto"]).describe("Data format for response.").optional(),
  fields: boundedQueryString("Selector specifying which fields to include in a partial response.").optional(),
  prettyPrint: z.boolean().describe("Returns response with indentations and line breaks.").optional(),
  quotaUser: z.string().max(40).describe("Arbitrary string for quota purposes.").optional(),
  access_token: z.string().max(4_096).describe("OAuth access token.").optional(),
  key: z.string().max(1_024).describe("API key that identifies your project.").optional(),
  oauth_token: z.string().max(4_096).describe("OAuth 2.0 token for the current user.").optional(),
  callback: z.string().max(256).describe("JSONP callback.").optional(),
  uploadType: z.string().max(128).describe("Legacy upload protocol for media.").optional(),
  upload_protocol: z.string().max(128).describe("Upload protocol for media.").optional(),
  xgafv: z.enum(["1", "2"]).describe("V1 error format.").optional(),
};

const BASE_QUERY: readonly string[] = [
  "alt",
  "fields",
  "prettyPrint",
  "quotaUser",
  "access_token",
  "key",
  "oauth_token",
  "callback",
  "uploadType",
  "upload_protocol",
];

const jsonBody: z.ZodTypeAny = z
  .object({})
  .passthrough()
  .describe("JSON request body; the exact Google Gmail schema is documented per operation.");

/** Declarative description of one OpenAPI operation. */
interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly name: string;
  readonly description: string;
  readonly params: readonly string[];
  readonly query: readonly string[];
  readonly bodyType: string | undefined;
}

function route(
  method: string,
  path: string,
  operationId: string,
  description: string,
  params: readonly string[],
  query: readonly string[] = [],
  bodyType: string | undefined = undefined
): Route {
  return {
    method,
    path,
    operationId,
    name: operationId.replace(/\./g, "_"),
    description,
    params,
    query,
    bodyType,
  };
}

const USERS = "/gmail/v1/users/{userId}";

const ROUTES: readonly Route[] = [
  route("GET", `${USERS}/drafts`, "gmail.users.drafts.list", "Lists the drafts in the user's mailbox.", ["userId"], ["includeSpamTrash", "maxResults", "pageToken", "q"]),
  route("POST", `${USERS}/drafts`, "gmail.users.drafts.create", "Creates a new draft with the DRAFT label.", ["userId"], [], "Draft"),
  route("POST", `${USERS}/drafts/send`, "gmail.users.drafts.send", "Sends the specified, existing draft to the recipients in the To, Cc and Bcc headers.", ["userId"], [], "Draft"),
  route("DELETE", `${USERS}/drafts/{id}`, "gmail.users.drafts.delete", "Immediately and permanently deletes the specified draft.", ["userId", "id"]),
  route("GET", `${USERS}/drafts/{id}`, "gmail.users.drafts.get", "Gets the specified draft.", ["userId", "id"], ["format"]),
  route("PUT", `${USERS}/drafts/{id}`, "gmail.users.drafts.update", "Replaces a draft's content.", ["userId", "id"], [], "Draft"),
  route("GET", `${USERS}/history`, "gmail.users.history.list", "Lists the history of all changes to the given mailbox.", ["userId"], ["historyTypes", "labelId", "maxResults", "pageToken", "startHistoryId"]),
  route("GET", `${USERS}/labels`, "gmail.users.labels.list", "Lists all labels in the user's mailbox.", ["userId"]),
  route("POST", `${USERS}/labels`, "gmail.users.labels.create", "Creates a new label.", ["userId"], [], "Label"),
  route("DELETE", `${USERS}/labels/{id}`, "gmail.users.labels.delete", "Immediately and permanently deletes the specified label.", ["userId", "id"]),
  route("GET", `${USERS}/labels/{id}`, "gmail.users.labels.get", "Gets the specified label.", ["userId", "id"]),
  route("PATCH", `${USERS}/labels/{id}`, "gmail.users.labels.patch", "Patch the specified label.", ["userId", "id"], [], "Label"),
  route("PUT", `${USERS}/labels/{id}`, "gmail.users.labels.update", "Updates the specified label.", ["userId", "id"], [], "Label"),
  route("GET", `${USERS}/messages`, "gmail.users.messages.list", "Lists the messages in the user's mailbox.", ["userId"], ["includeSpamTrash", "labelIds", "maxResults", "pageToken", "q"]),
  route("POST", `${USERS}/messages`, "gmail.users.messages.insert", "Directly inserts a message into only this user's mailbox.", ["userId"], ["deleted", "internalDateSource"], "Message"),
  route("POST", `${USERS}/messages/batchDelete`, "gmail.users.messages.batchDelete", "Deletes many messages by message ID.", ["userId"], [], "BatchDeleteMessagesRequest"),
  route("POST", `${USERS}/messages/batchModify`, "gmail.users.messages.batchModify", "Modifies the labels on the specified messages.", ["userId"], [], "BatchModifyMessagesRequest"),
  route("POST", `${USERS}/messages/import`, "gmail.users.messages.import", "Imports a message into only this user's mailbox.", ["userId"], ["deleted", "internalDateSource", "neverMarkSpam", "processForCalendar"], "Message"),
  route("POST", `${USERS}/messages/send`, "gmail.users.messages.send", "Sends the specified message to the recipients in the To, Cc and Bcc headers.", ["userId"], [], "Message"),
  route("DELETE", `${USERS}/messages/{id}`, "gmail.users.messages.delete", "Immediately and permanently deletes the specified message.", ["userId", "id"]),
  route("GET", `${USERS}/messages/{id}`, "gmail.users.messages.get", "Gets the specified message.", ["userId", "id"], ["format", "metadataHeaders"]),
  route("POST", `${USERS}/messages/{id}/modify`, "gmail.users.messages.modify", "Modifies the labels on the specified message.", ["userId", "id"], [], "ModifyMessageRequest"),
  route("POST", `${USERS}/messages/{id}/trash`, "gmail.users.messages.trash", "Moves the specified message to the trash.", ["userId", "id"]),
  route("POST", `${USERS}/messages/{id}/untrash`, "gmail.users.messages.untrash", "Removes the specified message from the trash.", ["userId", "id"]),
  route("GET", `${USERS}/messages/{messageId}/attachments/{id}`, "gmail.users.messages.attachments.get", "Gets the specified message attachment.", ["userId", "messageId", "id"]),
  route("GET", `${USERS}/profile`, "gmail.users.getProfile", "Gets the current user's Gmail profile.", ["userId"]),
  route("GET", `${USERS}/settings/autoForwarding`, "gmail.users.settings.getAutoForwarding", "Gets the auto-forwarding setting for the specified account.", ["userId"]),
  route("PUT", `${USERS}/settings/autoForwarding`, "gmail.users.settings.updateAutoForwarding", "Updates the auto-forwarding setting for the specified account.", ["userId"], [], "AutoForwarding"),
  route("GET", `${USERS}/settings/cse/identities`, "gmail.users.settings.cse.identities.list", "Lists the client-side encrypted identities for an authenticated user.", ["userId"], ["pageSize", "pageToken"]),
  route("POST", `${USERS}/settings/cse/identities`, "gmail.users.settings.cse.identities.create", "Creates and configures a client-side encryption identity.", ["userId"], [], "CseIdentity"),
  route("DELETE", `${USERS}/settings/cse/identities/{cseEmailAddress}`, "gmail.users.settings.cse.identities.delete", "Deletes a client-side encryption identity.", ["userId", "cseEmailAddress"]),
  route("GET", `${USERS}/settings/cse/identities/{cseEmailAddress}`, "gmail.users.settings.cse.identities.get", "Retrieves a client-side encryption identity configuration.", ["userId", "cseEmailAddress"]),
  route("PATCH", `${USERS}/settings/cse/identities/{emailAddress}`, "gmail.users.settings.cse.identities.patch", "Associates a different key pair with an existing CSE identity.", ["userId", "emailAddress"], [], "CseIdentity"),
  route("GET", `${USERS}/settings/cse/keypairs`, "gmail.users.settings.cse.keypairs.list", "Lists client-side encryption key pairs for an authenticated user.", ["userId"], ["pageSize", "pageToken"]),
  route("POST", `${USERS}/settings/cse/keypairs`, "gmail.users.settings.cse.keypairs.create", "Creates and uploads a CSE S/MIME public key certificate chain.", ["userId"], [], "CseKeyPair"),
  route("GET", `${USERS}/settings/cse/keypairs/{keyPairId}`, "gmail.users.settings.cse.keypairs.get", "Retrieves an existing client-side encryption key pair.", ["userId", "keyPairId"]),
  route("POST", `${USERS}/settings/cse/keypairs/{keyPairId}:disable`, "gmail.users.settings.cse.keypairs.disable", "Turns off a client-side encryption key pair.", ["userId", "keyPairId"], [], "DisableCseKeyPairRequest"),
  route("POST", `${USERS}/settings/cse/keypairs/{keyPairId}:enable`, "gmail.users.settings.cse.keypairs.enable", "Turns on a client-side encryption key pair that was turned off.", ["userId", "keyPairId"], [], "EnableCseKeyPairRequest"),
  route("POST", `${USERS}/settings/cse/keypairs/{keyPairId}:obliterate`, "gmail.users.settings.cse.keypairs.obliterate", "Deletes a client-side encryption key pair permanently.", ["userId", "keyPairId"], [], "ObliterateCseKeyPairRequest"),
  route("GET", `${USERS}/settings/delegates`, "gmail.users.settings.delegates.list", "Lists the delegates for the specified account.", ["userId"]),
  route("POST", `${USERS}/settings/delegates`, "gmail.users.settings.delegates.create", "Adds a delegate with its verification status set directly to accepted.", ["userId"], [], "Delegate"),
  route("DELETE", `${USERS}/settings/delegates/{delegateEmail}`, "gmail.users.settings.delegates.delete", "Removes the specified delegate.", ["userId", "delegateEmail"]),
  route("GET", `${USERS}/settings/delegates/{delegateEmail}`, "gmail.users.settings.delegates.get", "Gets the specified delegate.", ["userId", "delegateEmail"]),
  route("GET", `${USERS}/settings/filters`, "gmail.users.settings.filters.list", "Lists the message filters of a Gmail user.", ["userId"]),
  route("POST", `${USERS}/settings/filters`, "gmail.users.settings.filters.create", "Creates a filter.", ["userId"], [], "Filter"),
  route("DELETE", `${USERS}/settings/filters/{id}`, "gmail.users.settings.filters.delete", "Immediately and permanently deletes the specified filter.", ["userId", "id"]),
  route("GET", `${USERS}/settings/filters/{id}`, "gmail.users.settings.filters.get", "Gets a filter.", ["userId", "id"]),
  route("GET", `${USERS}/settings/forwardingAddresses`, "gmail.users.settings.forwardingAddresses.list", "Lists the forwarding addresses for the specified account.", ["userId"]),
  route("POST", `${USERS}/settings/forwardingAddresses`, "gmail.users.settings.forwardingAddresses.create", "Creates a forwarding address.", ["userId"], [], "ForwardingAddress"),
  route("DELETE", `${USERS}/settings/forwardingAddresses/{forwardingEmail}`, "gmail.users.settings.forwardingAddresses.delete", "Deletes the specified forwarding address.", ["userId", "forwardingEmail"]),
  route("GET", `${USERS}/settings/forwardingAddresses/{forwardingEmail}`, "gmail.users.settings.forwardingAddresses.get", "Gets the specified forwarding address.", ["userId", "forwardingEmail"]),
  route("GET", `${USERS}/settings/imap`, "gmail.users.settings.getImap", "Gets IMAP settings.", ["userId"]),
  route("PUT", `${USERS}/settings/imap`, "gmail.users.settings.updateImap", "Updates IMAP settings.", ["userId"], [], "ImapSettings"),
  route("GET", `${USERS}/settings/language`, "gmail.users.settings.getLanguage", "Gets language settings.", ["userId"]),
  route("PUT", `${USERS}/settings/language`, "gmail.users.settings.updateLanguage", "Updates language settings.", ["userId"], [], "LanguageSettings"),
  route("GET", `${USERS}/settings/pop`, "gmail.users.settings.getPop", "Gets POP settings.", ["userId"]),
  route("PUT", `${USERS}/settings/pop`, "gmail.users.settings.updatePop", "Updates POP settings.", ["userId"], [], "PopSettings"),
  route("GET", `${USERS}/settings/sendAs`, "gmail.users.settings.sendAs.list", "Lists the send-as aliases for the specified account.", ["userId"]),
  route("POST", `${USERS}/settings/sendAs`, "gmail.users.settings.sendAs.create", "Creates a custom from send-as alias.", ["userId"], [], "SendAs"),
  route("DELETE", `${USERS}/settings/sendAs/{sendAsEmail}`, "gmail.users.settings.sendAs.delete", "Deletes the specified send-as alias.", ["userId", "sendAsEmail"]),
  route("GET", `${USERS}/settings/sendAs/{sendAsEmail}`, "gmail.users.settings.sendAs.get", "Gets the specified send-as alias.", ["userId", "sendAsEmail"]),
  route("PATCH", `${USERS}/settings/sendAs/{sendAsEmail}`, "gmail.users.settings.sendAs.patch", "Patch the specified send-as alias.", ["userId", "sendAsEmail"], [], "SendAs"),
  route("PUT", `${USERS}/settings/sendAs/{sendAsEmail}`, "gmail.users.settings.sendAs.update", "Updates a send-as alias.", ["userId", "sendAsEmail"], [], "SendAs"),
  route("GET", `${USERS}/settings/sendAs/{sendAsEmail}/smimeInfo`, "gmail.users.settings.sendAs.smimeInfo.list", "Lists S/MIME configs for the specified send-as alias.", ["userId", "sendAsEmail"]),
  route("POST", `${USERS}/settings/sendAs/{sendAsEmail}/smimeInfo`, "gmail.users.settings.sendAs.smimeInfo.insert", "Insert the given S/MIME config for the specified send-as alias.", ["userId", "sendAsEmail"], [], "SmimeInfo"),
  route("DELETE", `${USERS}/settings/sendAs/{sendAsEmail}/smimeInfo/{id}`, "gmail.users.settings.sendAs.smimeInfo.delete", "Deletes the specified S/MIME config for the specified send-as alias.", ["userId", "sendAsEmail", "id"]),
  route("GET", `${USERS}/settings/sendAs/{sendAsEmail}/smimeInfo/{id}`, "gmail.users.settings.sendAs.smimeInfo.get", "Gets the specified S/MIME config for the specified send-as alias.", ["userId", "sendAsEmail", "id"]),
  route("POST", `${USERS}/settings/sendAs/{sendAsEmail}/smimeInfo/{id}/setDefault`, "gmail.users.settings.sendAs.smimeInfo.setDefault", "Sets the default S/MIME config for the specified send-as alias.", ["userId", "sendAsEmail", "id"]),
  route("POST", `${USERS}/settings/sendAs/{sendAsEmail}/verify`, "gmail.users.settings.sendAs.verify", "Sends a verification email to the specified send-as alias address.", ["userId", "sendAsEmail"]),
  route("GET", `${USERS}/settings/vacation`, "gmail.users.settings.getVacation", "Gets vacation responder settings.", ["userId"]),
  route("PUT", `${USERS}/settings/vacation`, "gmail.users.settings.updateVacation", "Updates vacation responder settings.", ["userId"], [], "VacationSettings"),
  route("POST", `${USERS}/stop`, "gmail.users.stop", "Stop receiving push notifications for the given user mailbox.", ["userId"]),
  route("GET", `${USERS}/threads`, "gmail.users.threads.list", "Lists the threads in the user's mailbox.", ["userId"], ["includeSpamTrash", "labelIds", "maxResults", "pageToken", "q"]),
  route("DELETE", `${USERS}/threads/{id}`, "gmail.users.threads.delete", "Immediately and permanently deletes the specified thread.", ["userId", "id"]),
  route("GET", `${USERS}/threads/{id}`, "gmail.users.threads.get", "Gets the specified thread.", ["userId", "id"], ["format", "metadataHeaders"]),
  route("POST", `${USERS}/threads/{id}/modify`, "gmail.users.threads.modify", "Modifies the labels applied to the thread.", ["userId", "id"], [], "ModifyThreadRequest"),
  route("POST", `${USERS}/threads/{id}/trash`, "gmail.users.threads.trash", "Moves the specified thread to the trash.", ["userId", "id"]),
  route("POST", `${USERS}/threads/{id}/untrash`, "gmail.users.threads.untrash", "Removes the specified thread from the trash.", ["userId", "id"]),
  route("POST", `${USERS}/watch`, "gmail.users.watch", "Set up or update a push notification watch on the given user mailbox.", ["userId"], [], "WatchRequest"),
];

/** Resolve a path template such as `/users/{userId}/drafts/{id}` against validated input. */
function resolvePath(template: string, params: readonly string[], input: Record<string, unknown>): string {
  let path = template;
  for (const param of params) {
    const value = input[param];
    if (typeof value !== "string" || value.length === 0) {
      throw new SecurityError(`Missing required path parameter: ${param}`);
    }
    if (UNSAFE_SEGMENT.test(value)) {
      throw new SecurityError("Path parameter contains unsafe characters");
    }
    path = path.replace(`{${param}}`, encodeURIComponent(value));
  }
  return path;
}

function buildQuery(routeDef: Route, input: Record<string, unknown>): Record<string, unknown> {
  const query: Record<string, unknown> = {};
  for (const key of BASE_QUERY) {
    if (input[key] !== undefined) {
      query[key] = input[key];
    }
  }
  for (const key of routeDef.query) {
    if (input[key] !== undefined) {
      query[key] = input[key];
    }
  }
  if (input.xgafv !== undefined) {
    query["$.xgafv"] = input.xgafv;
  }
  return query;
}

async function invoke(client: OrchidClient, routeDef: Route, input: Record<string, unknown>): Promise<unknown> {
  const path = resolvePath(routeDef.path, routeDef.params, input);
  const query = buildQuery(routeDef, input);
  const body = routeDef.bodyType === undefined ? undefined : input.body ?? {};
  return client.call<unknown>(routeDef.method, path, { query, body });
}

function buildSchema(routeDef: Route): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = { ...baseShape };
  for (const param of routeDef.params) {
    const paramSchema = paramSchemas[param];
    if (!paramSchema) {
      throw new Error(`Unknown path parameter schema: ${param}`);
    }
    shape[param] = paramSchema;
  }
  for (const field of routeDef.query) {
    const fieldSchema = fieldSchemas[field];
    if (!fieldSchema) {
      throw new Error(`Unknown query parameter schema: ${field}`);
    }
    shape[field] = fieldSchema.optional();
  }
  if (routeDef.bodyType !== undefined) {
    shape.body = jsonBody.optional().describe(`JSON body of type ${routeDef.bodyType}.`);
  }
  return z.object(shape).strict();
}

/** Strip credentials from any text before it can reach a caller or a log. */
export function redactSecrets(text: string): string {
  return text
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/((?:access_token|oauth_token|id_token|refresh_token|key|api_key|authorization)=)[^&\s"']+/gi, "$1[REDACTED]")
    .replace(/(ya29\.[A-Za-z0-9._-]+)/g, "[REDACTED]");
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "OK" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactSecrets(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function makeTool(client: OrchidClient, routeDef: Route): McpTool {
  const inputSchema = buildSchema(routeDef);
  return {
    name: routeDef.name,
    description: `${routeDef.description} [${routeDef.method} ${routeDef.path}]`,
    method: routeDef.method,
    path: routeDef.path,
    operationId: routeDef.operationId,
    inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      try {
        assertSafePayload(input);
      } catch (error) {
        return errorResult(error);
      }
      const parsed = inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await invoke(client, routeDef, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return ROUTES.map((routeDef) => makeTool(client, routeDef));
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
      if (typeof name !== "string" || !TOOL_NAME.test(name)) {
        return { content: [{ type: "text", text: "Invalid tool name" }], isError: true };
      }
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
