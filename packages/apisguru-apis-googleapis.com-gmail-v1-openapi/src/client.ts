/**
 * Zero-dependency TypeScript SDK for the Gmail API v1
 * (`apisguru-apis-googleapis.com-gmail-v1-openapi`).
 *
 * Built exclusively on Web Standards: `fetch`, `URL`, `Headers`, `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** A single query-string value. Arrays are serialized as repeated parameters. */
export type QueryValue = string | number | boolean | readonly string[] | null | undefined;

/** Loose query map accepted by the low-level transport. */
export type Query = Record<string, QueryValue>;

/** Per-call options shared by every SDK method. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Options for the generic {@link OrchidClient.call} transport method. */
export interface CallOptions extends RequestOptions {
  readonly query?: object;
  readonly body?: unknown;
  readonly contentType?: string;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://gmail.googleapis.com`. */
  baseUrl?: string;
  /** OAuth 2.0 access token sent as `Authorization: Bearer <token>`. */
  accessToken?: string;
  /**
   * Single-flight OAuth token source. Concurrent requests share one refresh
   * promise, so a rotating token is fetched exactly once per expiry window.
   */
  tokenProvider?: () => Promise<string>;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 30000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Error thrown when input violates a transport security invariant. */
export class SecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SecurityError";
  }
}

/** MIME container part of a parsed message. */
export interface MessagePartHeader {
  readonly name?: string;
  readonly value?: string;
}

/** Body of a single MIME message part. */
export interface MessagePartBody {
  readonly attachmentId?: string;
  readonly data?: string;
  readonly size?: number;
}

/** A single MIME message part. */
export interface MessagePart {
  readonly body?: MessagePartBody;
  readonly filename?: string;
  readonly headers?: readonly MessagePartHeader[];
  readonly mimeType?: string;
  readonly partId?: string;
  readonly parts?: readonly MessagePart[];
}

/** An email message. */
export interface Message {
  readonly historyId?: string;
  readonly id?: string;
  readonly internalDate?: string;
  readonly labelIds?: readonly string[];
  readonly payload?: MessagePart;
  readonly raw?: string;
  readonly sizeEstimate?: number;
  readonly snippet?: string;
  readonly threadId?: string;
}

/** A draft email in the user's mailbox. */
export interface Draft {
  readonly id?: string;
  readonly message?: Message;
}

/** Colors assigned to a label. */
export interface LabelColor {
  readonly backgroundColor?: string;
  readonly textColor?: string;
}

/** Labels categorize messages and threads inside a mailbox. */
export interface Label {
  readonly color?: LabelColor;
  readonly id?: string;
  readonly labelListVisibility?: string;
  readonly messageListVisibility?: string;
  readonly messagesTotal?: number;
  readonly messagesUnread?: number;
  readonly name?: string;
  readonly threadsTotal?: number;
  readonly threadsUnread?: number;
  readonly type?: string;
}

/** A collection of messages representing a conversation. */
export interface Thread {
  readonly historyId?: string;
  readonly id?: string;
  readonly messages?: readonly Message[];
  readonly snippet?: string;
}

/** Profile of a Gmail user. */
export interface Profile {
  readonly emailAddress?: string;
  readonly historyId?: string;
  readonly messagesTotal?: number;
  readonly threadsTotal?: number;
}

/** A message added to the mailbox. */
export interface HistoryMessageAdded {
  readonly message?: Message;
}

/** A message deleted from the mailbox. */
export interface HistoryMessageDeleted {
  readonly message?: Message;
}

/** Labels added to a message. */
export interface HistoryLabelAdded {
  readonly labelIds?: readonly string[];
  readonly message?: Message;
}

/** Labels removed from a message. */
export interface HistoryLabelRemoved {
  readonly labelIds?: readonly string[];
  readonly message?: Message;
}

/** A record of a change to the user's mailbox. */
export interface History {
  readonly id?: string;
  readonly labelsAdded?: readonly HistoryLabelAdded[];
  readonly labelsRemoved?: readonly HistoryLabelRemoved[];
  readonly messages?: readonly Message[];
  readonly messagesAdded?: readonly HistoryMessageAdded[];
  readonly messagesDeleted?: readonly HistoryMessageDeleted[];
}

/** Response of `drafts.list`. */
export interface ListDraftsResponse {
  readonly drafts?: readonly Draft[];
  readonly nextPageToken?: string;
  readonly resultSizeEstimate?: number;
}

/** Response of `history.list`. */
export interface ListHistoryResponse {
  readonly history?: readonly History[];
  readonly historyId?: string;
  readonly nextPageToken?: string;
}

/** Response of `labels.list`. */
export interface ListLabelsResponse {
  readonly labels?: readonly Label[];
}

/** Response of `messages.list`. */
export interface ListMessagesResponse {
  readonly messages?: readonly Message[];
  readonly nextPageToken?: string;
  readonly resultSizeEstimate?: number;
}

/** Response of `threads.list`. */
export interface ListThreadsResponse {
  readonly nextPageToken?: string;
  readonly resultSizeEstimate?: number;
  readonly threads?: readonly Thread[];
}

/** Auto-forwarding settings for an account. */
export interface AutoForwarding {
  readonly disposition?: string;
  readonly emailAddress?: string;
  readonly enabled?: boolean;
}

/** IMAP settings for an account. */
export interface ImapSettings {
  readonly autoExpunge?: boolean;
  readonly enabled?: boolean;
  readonly expungeBehavior?: string;
  readonly maxFolderSize?: number;
}

/** Language settings for an account. */
export interface LanguageSettings {
  readonly displayLanguage?: string;
}

/** POP settings for an account. */
export interface PopSettings {
  readonly accessWindow?: string;
  readonly disposition?: string;
}

