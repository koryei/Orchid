/**
 * Zero-dependency TypeScript SDK for the ExaVault 2.0 REST API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `Blob`), so the same code runs in browsers, Bun, Deno and
 * Node 18+ without polyfills.
 *
 * Every operation is described once in the {@link ROUTES} table; the typed
 * methods declared in {@link Operations} are dispatched from that table, so a
 * route name, path and verb is never repeated in the shipped bundle.
 */
import { assertSafeBaseUrl, assertSafeHeader, assertSafeQueryValue, encodePathSegment } from "./security.js";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "HEAD" | "OPTIONS";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type QueryValue = string | number | boolean | undefined | null | readonly (string | number)[];

export type QueryParams = { readonly [key: string]: QueryValue };

export interface EndpointSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
}

/** A single JSON:API resource envelope. */
export interface JsonApiResource {
  readonly id?: number | string;
  readonly type?: string;
  readonly attributes?: { readonly [key: string]: Json };
  readonly relationships?: { readonly [key: string]: Json };
}

/** A JSON:API document as returned by ExaVault. */
export interface JsonApiDocument<T = JsonApiResource> {
  readonly data?: T | T[];
  readonly included?: JsonApiResource[];
  readonly responseStatus?: number;
  readonly returnedResults?: number;
  readonly totalResults?: number;
}

export type AccountResource = JsonApiResource;
export type ResourceResource = JsonApiResource;
export type ShareResource = JsonApiResource;
export type UserResource = JsonApiResource;
export type EmailListResource = JsonApiResource;
export type NotificationResource = JsonApiResource;
export type FormResource = JsonApiResource;
export type SSHKeyResource = JsonApiResource;
export type WebhookResource = JsonApiResource;

export type AccountResponse = JsonApiDocument<AccountResource>;
export type ResourceResponse = JsonApiDocument<ResourceResource>;
export type ResourceCollectionResponse = JsonApiDocument<ResourceResource>;
export type ShareResponse = JsonApiDocument<ShareResource>;
export type ShareCollectionResponse = JsonApiDocument<ShareResource>;
export type UserResponse = JsonApiDocument<UserResource>;
export type UserCollectionResponse = JsonApiDocument<UserResource>;
export type EmailListResponse = JsonApiDocument<EmailListResource>;
export type EmailListCollectionResponse = JsonApiDocument<EmailListResource>;
export type NotificationResponse = JsonApiDocument<NotificationResource>;
export type NotificationCollectionResponse = JsonApiDocument<NotificationResource>;
export type FormResponse = JsonApiDocument<FormResource>;
export type FormEntryResponse = JsonApiDocument<JsonApiResource>;
export type SSHKeyResponse = JsonApiDocument<SSHKeyResource>;
export type SSHKeyCollectionResponse = JsonApiDocument<SSHKeyResource>;
export type WebhookResponse = JsonApiDocument<WebhookResource>;
export type WebhookCollectionResponse = JsonApiDocument<WebhookResource>;
export type WebhookActivityResponse = JsonApiDocument<JsonApiResource>;
export type SessionActivityResponse = JsonApiDocument<JsonApiResource>;
export type PreviewFileResponse = JsonApiDocument<JsonApiResource>;
export type ShareRecipientsResponse = { readonly data?: string[]; readonly responseStatus?: number };
export type EmptyResponse = { readonly data?: string[]; readonly responseStatus?: number };
export type ResourceMultiResponse = { readonly responses?: JsonApiResource[] };
export type ResourceCopyMove = { readonly data?: ResourceResource; readonly meta?: { readonly [key: string]: Json } };

export type AccessMode = {
  readonly delete?: boolean;
  readonly download?: boolean;
  readonly modify?: boolean;
  readonly upload?: boolean;
};

export type UserPermissionsBody = {
  readonly changePassword?: boolean;
  readonly delete?: boolean;
  readonly deleteFormData?: boolean;
  readonly download?: boolean;
  readonly list?: boolean;
  readonly modify?: boolean;
  readonly notification?: boolean;
  readonly share?: boolean;
  readonly upload?: boolean;
  readonly viewFormData?: boolean;
};

