/**
 * Zero-dependency TypeScript SDK for the ExaVault 2.0 REST API.
 *
 * Only Web Standards are used (`fetch`, `URL`, `URLSearchParams`, `Headers`,
 * `AbortController`, `Blob`), so the same code runs in browsers, Bun, Deno and
 * Node 18+ without polyfills.
 */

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
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);
const UNSAFE_CHARS = /[\r\n\0]/;

function assertSafeHeader(name: string, value: string): string {
  if (UNSAFE_CHARS.test(value)) throw new Error(`Unsafe characters in header ${name}`);
  return value;
}

function encodePathSegment(value: string): string {
  if (
    value.length === 0 ||
    value.includes("..") ||
    value.includes("/") ||
    value.includes("\\") ||
    UNSAFE_CHARS.test(value)
  ) {
    throw new Error(`Unsafe path parameter: ${value}`);
  }
  return encodeURIComponent(value);
}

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

export function buildUrl(
  baseUrl: string,
  pathTemplate: string,
  pathParams?: { readonly [key: string]: string | number },
  query?: QueryParams
): URL {
  const base = new URL(baseUrl);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${base.protocol}`);
  }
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
      if (Array.isArray(value)) {
        for (const item of value) url.searchParams.append(key, String(item));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url;
}

export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/account", operationId: "getAccount" },
  { method: "PATCH", path: "/account", operationId: "updateAccount" },
  { method: "GET", path: "/activity/session", operationId: "getSessionLogs" },
  { method: "GET", path: "/activity/webhooks", operationId: "getWebhookLogs" },
  { method: "GET", path: "/email-lists", operationId: "getEmailLists" },
  { method: "POST", path: "/email-lists", operationId: "addEmailList" },
  { method: "DELETE", path: "/email-lists/{id}", operationId: "deleteEmailListById" },
  { method: "GET", path: "/email-lists/{id}", operationId: "getEmailListById" },
  { method: "PATCH", path: "/email-lists/{id}", operationId: "updateEmailListById" },
  { method: "POST", path: "/email/referral", operationId: "sendReferralEmail" },
  { method: "POST", path: "/email/welcome/{username}", operationId: "sendWelcomeEmail" },
  { method: "GET", path: "/forms", operationId: "getFormByShareHash" },
  { method: "DELETE", path: "/forms/entries/{id}", operationId: "deleteFormMessageById" },
  { method: "GET", path: "/forms/entries/{id}", operationId: "getFormEntries" },
  { method: "GET", path: "/forms/{id}", operationId: "getFormById" },
  { method: "PATCH", path: "/forms/{id}", operationId: "updateFormById" },
  { method: "GET", path: "/notifications", operationId: "listNotifications" },
  { method: "POST", path: "/notifications", operationId: "addNotification" },
  { method: "DELETE", path: "/notifications/{id}", operationId: "deleteNotificationById" },
  { method: "GET", path: "/notifications/{id}", operationId: "getNotificationById" },
  { method: "PATCH", path: "/notifications/{id}", operationId: "updateNotificationById" },
  { method: "POST", path: "/recipients/shares/invites/{shareId}", operationId: "resendInvitationsForShare" },
  { method: "DELETE", path: "/resources", operationId: "deleteResources" },
  { method: "GET", path: "/resources", operationId: "getResourceInfo" },
  { method: "POST", path: "/resources", operationId: "addFolder" },
  { method: "POST", path: "/resources/compress", operationId: "compressFiles" },
  { method: "POST", path: "/resources/copy", operationId: "copyResources" },
  { method: "GET", path: "/resources/download", operationId: "download" },
  { method: "POST", path: "/resources/extract", operationId: "extractFiles" },
  { method: "GET", path: "/resources/list", operationId: "listResources" },
  { method: "GET", path: "/resources/list/{id}", operationId: "listResourceContents" },
  { method: "POST", path: "/resources/move", operationId: "moveResources" },
  { method: "GET", path: "/resources/preview", operationId: "getPreviewImage" },
  { method: "POST", path: "/resources/upload", operationId: "uploadFile" },
  { method: "DELETE", path: "/resources/{id}", operationId: "deleteResourceById" },
  { method: "GET", path: "/resources/{id}", operationId: "getResourceInfoById" },
  { method: "PATCH", path: "/resources/{id}", operationId: "updateResourceById" },
  { method: "GET", path: "/shares", operationId: "listShares" },
  { method: "POST", path: "/shares", operationId: "addShare" },
  { method: "POST", path: "/shares/complete-send/{id}", operationId: "completeDirectSend" },
  { method: "DELETE", path: "/shares/{id}", operationId: "deleteShareById" },
  { method: "GET", path: "/shares/{id}", operationId: "getShareById" },
  { method: "PATCH", path: "/shares/{id}", operationId: "updateShareById" },
  { method: "GET", path: "/ssh-keys", operationId: "getSSHKeysList" },
  { method: "POST", path: "/ssh-keys", operationId: "addSSHKey" },
  { method: "DELETE", path: "/ssh-keys/{id}", operationId: "deleteSSHKey" },
  { method: "GET", path: "/ssh-keys/{id}", operationId: "getSSHKey" },
  { method: "GET", path: "/users", operationId: "listUsers" },
  { method: "POST", path: "/users", operationId: "addUser" },
  { method: "DELETE", path: "/users/{id}", operationId: "deleteUser" },
  { method: "GET", path: "/users/{id}", operationId: "getUserById" },
  { method: "PATCH", path: "/users/{id}", operationId: "updateUser" },
  { method: "GET", path: "/webhooks", operationId: "getWehooksList" },
  { method: "POST", path: "/webhooks", operationId: "addWebhook" },
  { method: "POST", path: "/webhooks/regenerate-token/{id}", operationId: "regenerateWebhookToken" },
  { method: "POST", path: "/webhooks/resend/{activityId}", operationId: "resendWebhookActivityEntry" },
  { method: "DELETE", path: "/webhooks/{id}", operationId: "deleteWebhook" },
  { method: "GET", path: "/webhooks/{id}", operationId: "getWebhookById" },
  { method: "PATCH", path: "/webhooks/{id}", operationId: "updateWebhook" },
];

type PathParams = { readonly [key: string]: string | number };

export class ExaVaultClient {
  readonly baseUrl: string;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: { readonly [key: string]: string };
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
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
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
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

  private async request<T>(
    method: HttpMethod,
    pathTemplate: string,
    pathParams?: PathParams,
    options?: RequestOptions
  ): Promise<T> {
    const payload = await this.send(method, pathTemplate, pathParams, options);
    return payload as T;
  }

  getAccount(params?: AccountQuery): Promise<AccountResponse> {
    return this.request<AccountResponse>("GET", "/account", undefined, { query: { include: params?.include } });
  }

  updateAccount(body: UpdateAccountBody): Promise<AccountResponse> {
    return this.request<AccountResponse>("PATCH", "/account", undefined, { body });
  }

  getSessionLogs(params?: SessionLogQuery): Promise<SessionActivityResponse> {
    return this.request<SessionActivityResponse>("GET", "/activity/session", undefined, { query: params });
  }

  getWebhookLogs(params?: WebhookLogQuery): Promise<WebhookActivityResponse> {
    return this.request<WebhookActivityResponse>("GET", "/activity/webhooks", undefined, { query: params });
  }

  getEmailLists(params?: { readonly include?: string }): Promise<EmailListCollectionResponse> {
    return this.request<EmailListCollectionResponse>("GET", "/email-lists", undefined, {
      query: { include: params?.include },
    });
  }

  addEmailList(body: AddEmailListBody): Promise<EmailListResponse> {
    return this.request<EmailListResponse>("POST", "/email-lists", undefined, { body });
  }

  deleteEmailListById(id: number): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/email-lists/{id}", { id });
  }

  getEmailListById(id: number, params?: { readonly include?: string }): Promise<EmailListResponse> {
    return this.request<EmailListResponse>("GET", "/email-lists/{id}", { id }, {
      query: { include: params?.include },
    });
  }

  updateEmailListById(id: number, body: UpdateEmailListBody): Promise<EmailListResponse> {
    return this.request<EmailListResponse>("PATCH", "/email-lists/{id}", { id }, { body });
  }

  sendReferralEmail(body: SendReferralEmailBody): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/email/referral", undefined, { body });
  }

  sendWelcomeEmail(username: string): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/email/welcome/{username}", { username });
  }

  getFormByShareHash(params: FormByShareHashQuery): Promise<FormResponse> {
    return this.request<FormResponse>("GET", "/forms", undefined, { query: params });
  }

  deleteFormMessageById(id: number): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/forms/entries/{id}", { id });
  }

  getFormEntries(id: number, params?: EntriesQuery): Promise<FormEntryResponse> {
    return this.request<FormEntryResponse>("GET", "/forms/entries/{id}", { id }, { query: params });
  }

  getFormById(id: number, params?: FormQuery): Promise<FormResponse> {
    return this.request<FormResponse>("GET", "/forms/{id}", { id }, { query: { include: params?.include } });
  }

  updateFormById(id: number, body: UpdateFormByIdBody): Promise<FormResponse> {
    return this.request<FormResponse>("PATCH", "/forms/{id}", { id }, { body });
  }

  listNotifications(params?: NotificationListQuery): Promise<NotificationCollectionResponse> {
    return this.request<NotificationCollectionResponse>("GET", "/notifications", undefined, { query: params });
  }

  addNotification(body: AddNotificationBody): Promise<NotificationResponse> {
    return this.request<NotificationResponse>("POST", "/notifications", undefined, { body });
  }

  deleteNotificationById(id: number): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/notifications/{id}", { id });
  }

  getNotificationById(id: number, params?: { readonly include?: string }): Promise<NotificationResponse> {
    return this.request<NotificationResponse>("GET", "/notifications/{id}", { id }, {
      query: { include: params?.include },
    });
  }

  updateNotificationById(id: number, body: UpdateNotificationBody): Promise<NotificationResponse> {
    return this.request<NotificationResponse>("PATCH", "/notifications/{id}", { id }, { body });
  }

  resendInvitationsForShare(shareId: number, body?: ResendInvitationsBody): Promise<ShareRecipientsResponse> {
    return this.request<ShareRecipientsResponse>("POST", "/recipients/shares/invites/{shareId}", { shareId }, {
      body,
    });
  }

  deleteResources(body: DeleteResourcesBody): Promise<EmptyResponse | ResourceMultiResponse> {
    return this.request<EmptyResponse | ResourceMultiResponse>("DELETE", "/resources", undefined, { body });
  }

  getResourceInfo(params: ResourceQuery): Promise<ResourceResponse> {
    return this.request<ResourceResponse>("GET", "/resources", undefined, { query: params });
  }

  addFolder(body: AddFolderBody): Promise<ResourceResponse> {
    return this.request<ResourceResponse>("POST", "/resources", undefined, { body });
  }

  compressFiles(body: CompressFilesBody): Promise<ResourceResponse> {
    return this.request<ResourceResponse>("POST", "/resources/compress", undefined, { body });
  }

  copyResources(body: CopyResourcesBody): Promise<ResourceCopyMove | ResourceMultiResponse> {
    return this.request<ResourceCopyMove | ResourceMultiResponse>("POST", "/resources/copy", undefined, { body });
  }

  download(params: DownloadQuery): Promise<Uint8Array> {
    return this.send("GET", "/resources/download", undefined, { query: params }, true).then(
      (payload) => payload as Uint8Array
    );
  }

  extractFiles(body: ExtractFilesBody): Promise<ResourceCollectionResponse> {
    return this.request<ResourceCollectionResponse>("POST", "/resources/extract", undefined, { body });
  }

  listResources(params: SearchResourceQuery): Promise<ResourceCollectionResponse> {
    return this.request<ResourceCollectionResponse>("GET", "/resources/list", undefined, { query: params });
  }

  listResourceContents(id: number, params?: ListQuery): Promise<ResourceCollectionResponse> {
    return this.request<ResourceCollectionResponse>("GET", "/resources/list/{id}", { id }, { query: params });
  }

  moveResources(body: MoveResourcesBody): Promise<ResourceCopyMove | ResourceMultiResponse> {
    return this.request<ResourceCopyMove | ResourceMultiResponse>("POST", "/resources/move", undefined, { body });
  }

  getPreviewImage(params: PreviewQuery): Promise<PreviewFileResponse> {
    return this.request<PreviewFileResponse>("GET", "/resources/preview", undefined, { query: params });
  }

  uploadFile(params: UploadQuery, file: Blob, filename?: string): Promise<ResourceResponse> {
    const form = new FormData();
    form.append("file", file, filename);
    const { offsetBytes, ...query } = params;
    return this.request<ResourceResponse>("POST", "/resources/upload", undefined, {
      query,
      body: form,
      headers: offsetBytes === undefined ? undefined : { offsetBytes: String(offsetBytes) },
    });
  }

  deleteResourceById(id: number): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/resources/{id}", { id });
  }

  getResourceInfoById(id: number, params?: { readonly include?: string }): Promise<ResourceResponse> {
    return this.request<ResourceResponse>("GET", "/resources/{id}", { id }, { query: { include: params?.include } });
  }

  updateResourceById(id: number, body: UpdateResourceByIdBody): Promise<ResourceResponse> {
    return this.request<ResourceResponse>("PATCH", "/resources/{id}", { id }, { body });
  }

  listShares(params?: ShareListQuery): Promise<ShareCollectionResponse> {
    return this.request<ShareCollectionResponse>("GET", "/shares", undefined, { query: params });
  }

  addShare(body: AddShareBody): Promise<ShareResponse> {
    return this.request<ShareResponse>("POST", "/shares", undefined, { body });
  }

  completeDirectSend(id: number): Promise<ShareResponse> {
    return this.request<ShareResponse>("POST", "/shares/complete-send/{id}", { id });
  }

  deleteShareById(id: number): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/shares/{id}", { id });
  }

  getShareById(id: number, params?: { readonly include?: string }): Promise<ShareResponse> {
    return this.request<ShareResponse>("GET", "/shares/{id}", { id }, { query: { include: params?.include } });
  }

  updateShareById(id: number, body: UpdateShareBody): Promise<ShareResponse> {
    return this.request<ShareResponse>("PATCH", "/shares/{id}", { id }, { body });
  }

  getSSHKeysList(params?: SSHKeyListQuery): Promise<SSHKeyCollectionResponse> {
    return this.request<SSHKeyCollectionResponse>("GET", "/ssh-keys", undefined, { query: params });
  }

  addSSHKey(body: AddSSHKeyBody): Promise<SSHKeyResponse> {
    return this.request<SSHKeyResponse>("POST", "/ssh-keys", undefined, { body });
  }

  deleteSSHKey(id: string): Promise<void> {
    return this.request<void>("DELETE", "/ssh-keys/{id}", { id });
  }

  getSSHKey(id: string): Promise<SSHKeyResponse> {
    return this.request<SSHKeyResponse>("GET", "/ssh-keys/{id}", { id });
  }

  listUsers(params?: UserListQuery): Promise<UserCollectionResponse> {
    return this.request<UserCollectionResponse>("GET", "/users", undefined, { query: params });
  }

  addUser(body: AddUserBody): Promise<UserResponse> {
    return this.request<UserResponse>("POST", "/users", undefined, { body });
  }

  deleteUser(id: number): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/users/{id}", { id });
  }

  getUserById(id: number, params?: { readonly include?: string }): Promise<UserResponse> {
    return this.request<UserResponse>("GET", "/users/{id}", { id }, { query: { include: params?.include } });
  }

  updateUser(id: number, body: UpdateUserBody): Promise<UserResponse> {
    return this.request<UserResponse>("PATCH", "/users/{id}", { id }, { body });
  }

  getWehooksList(params?: PageQuery): Promise<WebhookCollectionResponse> {
    return this.request<WebhookCollectionResponse>("GET", "/webhooks", undefined, { query: params });
  }

  addWebhook(body: AddWebhookBody): Promise<WebhookResponse> {
    return this.request<WebhookResponse>("POST", "/webhooks", undefined, { body });
  }

  regenerateWebhookToken(id: string): Promise<WebhookResponse> {
    return this.request<WebhookResponse>("POST", "/webhooks/regenerate-token/{id}", { id });
  }

  resendWebhookActivityEntry(activityId: string): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("POST", "/webhooks/resend/{activityId}", { activityId });
  }

  deleteWebhook(id: number): Promise<EmptyResponse> {
    return this.request<EmptyResponse>("DELETE", "/webhooks/{id}", { id });
  }

  getWebhookById(id: number, params?: { readonly include?: string }): Promise<WebhookResponse> {
    return this.request<WebhookResponse>("GET", "/webhooks/{id}", { id }, { query: { include: params?.include } });
  }

  updateWebhook(id: number, body: UpdateWebhookBody): Promise<WebhookResponse> {
    return this.request<WebhookResponse>("PATCH", "/webhooks/{id}", { id }, { body });
  }
}

export function createClient(config: ClientConfig = {}): ExaVaultClient {
  return new ExaVaultClient(config);
}