/** Vacation responder settings for an account. */
export interface VacationSettings {
  readonly enableAutoReply?: boolean;
  readonly endTime?: string;
  readonly responseBodyHtml?: string;
  readonly responseBodyPlainText?: string;
  readonly responseSubject?: string;
  readonly restrictToContacts?: boolean;
  readonly restrictToDomain?: boolean;
  readonly startTime?: string;
}

/** Settings for a delegate. */
export interface Delegate {
  readonly delegateEmail?: string;
  readonly verificationStatus?: string;
}

/** Response of `settings.delegates.list`. */
export interface ListDelegatesResponse {
  readonly delegates?: readonly Delegate[];
}

/** A set of actions to perform on a message. */
export interface FilterAction {
  readonly addLabelIds?: readonly string[];
  readonly forward?: string;
  readonly removeLabelIds?: readonly string[];
}

/** Message matching criteria for a filter. */
export interface FilterCriteria {
  readonly excludeChats?: boolean;
  readonly from?: string;
  readonly hasAttachment?: boolean;
  readonly negatedQuery?: string;
  readonly query?: string;
  readonly size?: number;
  readonly sizeComparison?: string;
  readonly subject?: string;
  readonly to?: string;
}

/** Resource definition for Gmail filters. */
export interface Filter {
  readonly action?: FilterAction;
  readonly criteria?: FilterCriteria;
  readonly id?: string;
}

/** Response of `settings.filters.list`. */
export interface ListFiltersResponse {
  readonly filter?: readonly Filter[];
}

/** Settings for a forwarding address. */
export interface ForwardingAddress {
  readonly forwardingEmail?: string;
  readonly verificationStatus?: string;
}

/** Response of `settings.forwardingAddresses.list`. */
export interface ListForwardingAddressesResponse {
  readonly forwardingAddresses?: readonly ForwardingAddress[];
}

/** Configuration for communication with an SMTP service. */
export interface SmtpMsa {
  readonly host?: string;
  readonly password?: string;
  readonly port?: number;
  readonly securityMode?: string;
  readonly username?: string;
}

/** Settings associated with a send-as alias. */
export interface SendAs {
  readonly displayName?: string;
  readonly isDefault?: boolean;
  readonly isPrimary?: boolean;
  readonly replyToAddress?: string;
  readonly sendAsEmail?: string;
  readonly signature?: string;
  readonly smtpMsa?: SmtpMsa;
  readonly treatAsAlias?: boolean;
  readonly verificationStatus?: string;
}

/** Response of `settings.sendAs.list`. */
export interface ListSendAsResponse {
  readonly sendAs?: readonly SendAs[];
}

/** An S/MIME email config. */
export interface SmimeInfo {
  readonly encryptedKeyPassword?: string;
  readonly expiration?: string;
  readonly id?: string;
  readonly isDefault?: boolean;
  readonly issuerCn?: string;
  readonly pem?: string;
  readonly pkcs12?: string;
}

/** Response of `settings.sendAs.smimeInfo.list`. */
export interface ListSmimeInfoResponse {
  readonly smimeInfo?: readonly SmimeInfo[];
}

/** Key pair configuration used for signing and encryption. */
export interface SignAndEncryptKeyPairs {
  readonly encryptionKeyPairId?: string;
  readonly signingKeyPairId?: string;
}

/** Client-side encryption configuration for an email address. */
export interface CseIdentity {
  readonly emailAddress?: string;
  readonly primaryKeyPairId?: string;
  readonly signAndEncryptKeyPairs?: SignAndEncryptKeyPairs;
}

/** Metadata for hardware keys. */
export interface HardwareKeyMetadata {
  readonly description?: string;
}

/** Metadata for keys managed by a key access control list service. */
export interface KaclsKeyMetadata {
  readonly kaclsData?: string;
  readonly kaclsUri?: string;
}

/** Metadata for a private key instance. */
export interface CsePrivateKeyMetadata {
  readonly hardwareKeyMetadata?: HardwareKeyMetadata;
  readonly kaclsKeyMetadata?: KaclsKeyMetadata;
  readonly privateKeyMetadataId?: string;
}

/** A client-side encryption S/MIME key pair. */
export interface CseKeyPair {
  readonly disableTime?: string;
  readonly enablementState?: string;
  readonly keyPairId?: string;
  readonly pem?: string;
  readonly pkcs7?: string;
  readonly privateKeyMetadata?: readonly CsePrivateKeyMetadata[];
  readonly subjectEmailAddresses?: readonly string[];
}

/** Response of `settings.cse.identities.list`. */
export interface ListCseIdentitiesResponse {
  readonly cseIdentities?: readonly CseIdentity[];
  readonly nextPageToken?: string;
}

/** Response of `settings.cse.keypairs.list`. */
export interface ListCseKeyPairsResponse {
  readonly cseKeyPairs?: readonly CseKeyPair[];
  readonly nextPageToken?: string;
}

/** Request body of `messages.batchDelete`. */
export interface BatchDeleteMessagesRequest {
  readonly ids?: readonly string[];
}

/** Request body of `messages.batchModify`. */
export interface BatchModifyMessagesRequest {
  readonly addLabelIds?: readonly string[];
  readonly ids?: readonly string[];
  readonly removeLabelIds?: readonly string[];
}

/** Request body of `messages.modify`. */
export interface ModifyMessageRequest {
  readonly addLabelIds?: readonly string[];
  readonly removeLabelIds?: readonly string[];
}

/** Request body of `threads.modify`. */
export interface ModifyThreadRequest {
  readonly addLabelIds?: readonly string[];
  readonly removeLabelIds?: readonly string[];
}

/** Request body of `users.watch`. */
export interface WatchRequest {
  readonly labelFilterAction?: string;
  readonly labelFilterBehavior?: string;
  readonly labelIds?: readonly string[];
  readonly topicName?: string;
}