export type PageQuery = {
  readonly offset?: number;
  readonly limit?: number;
  readonly sort?: string;
  readonly include?: string;
};

export type AccountQuery = { readonly include?: string };

export type SessionLogQuery = {
  readonly startDate?: string;
  readonly endDate?: string;
  readonly ipAddress?: string;
  readonly username?: string;
  readonly path?: string;
  readonly type?: string;
  readonly offset?: number;
  readonly limit?: number;
  readonly sort?: string;
};

export type WebhookLogQuery = {
  readonly startDate?: string;
  readonly endDate?: string;
  readonly endpointUrl?: string;
  readonly event?: string;
  readonly statusCode?: number;
  readonly resourcePath?: string;
  readonly username?: string;
  readonly offset?: number;
  readonly limit?: number;
  readonly sort?: string;
};

export type ListQuery = {
  readonly offset?: number;
  readonly limit?: number;
  readonly sort?: string;
  readonly type?: string;
  readonly include?: string;
};

export type SearchResourceQuery = ListQuery & {
  readonly resource: string;
  readonly name?: string;
};

export type FormQuery = { readonly include?: string };
export type FormByShareHashQuery = { readonly shareHash: string; readonly include?: string };
export type EntriesQuery = { readonly limit?: number; readonly offset?: number };
export type ResourceQuery = { readonly resource: string; readonly include?: string };
export type DownloadQuery = { readonly "resources[]": readonly string[]; readonly downloadArchiveName?: string };
export type PreviewQuery = {
  readonly resource: string;
  readonly size: "small" | "medium" | "large";
  readonly width?: number;
  readonly height?: number;
  readonly page?: number;
};
export type UploadQuery = {
  readonly path: string;
  readonly fileSize: number;
  readonly resume?: boolean;
  readonly allowOverwrite?: boolean;
  readonly offsetBytes?: number;
};
export type ShareListQuery = {
  readonly offset?: number;
  readonly limit?: number;
  readonly scope?: "all" | "active" | "currentUser";
  readonly sort?: "created" | "-created";
  readonly type?: "receive" | "shared_folder" | "send";
  readonly include?: string;
  readonly name?: string;
  readonly recipient?: string;
  readonly message?: string;
  readonly username?: string;
  readonly search?: string;
};
export type SSHKeyListQuery = { readonly userId?: string; readonly limit?: number; readonly offset?: number };
export type UserListQuery = {
  readonly username?: string;
  readonly homeResource?: string;
  readonly nickname?: string;
  readonly email?: string;
  readonly role?: string;
  readonly status?: number;
  readonly search?: string;
  readonly offset?: number;
  readonly sort?: string;
  readonly limit?: number;
  readonly include?: string;
};
export type NotificationListQuery = {
  readonly type?: "file" | "folder" | "shared_folder" | "send_receipt" | "share_receipt" | "file_drop";
  readonly offset?: number;
  readonly sort?: string;
  readonly limit?: number;
  readonly include?: "resource" | "share" | "user";
  readonly action?: "connect" | "download" | "upload" | "delete" | "all";
};

export type UpdateAccountBody = {
  readonly accountOnboarding?: boolean;
  readonly allowedIpRanges?: ReadonlyArray<{ readonly ipStart?: string; readonly ipEnd?: string }>;
  readonly brandingSettings?: {
    readonly companyName?: string;
    readonly customEmail?: string;
    readonly theme?: string;
  };
  readonly complexPasswords?: boolean;
  readonly customSignature?: string;
  readonly emailContent?: string;
  readonly emailSubject?: string;
  readonly externalDomain?: string;
  readonly quota?: {
    readonly noticeEnabled?: boolean;
    readonly noticeThreshold?: number;
    readonly transactionsNoticeEnabled?: boolean;
    readonly transactionsNoticeThreshold?: number;
  };
  readonly secureOnly?: boolean;
  readonly showReferralLinks?: boolean;
};