/** Response of `users.watch`. */
export interface WatchResponse {
  readonly expiration?: string;
  readonly historyId?: string;
}

/** Empty request body used by parameter-less CSE operations. */
export type EmptyRequest = Record<string, never>;

/** Format used when retrieving drafts, messages or threads. */
export type Format = "minimal" | "full" | "raw" | "metadata";

/** Source of Gmail's internal date when inserting or importing. */
export type InternalDateSource = "receivedTime" | "dateHeader";

/** History record kinds returned by `history.list`. */
export type HistoryType = "messageAdded" | "messageDeleted" | "labelAdded" | "labelRemoved";

/** Pagination query parameters. */
export interface PageQuery {
  readonly maxResults?: number;
  readonly pageToken?: string;
}

/** Pagination query parameters for CSE resources. */
export interface CsePageQuery {
  readonly pageSize?: number;
  readonly pageToken?: string;
}

/** Query parameters of `drafts.list`. */
export interface ListDraftsQuery extends PageQuery {
  readonly includeSpamTrash?: boolean;
  readonly q?: string;
}

/** Query parameters of `history.list`. */
export interface ListHistoryQuery extends PageQuery {
  readonly historyTypes?: readonly HistoryType[];
  readonly labelId?: string;
  readonly startHistoryId?: string;
}

/** Query parameters of `messages.list` and `threads.list`. */
export interface ListItemsQuery extends PageQuery {
  readonly includeSpamTrash?: boolean;
  readonly labelIds?: readonly string[];
  readonly q?: string;
}

/** Query parameters of `drafts.get` and `threads.get`. */
export interface FormatQuery {
  readonly format?: Format;
}

/** Query parameters of `messages.get` and `threads.get`. */
export interface MetadataQuery extends FormatQuery {
  readonly metadataHeaders?: readonly string[];
}

/** Query parameters of `messages.insert`. */
export interface InsertQuery {
  readonly deleted?: boolean;
  readonly internalDateSource?: InternalDateSource;
}

/** Query parameters of `messages.import`. */
export interface ImportQuery extends InsertQuery {
  readonly neverMarkSpam?: boolean;
  readonly processForCalendar?: boolean;
}

const DEFAULT_BASE_URL = "https://gmail.googleapis.com";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const U = "/gmail/v1/users/";
const DANGEROUS_KEYS = new Set<string>(["__proto__", "constructor", "prototype"]);
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_DEPTH = 32;
const MAX_NODES = 20_000;
const MAX_BODY_BYTES = 8 * 1024 * 1024;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/** Percent-encode a path segment, rejecting traversal and control characters. */
function enc(value: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new SecurityError("Path parameter must be a non-empty string");
  }
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Path parameter contains control characters");
  }
  if (/[\\/]/.test(value) || /(?:^|\.)\.(?:$|[\\/])/.test(value) || /%2e|%2f|%5c/i.test(value)) {
    throw new SecurityError("Path parameter contains a traversal sequence");
  }
  return encodeURIComponent(value);
}

/** Reject CRLF and other control characters in a header value. */
function sanitizeHeaderValue(value: string): string {
  if (CONTROL_CHARS.test(value)) {
    throw new SecurityError("Invalid control character in header value");
  }
  return value;
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, "unparseable body");
    }
    return text;
  }
}

function appendQuery(url: URL, query: object | undefined): void {
  if (!query) {
    return;
  }
  for (const [key, value] of Object.entries(query as Record<string, QueryValue>)) {
    if (DANGEROUS_KEYS.has(key)) {
      continue;
    }
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      for (const item of value) {
        url.searchParams.append(key, sanitizeHeaderValue(String(item)));
      }
    } else {
      url.searchParams.set(key, sanitizeHeaderValue(String(value)));
    }
  }
}

/** Reject prototype-polluting keys and pathological nesting/size in a JSON value. */
export function assertSafePayload(value: unknown, depth = 0, budget = { nodes: 0 }): void {
  if (depth > MAX_DEPTH) {
    throw new SecurityError("Payload nesting exceeds the maximum depth");
  }
  budget.nodes += 1;
  if (budget.nodes > MAX_NODES) {
    throw new SecurityError("Payload exceeds the maximum node count");
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      assertSafePayload(item, depth + 1, budget);
    }
    return;
  }
  if (value !== null && typeof value === "object") {
    for (const key of Object.keys(value as Record<string, unknown>)) {
      if (DANGEROUS_KEYS.has(key)) {
        throw new SecurityError(`Payload contains a forbidden key: ${key}`);
      }
      assertSafePayload((value as Record<string, unknown>)[key], depth + 1, budget);
    }
  }
}

/** 100% of the operations defined in the Gmail OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/gmail/v1/users/{userId}/drafts", operationId: "gmail.users.drafts.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/drafts", operationId: "gmail.users.drafts.create" },
  { method: "POST", path: "/gmail/v1/users/{userId}/drafts/send", operationId: "gmail.users.drafts.send" },
  { method: "DELETE", path: "/gmail/v1/users/{userId}/drafts/{id}", operationId: "gmail.users.drafts.delete" },
  { method: "GET", path: "/gmail/v1/users/{userId}/drafts/{id}", operationId: "gmail.users.drafts.get" },
  { method: "PUT", path: "/gmail/v1/users/{userId}/drafts/{id}", operationId: "gmail.users.drafts.update" },
  { method: "GET", path: "/gmail/v1/users/{userId}/history", operationId: "gmail.users.history.list" },
  { method: "GET", path: "/gmail/v1/users/{userId}/labels", operationId: "gmail.users.labels.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/labels", operationId: "gmail.users.labels.create" },
  { method: "DELETE", path: "/gmail/v1/users/{userId}/labels/{id}", operationId: "gmail.users.labels.delete" },
  { method: "GET", path: "/gmail/v1/users/{userId}/labels/{id}", operationId: "gmail.users.labels.get" },
  { method: "PATCH", path: "/gmail/v1/users/{userId}/labels/{id}", operationId: "gmail.users.labels.patch" },
  { method: "PUT", path: "/gmail/v1/users/{userId}/labels/{id}", operationId: "gmail.users.labels.update" },
  { method: "GET", path: "/gmail/v1/users/{userId}/messages", operationId: "gmail.users.messages.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages", operationId: "gmail.users.messages.insert" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages/batchDelete", operationId: "gmail.users.messages.batchDelete" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages/batchModify", operationId: "gmail.users.messages.batchModify" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages/import", operationId: "gmail.users.messages.import" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages/send", operationId: "gmail.users.messages.send" },
  { method: "DELETE", path: "/gmail/v1/users/{userId}/messages/{id}", operationId: "gmail.users.messages.delete" },
  { method: "GET", path: "/gmail/v1/users/{userId}/messages/{id}", operationId: "gmail.users.messages.get" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages/{id}/modify", operationId: "gmail.users.messages.modify" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages/{id}/trash", operationId: "gmail.users.messages.trash" },
  { method: "POST", path: "/gmail/v1/users/{userId}/messages/{id}/untrash", operationId: "gmail.users.messages.untrash" },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/messages/{messageId}/attachments/{id}",
    operationId: "gmail.users.messages.attachments.get",
  },
  { method: "GET", path: "/gmail/v1/users/{userId}/profile", operationId: "gmail.users.getProfile" },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/autoForwarding", operationId: "gmail.users.settings.getAutoForwarding" },
  { method: "PUT", path: "/gmail/v1/users/{userId}/settings/autoForwarding", operationId: "gmail.users.settings.updateAutoForwarding" },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/cse/identities", operationId: "gmail.users.settings.cse.identities.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/settings/cse/identities", operationId: "gmail.users.settings.cse.identities.create" },
  {
    method: "DELETE",
    path: "/gmail/v1/users/{userId}/settings/cse/identities/{cseEmailAddress}",
    operationId: "gmail.users.settings.cse.identities.delete",
  },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/settings/cse/identities/{cseEmailAddress}",
    operationId: "gmail.users.settings.cse.identities.get",
  },
  {
    method: "PATCH",
    path: "/gmail/v1/users/{userId}/settings/cse/identities/{emailAddress}",
    operationId: "gmail.users.settings.cse.identities.patch",
  },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/cse/keypairs", operationId: "gmail.users.settings.cse.keypairs.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/settings/cse/keypairs", operationId: "gmail.users.settings.cse.keypairs.create" },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/settings/cse/keypairs/{keyPairId}",
    operationId: "gmail.users.settings.cse.keypairs.get",
  },
  {
    method: "POST",
    path: "/gmail/v1/users/{userId}/settings/cse/keypairs/{keyPairId}:disable",
    operationId: "gmail.users.settings.cse.keypairs.disable",
  },
  {
    method: "POST",
    path: "/gmail/v1/users/{userId}/settings/cse/keypairs/{keyPairId}:enable",
    operationId: "gmail.users.settings.cse.keypairs.enable",
  },
  {
    method: "POST",
    path: "/gmail/v1/users/{userId}/settings/cse/keypairs/{keyPairId}:obliterate",
    operationId: "gmail.users.settings.cse.keypairs.obliterate",
  },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/delegates", operationId: "gmail.users.settings.delegates.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/settings/delegates", operationId: "gmail.users.settings.delegates.create" },
  {
    method: "DELETE",
    path: "/gmail/v1/users/{userId}/settings/delegates/{delegateEmail}",
    operationId: "gmail.users.settings.delegates.delete",
  },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/settings/delegates/{delegateEmail}",
    operationId: "gmail.users.settings.delegates.get",
  },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/filters", operationId: "gmail.users.settings.filters.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/settings/filters", operationId: "gmail.users.settings.filters.create" },
  { method: "DELETE", path: "/gmail/v1/users/{userId}/settings/filters/{id}", operationId: "gmail.users.settings.filters.delete" },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/filters/{id}", operationId: "gmail.users.settings.filters.get" },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/settings/forwardingAddresses",
    operationId: "gmail.users.settings.forwardingAddresses.list",
  },
  {
    method: "POST",
    path: "/gmail/v1/users/{userId}/settings/forwardingAddresses",
    operationId: "gmail.users.settings.forwardingAddresses.create",
  },
  {
    method: "DELETE",
    path: "/gmail/v1/users/{userId}/settings/forwardingAddresses/{forwardingEmail}",
    operationId: "gmail.users.settings.forwardingAddresses.delete",
  },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/settings/forwardingAddresses/{forwardingEmail}",
    operationId: "gmail.users.settings.forwardingAddresses.get",
  },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/imap", operationId: "gmail.users.settings.getImap" },
  { method: "PUT", path: "/gmail/v1/users/{userId}/settings/imap", operationId: "gmail.users.settings.updateImap" },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/language", operationId: "gmail.users.settings.getLanguage" },
  { method: "PUT", path: "/gmail/v1/users/{userId}/settings/language", operationId: "gmail.users.settings.updateLanguage" },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/pop", operationId: "gmail.users.settings.getPop" },
  { method: "PUT", path: "/gmail/v1/users/{userId}/settings/pop", operationId: "gmail.users.settings.updatePop" },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/sendAs", operationId: "gmail.users.settings.sendAs.list" },
  { method: "POST", path: "/gmail/v1/users/{userId}/settings/sendAs", operationId: "gmail.users.settings.sendAs.create" },
  {
    method: "DELETE",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}",
    operationId: "gmail.users.settings.sendAs.delete",
  },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}", operationId: "gmail.users.settings.sendAs.get" },
  {
    method: "PATCH",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}",
    operationId: "gmail.users.settings.sendAs.patch",
  },
  {
    method: "PUT",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}",
    operationId: "gmail.users.settings.sendAs.update",
  },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}/smimeInfo",
    operationId: "gmail.users.settings.sendAs.smimeInfo.list",
  },
  {
    method: "POST",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}/smimeInfo",
    operationId: "gmail.users.settings.sendAs.smimeInfo.insert",
  },
  {
    method: "DELETE",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}/smimeInfo/{id}",
    operationId: "gmail.users.settings.sendAs.smimeInfo.delete",
  },
  {
    method: "GET",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}/smimeInfo/{id}",
    operationId: "gmail.users.settings.sendAs.smimeInfo.get",
  },
  {
    method: "POST",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}/smimeInfo/{id}/setDefault",
    operationId: "gmail.users.settings.sendAs.smimeInfo.setDefault",
  },
  {
    method: "POST",
    path: "/gmail/v1/users/{userId}/settings/sendAs/{sendAsEmail}/verify",
    operationId: "gmail.users.settings.sendAs.verify",
  },
  { method: "GET", path: "/gmail/v1/users/{userId}/settings/vacation", operationId: "gmail.users.settings.getVacation" },
  { method: "PUT", path: "/gmail/v1/users/{userId}/settings/vacation", operationId: "gmail.users.settings.updateVacation" },
  { method: "POST", path: "/gmail/v1/users/{userId}/stop", operationId: "gmail.users.stop" },
  { method: "GET", path: "/gmail/v1/users/{userId}/threads", operationId: "gmail.users.threads.list" },
  { method: "DELETE", path: "/gmail/v1/users/{userId}/threads/{id}", operationId: "gmail.users.threads.delete" },
  { method: "GET", path: "/gmail/v1/users/{userId}/threads/{id}", operationId: "gmail.users.threads.get" },
  { method: "POST", path: "/gmail/v1/users/{userId}/threads/{id}/modify", operationId: "gmail.users.threads.modify" },
  { method: "POST", path: "/gmail/v1/users/{userId}/threads/{id}/trash", operationId: "gmail.users.threads.trash" },
  { method: "POST", path: "/gmail/v1/users/{userId}/threads/{id}/untrash", operationId: "gmail.users.threads.untrash" },
  { method: "POST", path: "/gmail/v1/users/{userId}/watch", operationId: "gmail.users.watch" },
];

/**
 * Typed Gmail API client.
 *
 * @example
 * const client = new OrchidClient({ accessToken });
 * const profile = await client.usersGetProfile("me");
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly tokenProvider: (() => Promise<string>) | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private tokenPromise: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    const base = options.baseUrl ?? DEFAULT_BASE_URL;
    const parsed = new URL(base);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${parsed.protocol}`);
    }
    this.baseUrl = base;
    this.accessToken = options.accessToken;
    this.tokenProvider = options.tokenProvider;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: object): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const origin = new URL(base).origin;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new SecurityError(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== origin || url.hostname !== new URL(base).hostname) {
      throw new SecurityError("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  private async resolveToken(): Promise<string | undefined> {
    if (this.tokenProvider === undefined) {
      return this.accessToken;
    }
    if (this.tokenPromise === null) {
      this.tokenPromise = this.tokenProvider().finally(() => {
        this.tokenPromise = null;
      });
    }
    return this.tokenPromise;
  }

  /** Generic transport used by every typed endpoint method. */
  async call<T>(method: string, path: string, opts: CallOptions = {}): Promise<T> {
    const url = this.buildUrl(path, opts.query);
    if (opts.body !== undefined) {
      assertSafePayload(opts.body);
    }
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forward = (): void => controller.abort();
      opts.signal?.addEventListener("abort", forward, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderValue(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        const token = await this.resolveToken();
        if (token) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(token)}`);
        }
        let body: string | undefined;
        if (opts.body !== undefined) {
          body = JSON.stringify(opts.body);
          if (body.length > MAX_BODY_BYTES) {
            throw new SecurityError("Request body exceeds the maximum size");
          }
          headers.set("Content-Type", opts.contentType ?? "application/json");
        }
        const response = await this.fetchFn(url, { method, headers, body, signal: controller.signal });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError || error instanceof SecurityError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        opts.signal?.removeEventListener("abort", forward);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }

  draftsList(userId: string, query: ListDraftsQuery = {}, options: RequestOptions = {}): Promise<ListDraftsResponse> {
    return this.call<ListDraftsResponse>("GET", `${U}${enc(userId)}/drafts`, { query, ...options });
  }

  draftsCreate(userId: string, body: Draft, options: RequestOptions = {}): Promise<Draft> {
    return this.call<Draft>("POST", `${U}${enc(userId)}/drafts`, { body, ...options });
  }

  draftsSend(userId: string, body: Draft, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("POST", `${U}${enc(userId)}/drafts/send`, { body, ...options });
  }

  draftsDelete(userId: string, id: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", `${U}${enc(userId)}/drafts/${enc(id)}`, { ...options });
  }

  draftsGet(userId: string, id: string, query: FormatQuery = {}, options: RequestOptions = {}): Promise<Draft> {
    return this.call<Draft>("GET", `${U}${enc(userId)}/drafts/${enc(id)}`, { query, ...options });
  }

  draftsUpdate(userId: string, id: string, body: Draft, options: RequestOptions = {}): Promise<Draft> {
    return this.call<Draft>("PUT", `${U}${enc(userId)}/drafts/${enc(id)}`, { body, ...options });
  }

  historyList(userId: string, query: ListHistoryQuery = {}, options: RequestOptions = {}): Promise<ListHistoryResponse> {
    return this.call<ListHistoryResponse>("GET", `${U}${enc(userId)}/history`, { query, ...options });
  }

  labelsList(userId: string, options: RequestOptions = {}): Promise<ListLabelsResponse> {
    return this.call<ListLabelsResponse>("GET", `${U}${enc(userId)}/labels`, { ...options });
  }

  labelsCreate(userId: string, body: Label, options: RequestOptions = {}): Promise<Label> {
    return this.call<Label>("POST", `${U}${enc(userId)}/labels`, { body, ...options });
  }

  labelsDelete(userId: string, id: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", `${U}${enc(userId)}/labels/${enc(id)}`, { ...options });
  }

  labelsGet(userId: string, id: string, options: RequestOptions = {}): Promise<Label> {
    return this.call<Label>("GET", `${U}${enc(userId)}/labels/${enc(id)}`, { ...options });
  }

  labelsPatch(userId: string, id: string, body: Label, options: RequestOptions = {}): Promise<Label> {
    return this.call<Label>("PATCH", `${U}${enc(userId)}/labels/${enc(id)}`, { body, ...options });
  }

  labelsUpdate(userId: string, id: string, body: Label, options: RequestOptions = {}): Promise<Label> {
    return this.call<Label>("PUT", `${U}${enc(userId)}/labels/${enc(id)}`, { body, ...options });
  }

  messagesList(userId: string, query: ListItemsQuery = {}, options: RequestOptions = {}): Promise<ListMessagesResponse> {
    return this.call<ListMessagesResponse>("GET", `${U}${enc(userId)}/messages`, { query, ...options });
  }

  messagesInsert(userId: string, body: Message, query: InsertQuery = {}, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("POST", `${U}${enc(userId)}/messages`, { query, body, ...options });
  }

  messagesBatchDelete(userId: string, body: BatchDeleteMessagesRequest, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", `${U}${enc(userId)}/messages/batchDelete`, { body, ...options });
  }

  messagesBatchModify(userId: string, body: BatchModifyMessagesRequest, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", `${U}${enc(userId)}/messages/batchModify`, { body, ...options });
  }

  messagesImport(userId: string, body: Message, query: ImportQuery = {}, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("POST", `${U}${enc(userId)}/messages/import`, { query, body, ...options });
  }

  messagesSend(userId: string, body: Message, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("POST", `${U}${enc(userId)}/messages/send`, { body, ...options });
  }

  messagesDelete(userId: string, id: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", `${U}${enc(userId)}/messages/${enc(id)}`, { ...options });
  }

  messagesGet(userId: string, id: string, query: MetadataQuery = {}, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("GET", `${U}${enc(userId)}/messages/${enc(id)}`, { query, ...options });
  }

  messagesModify(userId: string, id: string, body: ModifyMessageRequest, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("POST", `${U}${enc(userId)}/messages/${enc(id)}/modify`, { body, ...options });
  }

  messagesTrash(userId: string, id: string, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("POST", `${U}${enc(userId)}/messages/${enc(id)}/trash`, { ...options });
  }

  messagesUntrash(userId: string, id: string, options: RequestOptions = {}): Promise<Message> {
    return this.call<Message>("POST", `${U}${enc(userId)}/messages/${enc(id)}/untrash`, { ...options });
  }

  messagesAttachmentsGet(userId: string, messageId: string, id: string, options: RequestOptions = {}): Promise<MessagePartBody> {
    const path = `${U}${enc(userId)}/messages/${enc(messageId)}/attachments/${enc(id)}`;
    return this.call<MessagePartBody>("GET", path, { ...options });
  }

  usersGetProfile(userId: string, options: RequestOptions = {}): Promise<Profile> {
    return this.call<Profile>("GET", `${U}${enc(userId)}/profile`, { ...options });
  }

  settingsGetAutoForwarding(userId: string, options: RequestOptions = {}): Promise<AutoForwarding> {
    return this.call<AutoForwarding>("GET", `${U}${enc(userId)}/settings/autoForwarding`, { ...options });
  }

  settingsUpdateAutoForwarding(userId: string, body: AutoForwarding, options: RequestOptions = {}): Promise<AutoForwarding> {
    return this.call<AutoForwarding>("PUT", `${U}${enc(userId)}/settings/autoForwarding`, { body, ...options });
  }

  settingsCseIdentitiesList(userId: string, query: CsePageQuery = {}, options: RequestOptions = {}): Promise<ListCseIdentitiesResponse> {
    return this.call<ListCseIdentitiesResponse>("GET", `${U}${enc(userId)}/settings/cse/identities`, { query, ...options });
  }

  settingsCseIdentitiesCreate(userId: string, body: CseIdentity, options: RequestOptions = {}): Promise<CseIdentity> {
    return this.call<CseIdentity>("POST", `${U}${enc(userId)}/settings/cse/identities`, { body, ...options });
  }

  settingsCseIdentitiesDelete(userId: string, cseEmailAddress: string, options: RequestOptions = {}): Promise<void> {
    const path = `${U}${enc(userId)}/settings/cse/identities/${enc(cseEmailAddress)}`;
    return this.call<void>("DELETE", path, { ...options });
  }

  settingsCseIdentitiesGet(userId: string, cseEmailAddress: string, options: RequestOptions = {}): Promise<CseIdentity> {
    const path = `${U}${enc(userId)}/settings/cse/identities/${enc(cseEmailAddress)}`;
    return this.call<CseIdentity>("GET", path, { ...options });
  }

  settingsCseIdentitiesPatch(userId: string, emailAddress: string, body: CseIdentity, options: RequestOptions = {}): Promise<CseIdentity> {
    const path = `${U}${enc(userId)}/settings/cse/identities/${enc(emailAddress)}`;
    return this.call<CseIdentity>("PATCH", path, { body, ...options });
  }

  settingsCseKeypairsList(userId: string, query: CsePageQuery = {}, options: RequestOptions = {}): Promise<ListCseKeyPairsResponse> {
    return this.call<ListCseKeyPairsResponse>("GET", `${U}${enc(userId)}/settings/cse/keypairs`, { query, ...options });
  }

  settingsCseKeypairsCreate(userId: string, body: CseKeyPair, options: RequestOptions = {}): Promise<CseKeyPair> {
    return this.call<CseKeyPair>("POST", `${U}${enc(userId)}/settings/cse/keypairs`, { body, ...options });
  }

  settingsCseKeypairsGet(userId: string, keyPairId: string, options: RequestOptions = {}): Promise<CseKeyPair> {
    return this.call<CseKeyPair>("GET", `${U}${enc(userId)}/settings/cse/keypairs/${enc(keyPairId)}`, { ...options });
  }

  settingsCseKeypairsDisable(userId: string, keyPairId: string, body: EmptyRequest, options: RequestOptions = {}): Promise<CseKeyPair> {
    const path = `${U}${enc(userId)}/settings/cse/keypairs/${enc(keyPairId)}:disable`;
    return this.call<CseKeyPair>("POST", path, { body, ...options });
  }

  settingsCseKeypairsEnable(userId: string, keyPairId: string, body: EmptyRequest, options: RequestOptions = {}): Promise<CseKeyPair> {
    const path = `${U}${enc(userId)}/settings/cse/keypairs/${enc(keyPairId)}:enable`;
    return this.call<CseKeyPair>("POST", path, { body, ...options });
  }

  settingsCseKeypairsObliterate(userId: string, keyPairId: string, body: EmptyRequest, options: RequestOptions = {}): Promise<void> {
    const path = `${U}${enc(userId)}/settings/cse/keypairs/${enc(keyPairId)}:obliterate`;
    return this.call<void>("POST", path, { body, ...options });
  }

  settingsDelegatesList(userId: string, options: RequestOptions = {}): Promise<ListDelegatesResponse> {
    return this.call<ListDelegatesResponse>("GET", `${U}${enc(userId)}/settings/delegates`, { ...options });
  }

  settingsDelegatesCreate(userId: string, body: Delegate, options: RequestOptions = {}): Promise<Delegate> {
    return this.call<Delegate>("POST", `${U}${enc(userId)}/settings/delegates`, { body, ...options });
  }

  settingsDelegatesDelete(userId: string, delegateEmail: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", `${U}${enc(userId)}/settings/delegates/${enc(delegateEmail)}`, { ...options });
  }

  settingsDelegatesGet(userId: string, delegateEmail: string, options: RequestOptions = {}): Promise<Delegate> {
    return this.call<Delegate>("GET", `${U}${enc(userId)}/settings/delegates/${enc(delegateEmail)}`, { ...options });
  }

  settingsFiltersList(userId: string, options: RequestOptions = {}): Promise<ListFiltersResponse> {
    return this.call<ListFiltersResponse>("GET", `${U}${enc(userId)}/settings/filters`, { ...options });
  }

  settingsFiltersCreate(userId: string, body: Filter, options: RequestOptions = {}): Promise<Filter> {
    return this.call<Filter>("POST", `${U}${enc(userId)}/settings/filters`, { body, ...options });
  }

  settingsFiltersDelete(userId: string, id: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", `${U}${enc(userId)}/settings/filters/${enc(id)}`, { ...options });
  }

  settingsFiltersGet(userId: string, id: string, options: RequestOptions = {}): Promise<Filter> {
    return this.call<Filter>("GET", `${U}${enc(userId)}/settings/filters/${enc(id)}`, { ...options });
  }

  settingsForwardingAddressesList(userId: string, options: RequestOptions = {}): Promise<ListForwardingAddressesResponse> {
    return this.call<ListForwardingAddressesResponse>("GET", `${U}${enc(userId)}/settings/forwardingAddresses`, { ...options });
  }

  settingsForwardingAddressesCreate(userId: string, body: ForwardingAddress, options: RequestOptions = {}): Promise<ForwardingAddress> {
    return this.call<ForwardingAddress>("POST", `${U}${enc(userId)}/settings/forwardingAddresses`, { body, ...options });
  }

  settingsForwardingAddressesDelete(userId: string, forwardingEmail: string, options: RequestOptions = {}): Promise<void> {
    const path = `${U}${enc(userId)}/settings/forwardingAddresses/${enc(forwardingEmail)}`;
    return this.call<void>("DELETE", path, { ...options });
  }

  settingsForwardingAddressesGet(userId: string, forwardingEmail: string, options: RequestOptions = {}): Promise<ForwardingAddress> {
    const path = `${U}${enc(userId)}/settings/forwardingAddresses/${enc(forwardingEmail)}`;
    return this.call<ForwardingAddress>("GET", path, { ...options });
  }

  settingsGetImap(userId: string, options: RequestOptions = {}): Promise<ImapSettings> {
    return this.call<ImapSettings>("GET", `${U}${enc(userId)}/settings/imap`, { ...options });
  }

  settingsUpdateImap(userId: string, body: ImapSettings, options: RequestOptions = {}): Promise<ImapSettings> {
    return this.call<ImapSettings>("PUT", `${U}${enc(userId)}/settings/imap`, { body, ...options });
  }

  settingsGetLanguage(userId: string, options: RequestOptions = {}): Promise<LanguageSettings> {
    return this.call<LanguageSettings>("GET", `${U}${enc(userId)}/settings/language`, { ...options });
  }

  settingsUpdateLanguage(userId: string, body: LanguageSettings, options: RequestOptions = {}): Promise<LanguageSettings> {
    return this.call<LanguageSettings>("PUT", `${U}${enc(userId)}/settings/language`, { body, ...options });
  }

  settingsGetPop(userId: string, options: RequestOptions = {}): Promise<PopSettings> {
    return this.call<PopSettings>("GET", `${U}${enc(userId)}/settings/pop`, { ...options });
  }

  settingsUpdatePop(userId: string, body: PopSettings, options: RequestOptions = {}): Promise<PopSettings> {
    return this.call<PopSettings>("PUT", `${U}${enc(userId)}/settings/pop`, { body, ...options });
  }

  settingsSendAsList(userId: string, options: RequestOptions = {}): Promise<ListSendAsResponse> {
    return this.call<ListSendAsResponse>("GET", `${U}${enc(userId)}/settings/sendAs`, { ...options });
  }

  settingsSendAsCreate(userId: string, body: SendAs, options: RequestOptions = {}): Promise<SendAs> {
    return this.call<SendAs>("POST", `${U}${enc(userId)}/settings/sendAs`, { body, ...options });
  }

  settingsSendAsDelete(userId: string, sendAsEmail: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}`, { ...options });
  }

  settingsSendAsGet(userId: string, sendAsEmail: string, options: RequestOptions = {}): Promise<SendAs> {
    return this.call<SendAs>("GET", `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}`, { ...options });
  }

  settingsSendAsPatch(userId: string, sendAsEmail: string, body: SendAs, options: RequestOptions = {}): Promise<SendAs> {
    return this.call<SendAs>("PATCH", `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}`, { body, ...options });
  }

  settingsSendAsUpdate(userId: string, sendAsEmail: string, body: SendAs, options: RequestOptions = {}): Promise<SendAs> {
    return this.call<SendAs>("PUT", `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}`, { body, ...options });
  }

  settingsSendAsSmimeInfoList(userId: string, sendAsEmail: string, options: RequestOptions = {}): Promise<ListSmimeInfoResponse> {
    const path = `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}/smimeInfo`;
    return this.call<ListSmimeInfoResponse>("GET", path, { ...options });
  }

  settingsSendAsSmimeInfoInsert(userId: string, sendAsEmail: string, body: SmimeInfo, options: RequestOptions = {}): Promise<SmimeInfo> {
    const path = `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}/smimeInfo`;
    return this.call<SmimeInfo>("POST", path, { body, ...options });
  }

  settingsSendAsSmimeInfoDelete(userId: string, sendAsEmail: string, id: string, options: RequestOptions = {}): Promise<void> {
    const path = `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}/smimeInfo/${enc(id)}`;
    return this.call<void>("DELETE", path, { ...options });
  }

  settingsSendAsSmimeInfoGet(userId: string, sendAsEmail: string, id: string, options: RequestOptions = {}): Promise<SmimeInfo> {
    const path = `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}/smimeInfo/${enc(id)}`;
    return this.call<SmimeInfo>("GET", path, { ...options });
  }

  settingsSendAsSmimeInfoSetDefault(userId: string, sendAsEmail: string, id: string, options: RequestOptions = {}): Promise<void> {
    const path = `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}/smimeInfo/${enc(id)}/setDefault`;
    return this.call<void>("POST", path, { ...options });
  }

  settingsSendAsVerify(userId: string, sendAsEmail: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", `${U}${enc(userId)}/settings/sendAs/${enc(sendAsEmail)}/verify`, { ...options });
  }

  settingsGetVacation(userId: string, options: RequestOptions = {}): Promise<VacationSettings> {
    return this.call<VacationSettings>("GET", `${U}${enc(userId)}/settings/vacation`, { ...options });
  }

  settingsUpdateVacation(userId: string, body: VacationSettings, options: RequestOptions = {}): Promise<VacationSettings> {
    return this.call<VacationSettings>("PUT", `${U}${enc(userId)}/settings/vacation`, { body, ...options });
  }

  usersStop(userId: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", `${U}${enc(userId)}/stop`, { ...options });
  }

  threadsList(userId: string, query: ListItemsQuery = {}, options: RequestOptions = {}): Promise<ListThreadsResponse> {
    return this.call<ListThreadsResponse>("GET", `${U}${enc(userId)}/threads`, { query, ...options });
  }

  threadsDelete(userId: string, id: string, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", `${U}${enc(userId)}/threads/${enc(id)}`, { ...options });
  }

  threadsGet(userId: string, id: string, query: MetadataQuery = {}, options: RequestOptions = {}): Promise<Thread> {
    return this.call<Thread>("GET", `${U}${enc(userId)}/threads/${enc(id)}`, { query, ...options });
  }

  threadsModify(userId: string, id: string, body: ModifyThreadRequest, options: RequestOptions = {}): Promise<Thread> {
    return this.call<Thread>("POST", `${U}${enc(userId)}/threads/${enc(id)}/modify`, { body, ...options });
  }

  threadsTrash(userId: string, id: string, options: RequestOptions = {}): Promise<Thread> {
    return this.call<Thread>("POST", `${U}${enc(userId)}/threads/${enc(id)}/trash`, { ...options });
  }

  threadsUntrash(userId: string, id: string, options: RequestOptions = {}): Promise<Thread> {
    return this.call<Thread>("POST", `${U}${enc(userId)}/threads/${enc(id)}/untrash`, { ...options });
  }

  usersWatch(userId: string, body: WatchRequest, options: RequestOptions = {}): Promise<WatchResponse> {
    return this.call<WatchResponse>("POST", `${U}${enc(userId)}/watch`, { body, ...options });
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