export type AddEmailListBody = { readonly name: string; readonly emails: readonly string[] };
export type UpdateEmailListBody = { readonly name?: string; readonly emails?: readonly string[] };
export type SendReferralEmailBody = { readonly emails: readonly string[]; readonly message: string };
export type DeleteResourcesBody = { readonly resources: readonly string[] };
export type AddFolderBody = { readonly path?: string; readonly name?: string; readonly parentResource?: string };
export type CompressFilesBody = {
  readonly resources: readonly string[];
  readonly archiveName?: string;
  readonly parentResource?: string;
};
export type CopyResourcesBody = { readonly resources: readonly string[]; readonly parentResource: string };
export type MoveResourcesBody = { readonly resources: readonly string[]; readonly parentResource: string };
export type ExtractFilesBody = { readonly resource: string; readonly parentResource: string };
export type UpdateResourceByIdBody = { readonly name?: string };
export type ResendInvitationsBody = { readonly recipientId?: number };

export type ShareRecipientBody = { readonly email?: string; readonly type?: string };

export type AddShareBody = {
  readonly type: "shared_folder" | "receive" | "send";
  readonly name: string;
  readonly accessMode?: AccessMode;
  readonly embed?: boolean;
  readonly expiration?: string;
  readonly fileDropCreateFolders?: boolean;
  readonly hasNotification?: boolean;
  readonly isPublic?: boolean;
  readonly messageBody?: string | null;
  readonly messageSubject?: string;
  readonly notificationEmails?: readonly string[];
  readonly password?: string | null;
  readonly recipients?: readonly ShareRecipientBody[];
  readonly requireEmail?: boolean;
  readonly resources?: readonly string[];
  readonly sendingLocalFiles?: boolean;
};

export type UpdateShareBody = Omit<AddShareBody, "type" | "sendingLocalFiles"> & { readonly status?: number };

export type AddSSHKeyBody = { readonly userId: number; readonly publicKey: string };

export type AddUserBody = {
  readonly username: string;
  readonly homeResource: string;
  readonly email: string;
  readonly password: string;
  readonly role: "user" | "admin";
  readonly permissions: UserPermissionsBody;
  readonly timeZone: string;
  readonly expiration?: string;
  readonly locked?: boolean;
  readonly nickname?: string;
  readonly onboarding?: boolean;
  readonly welcomeEmail?: boolean;
};

export type UpdateUserBody = {
  readonly email?: string;
  readonly expiration?: string;
  readonly homeResource?: string;
  readonly locked?: boolean;
  readonly nickname?: string;
  readonly onboarding?: boolean;
  readonly password?: string;
  readonly permissions?: UserPermissionsBody;
  readonly role?: "user" | "admin";
  readonly timeZone?: string;
  readonly username?: string;
};

export type AddNotificationBody = {
  readonly type: "file" | "folder";
  readonly resource: string;
  readonly action: "upload" | "download" | "delete" | "all";
  readonly usernames: readonly string[];
  readonly sendEmail: boolean;
  readonly message?: string;
  readonly recipients?: readonly string[];
};

export type UpdateNotificationBody = {
  readonly action?: "upload" | "download" | "delete" | "all";
  readonly message?: string;
  readonly recipients?: readonly string[];
  readonly sendEmail?: boolean;
  readonly usernames?: readonly string[];
};

export type WebhookTriggers = {
  readonly resources?: {
    readonly compress?: boolean;
    readonly copy?: boolean;
    readonly createFolder?: boolean;
    readonly delete?: boolean;
    readonly download?: boolean;
    readonly extract?: boolean;
    readonly move?: boolean;
    readonly rename?: boolean;
    readonly upload?: boolean;
  };
  readonly shares?: { readonly formSubmit?: boolean };
};

export type AddWebhookBody = {
  readonly endpointUrl: string;
  readonly resource?: string;
  readonly responseVersion?: "v1" | "v2";
  readonly triggers?: WebhookTriggers;
};

export type UpdateWebhookBody = Partial<AddWebhookBody>;

export type UpdateFormByIdBody = {
  readonly cssStyles?: string;
  readonly elements?: ReadonlyArray<{
    readonly id?: number;
    readonly name?: string;
    readonly order?: number;
    readonly settings?: {
      readonly isRequired?: boolean;
      readonly senderEmail?: boolean;
      readonly useAsFolderName?: boolean;
    };
    readonly type?: "name" | "email" | "text" | "textarea" | "upload_area";
  }>;
  readonly formDescription?: string;
  readonly submitButtonText?: string;
  readonly successMessage?: string;
};

export interface RequestOptions {
  readonly query?: QueryParams;
  readonly body?: unknown;
  readonly headers?: { readonly [key: string]: string };
  readonly signal?: AbortSignal;
}

export interface ClientConfig {
  readonly baseUrl?: string;
  readonly apiKey?: string;
  readonly accessToken?: string;
  readonly fetch?: FetchLike;
  readonly headers?: { readonly [key: string]: string };
  readonly timeoutMs?: number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
}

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

const DEFAULT_BASE_URL = "https://accountname.exavault.com/api/v2";
const RETRYABLE_STATUS: readonly number[] = [429, 502, 503, 504];
const PLACEHOLDER = /\{(\w+)\}/;

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Builds a request URL from the configured base, a path template and optional
 * path/query parameters. The base URL is origin-checked (SSRF guard) and every
 * path segment is traversal-checked before it is encoded.
 */
export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string | number },
  query?: QueryParams
): URL {
  const base = assertSafeBaseUrl(baseUrl);
  const resolved = pathTemplate.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = pathParams?.[key];
    if (value === undefined) throw new Error(`Missing path parameter: ${key}`);
    return encodePathSegment(String(value));
  });
  const prefix = base.pathname.replace(/\/+$/, "");
  const suffix = resolved.startsWith("/") ? resolved : `/${resolved}`;
  const url = new URL(`${base.origin}${prefix}${suffix}`);
  if (url.origin !== base.origin) throw new Error("Resolved URL escaped the configured origin");
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null) continue;
      assertSafeQueryValue(key);
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, assertSafeQueryValue(String(item)));
      } else {
        url.searchParams.set(key, assertSafeQueryValue(String(value)));
      }
    }
  }
  return url;
}

/** Compact route tuple: `[method, path, operationId]`. */
type Route = readonly [HttpMethod, string, string];

const ROUTES: readonly Route[] = [
  ["GET", "/account", "getAccount"],
  ["PATCH", "/account", "updateAccount"],
  ["GET", "/activity/session", "getSessionLogs"],
  ["GET", "/activity/webhooks", "getWebhookLogs"],
  ["GET", "/email-lists", "getEmailLists"],
  ["POST", "/email-lists", "addEmailList"],
  ["DELETE", "/email-lists/{id}", "deleteEmailListById"],
  ["GET", "/email-lists/{id}", "getEmailListById"],
  ["PATCH", "/email-lists/{id}", "updateEmailListById"],
  ["POST", "/email/referral", "sendReferralEmail"],
  ["POST", "/email/welcome/{username}", "sendWelcomeEmail"],
  ["GET", "/forms", "getFormByShareHash"],
  ["DELETE", "/forms/entries/{id}", "deleteFormMessageById"],
  ["GET", "/forms/entries/{id}", "getFormEntries"],
  ["GET", "/forms/{id}", "getFormById"],
  ["PATCH", "/forms/{id}", "updateFormById"],
  ["GET", "/notifications", "listNotifications"],
  ["POST", "/notifications", "addNotification"],
  ["DELETE", "/notifications/{id}", "deleteNotificationById"],
  ["GET", "/notifications/{id}", "getNotificationById"],
  ["PATCH", "/notifications/{id}", "updateNotificationById"],
  ["POST", "/recipients/shares/invites/{shareId}", "resendInvitationsForShare"],
  ["DELETE", "/resources", "deleteResources"],
  ["GET", "/resources", "getResourceInfo"],
  ["POST", "/resources", "addFolder"],
  ["POST", "/resources/compress", "compressFiles"],
  ["POST", "/resources/copy", "copyResources"],
  ["GET", "/resources/download", "download"],
  ["POST", "/resources/extract", "extractFiles"],
  ["GET", "/resources/list", "listResources"],
  ["GET", "/resources/list/{id}", "listResourceContents"],
  ["POST", "/resources/move", "moveResources"],
  ["GET", "/resources/preview", "getPreviewImage"],
  ["POST", "/resources/upload", "uploadFile"],
  ["DELETE", "/resources/{id}", "deleteResourceById"],
  ["GET", "/resources/{id}", "getResourceInfoById"],
  ["PATCH", "/resources/{id}", "updateResourceById"],
  ["GET", "/shares", "listShares"],
  ["POST", "/shares", "addShare"],
  ["POST", "/shares/complete-send/{id}", "completeDirectSend"],
  ["DELETE", "/shares/{id}", "deleteShareById"],
  ["GET", "/shares/{id}", "getShareById"],
  ["PATCH", "/shares/{id}", "updateShareById"],
  ["GET", "/ssh-keys", "getSSHKeysList"],
  ["POST", "/ssh-keys", "addSSHKey"],
  ["DELETE", "/ssh-keys/{id}", "deleteSSHKey"],
  ["GET", "/ssh-keys/{id}", "getSSHKey"],
  ["GET", "/users", "listUsers"],
  ["POST", "/users", "addUser"],
  ["DELETE", "/users/{id}", "deleteUser"],
  ["GET", "/users/{id}", "getUserById"],
  ["PATCH", "/users/{id}", "updateUser"],
  ["GET", "/webhooks", "getWehooksList"],
  ["POST", "/webhooks", "addWebhook"],
  ["POST", "/webhooks/regenerate-token/{id}", "regenerateWebhookToken"],
  ["POST", "/webhooks/resend/{activityId}", "resendWebhookActivityEntry"],
  ["DELETE", "/webhooks/{id}", "deleteWebhook"],
  ["GET", "/webhooks/{id}", "getWebhookById"],
  ["PATCH", "/webhooks/{id}", "updateWebhook"],
];

export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));

type PathParams = { readonly [key: string]: string | number };

/** Public, fully typed surface of the SDK client. */
export interface Operations {
  getAccount(params?: AccountQuery): Promise<AccountResponse>;
  updateAccount(body: UpdateAccountBody): Promise<AccountResponse>;
  getSessionLogs(params?: SessionLogQuery): Promise<SessionActivityResponse>;
  getWebhookLogs(params?: WebhookLogQuery): Promise<WebhookActivityResponse>;
  getEmailLists(params?: { readonly include?: string }): Promise<EmailListCollectionResponse>;
  addEmailList(body: AddEmailListBody): Promise<EmailListResponse>;
  deleteEmailListById(id: number): Promise<EmptyResponse>;
  getEmailListById(id: number, params?: { readonly include?: string }): Promise<EmailListResponse>;
  updateEmailListById(id: number, body: UpdateEmailListBody): Promise<EmailListResponse>;
  sendReferralEmail(body: SendReferralEmailBody): Promise<EmptyResponse>;
  sendWelcomeEmail(username: string): Promise<EmptyResponse>;
  getFormByShareHash(params: FormByShareHashQuery): Promise<FormResponse>;
  deleteFormMessageById(id: number): Promise<EmptyResponse>;
  getFormEntries(id: number, params?: EntriesQuery): Promise<FormEntryResponse>;
  getFormById(id: number, params?: FormQuery): Promise<FormResponse>;
  updateFormById(id: number, body: UpdateFormByIdBody): Promise<FormResponse>;
  listNotifications(params?: NotificationListQuery): Promise<NotificationCollectionResponse>;
  addNotification(body: AddNotificationBody): Promise<NotificationResponse>;
  deleteNotificationById(id: number): Promise<EmptyResponse>;
  getNotificationById(id: number, params?: { readonly include?: string }): Promise<NotificationResponse>;
  updateNotificationById(id: number, body: UpdateNotificationBody): Promise<NotificationResponse>;
  resendInvitationsForShare(shareId: number, body?: ResendInvitationsBody): Promise<ShareRecipientsResponse>;
  deleteResources(body: DeleteResourcesBody): Promise<EmptyResponse | ResourceMultiResponse>;
  getResourceInfo(params: ResourceQuery): Promise<ResourceResponse>;
  addFolder(body: AddFolderBody): Promise<ResourceResponse>;
  compressFiles(body: CompressFilesBody): Promise<ResourceResponse>;
  copyResources(body: CopyResourcesBody): Promise<ResourceCopyMove | ResourceMultiResponse>;
  download(params: DownloadQuery): Promise<Uint8Array>;
  extractFiles(body: ExtractFilesBody): Promise<ResourceCollectionResponse>;
  listResources(params: SearchResourceQuery): Promise<ResourceCollectionResponse>;
  listResourceContents(id: number, params?: ListQuery): Promise<ResourceCollectionResponse>;
  moveResources(body: MoveResourcesBody): Promise<ResourceCopyMove | ResourceMultiResponse>;
  getPreviewImage(params: PreviewQuery): Promise<PreviewFileResponse>;
  uploadFile(params: UploadQuery, file: Blob, filename?: string): Promise<ResourceResponse>;
  deleteResourceById(id: number): Promise<EmptyResponse>;
  getResourceInfoById(id: number, params?: { readonly include?: string }): Promise<ResourceResponse>;
  updateResourceById(id: number, body: UpdateResourceByIdBody): Promise<ResourceResponse>;
  listShares(params?: ShareListQuery): Promise<ShareCollectionResponse>;
  addShare(body: AddShareBody): Promise<ShareResponse>;
  completeDirectSend(id: number): Promise<ShareResponse>;
  deleteShareById(id: number): Promise<EmptyResponse>;
  getShareById(id: number, params?: { readonly include?: string }): Promise<ShareResponse>;
  updateShareById(id: number, body: UpdateShareBody): Promise<ShareResponse>;
  getSSHKeysList(params?: SSHKeyListQuery): Promise<SSHKeyCollectionResponse>;
  addSSHKey(body: AddSSHKeyBody): Promise<SSHKeyResponse>;
  deleteSSHKey(id: string): Promise<void>;
  getSSHKey(id: string): Promise<SSHKeyResponse>;
  listUsers(params?: UserListQuery): Promise<UserCollectionResponse>;
  addUser(body: AddUserBody): Promise<UserResponse>;
  deleteUser(id: number): Promise<EmptyResponse>;
  getUserById(id: number, params?: { readonly include?: string }): Promise<UserResponse>;
  updateUser(id: number, body: UpdateUserBody): Promise<UserResponse>;
  getWehooksList(params?: PageQuery): Promise<WebhookCollectionResponse>;
  addWebhook(body: AddWebhookBody): Promise<WebhookResponse>;
  regenerateWebhookToken(id: string): Promise<WebhookResponse>;
  resendWebhookActivityEntry(activityId: string): Promise<EmptyResponse>;
  deleteWebhook(id: number): Promise<EmptyResponse>;
  getWebhookById(id: number, params?: { readonly include?: string }): Promise<WebhookResponse>;
  updateWebhook(id: number, body: UpdateWebhookBody): Promise<WebhookResponse>;
}

export interface ExaVaultClient extends Operations {}

export class ExaVaultClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  static {
    const proto = ExaVaultClient.prototype as unknown as Record<
      string,
      (this: ExaVaultClient, ...args: readonly unknown[]) => Promise<unknown>
    >;
    ROUTES.forEach(([, , name], index) => {
      if (name === "download" || name === "uploadFile") return;
      proto[name] = function (this: ExaVaultClient, ...args: readonly unknown[]): Promise<unknown> {
        return this.dispatch(index, args);
      };
    });
  }

  constructor(config: ClientConfig = {}) {
    this.baseUrl = assertSafeBaseUrl(config.baseUrl ?? DEFAULT_BASE_URL).toString();
    this.fetchImpl = config.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.timeoutMs = config.timeoutMs ?? 30_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.baseDelayMs = config.baseDelayMs ?? 50;

    const headers: { [key: string]: string } = { Accept: "application/json" };
    for (const [key, value] of Object.entries(config.headers ?? {})) {
      headers[key] = assertSafeHeader(key, value);
    }
    if (config.apiKey) headers["ev-api-key"] = assertSafeHeader("ev-api-key", config.apiKey);
    if (config.accessToken) {
      headers["ev-access-token"] = assertSafeHeader("ev-access-token", config.accessToken);
    }
    this.defaultHeaders = headers;
  }

  /**
   * Maps positional method arguments onto the route table: a path placeholder
   * consumes the first argument, and a remaining argument becomes the query for
   * safe (GET) reads or the JSON body for every write verb.
   */
  private dispatch(index: number, args: readonly unknown[]): Promise<unknown> {
    const [method, path] = ROUTES[index]!;
    const placeholder = PLACEHOLDER.exec(path);
    let rest = args;
    let pathParams: PathParams | undefined;
    if (placeholder) {
      pathParams = { [placeholder[1]!]: rest[0] as string | number };
      rest = rest.slice(1);
    }
    const argument = rest[0];
    const options: RequestOptions | undefined =
      argument === undefined ? undefined : method === "GET" ? { query: argument as QueryParams } : { body: argument };
    return this.send(method, path, pathParams, options);
  }

  private async send(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions,
    binary = false
  ): Promise<unknown> {
    const url = buildUrl(this.baseUrl, pathTemplate, pathParams, options?.query);
    let attempt = 0;
    for (;;) {
      const headers = new Headers(this.defaultHeaders);
      for (const [key, value] of Object.entries(options?.headers ?? {})) {
        headers.set(key, assertSafeHeader(key, value));
      }
      let body: BodyInit | undefined;
      if (options?.body !== undefined) {
        if (options.body instanceof FormData) {
          body = options.body;
        } else {
          headers.set("Content-Type", "application/json");
          body = JSON.stringify(options.body);
        }
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      if (options?.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", () => controller.abort(), { once: true });
      }
      try {
        const response = await this.fetchImpl(url.toString(), { method, headers, body, signal: controller.signal });
        if (response.ok) {
          if (binary) return new Uint8Array(await response.arrayBuffer());
          return parseBody(await response.text());
        }
        const text = await response.text();
        if (RETRYABLE_STATUS.includes(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("retry-after") ?? "0");
          const delay = retryAfter > 0 ? Math.min(retryAfter * 1000, 2_000) : this.baseDelayMs * 2 ** attempt;
          await sleep(delay);
          attempt += 1;
          continue;
        }
        throw new ApiError(`ExaVault request failed with status ${response.status}`, response.status, parseBody(text));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        if (attempt >= this.maxRetries) throw error;
        await sleep(this.baseDelayMs * 2 ** attempt);
        attempt += 1;
      } finally {
        clearTimeout(timer);
      }
    }
  }

  download(params: DownloadQuery): Promise<Uint8Array> {
    return this.send("GET", "/resources/download", undefined, { query: params }, true) as Promise<Uint8Array>;
  }

  uploadFile(params: UploadQuery, file: Blob, filename?: string): Promise<ResourceResponse> {
    const form = new FormData();
    form.append("file", file, filename);
    const { offsetBytes, ...query } = params;
    return this.send("POST", "/resources/upload", undefined, {
      query,
      body: form,
      headers: offsetBytes === undefined ? undefined : { offsetBytes: String(offsetBytes) },
    }) as Promise<ResourceResponse>;
  }
}

export function createClient(config: ClientConfig = {}): ExaVaultClient {
  return new ExaVaultClient(config);
}
