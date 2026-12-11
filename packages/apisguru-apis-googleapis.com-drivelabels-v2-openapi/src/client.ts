/**
 * Zero-dependency TypeScript SDK for the Drive Labels API v2
 * (`apisguru-apis-googleapis.com-drivelabels-v2-openapi`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 * Every untrusted value (path parameter, header, body) passes through the
 * helpers in `./security` before it reaches the network.
 */

import {
  parseBaseUrl,
  redactSecrets,
  sanitizeError,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
  sanitizePathValue,
} from "./security";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "GET", path: "/v2/labels", operationId: "drivelabels.labels.list" },
  { method: "POST", path: "/v2/labels", operationId: "drivelabels.labels.create" },
  { method: "GET", path: "/v2/limits/label", operationId: "drivelabels.limits.getLabel" },
  { method: "DELETE", path: "/v2/{name}", operationId: "drivelabels.labels.revisions.permissions.delete" },
  { method: "GET", path: "/v2/{name}", operationId: "drivelabels.users.getCapabilities" },
  { method: "POST", path: "/v2/{name}:delta", operationId: "drivelabels.labels.delta" },
  { method: "POST", path: "/v2/{name}:disable", operationId: "drivelabels.labels.disable" },
  { method: "POST", path: "/v2/{name}:enable", operationId: "drivelabels.labels.enable" },
  { method: "POST", path: "/v2/{name}:publish", operationId: "drivelabels.labels.publish" },
  {
    method: "POST",
    path: "/v2/{name}:updateLabelCopyMode",
    operationId: "drivelabels.labels.updateLabelCopyMode",
  },
  { method: "GET", path: "/v2/{parent}/locks", operationId: "drivelabels.labels.revisions.locks.list" },
  {
    method: "GET",
    path: "/v2/{parent}/permissions",
    operationId: "drivelabels.labels.revisions.permissions.list",
  },
  {
    method: "PATCH",
    path: "/v2/{parent}/permissions",
    operationId: "drivelabels.labels.revisions.updatePermissions",
  },
  {
    method: "POST",
    path: "/v2/{parent}/permissions",
    operationId: "drivelabels.labels.revisions.permissions.create",
  },
  {
    method: "POST",
    path: "/v2/{parent}/permissions:batchDelete",
    operationId: "drivelabels.labels.revisions.permissions.batchDelete",
  },
  {
    method: "POST",
    path: "/v2/{parent}/permissions:batchUpdate",
    operationId: "drivelabels.labels.revisions.permissions.batchUpdate",
  },
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a path or query-string parameter. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | null | undefined;

/** A path parameter value. */
export type PathValue = string | number | undefined;

/** JSON object payload accepted/returned by the API. */
export interface JsonObject {
  readonly [key: string]: unknown;
}

/** Per-call options. */
export interface RequestOptions {
  signal?: AbortSignal;
}

/** Constructor options for {@link OrchidClient}. */
export interface ClientOptions {
  /** API root, defaults to the server of the OpenAPI document. */
  baseUrl?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Bearer token sent as the `Authorization` header. */
  accessToken?: string;
  /** Per-attempt timeout in milliseconds (default 15000). */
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

/** Information about a user. */
export interface UserInfo {
  person?: string;
}

/** Represents a color in the RGBA color space. */
export interface Color {
  alpha?: number;
  blue?: number;
  green?: number;
  red?: number;
}

/** Represents a whole or partial calendar date. */
export interface DateParts {
  day?: number;
  month?: number;
  year?: number;
}

/** The color derived from BadgeConfig. */
export interface BadgeColors {
  backgroundColor?: Color;
  foregroundColor?: Color;
  soloColor?: Color;
}

/** Badge status of the label. */
export interface BadgeConfig {
  color?: Color;
  priorityOverride?: string;
}

/** The policy that governs how a disabled object is shown. */
export interface LifecycleDisabledPolicy {
  hideInSearch?: boolean;
  showInApply?: boolean;
}

/** The lifecycle state of an object. */
export interface Lifecycle {
  disabledPolicy?: LifecycleDisabledPolicy;
  hasUnpublishedChanges?: boolean;
  state?: string;
}

/** Whether a label component should be considered locked. */
export interface LockStatus {
  locked?: boolean;
}

/** Basic properties of a label. */
export interface LabelProperties {
  description?: string;
  title?: string;
}

/** Behaviour of a label when it is applied to Drive items. */
export interface LabelAppliedLabelPolicy {
  copyMode?: string;
}

/** The capabilities a user has on applied metadata. */
export interface LabelAppliedCapabilities {
  canApply?: boolean;
  canRead?: boolean;
  canRemove?: boolean;
}

/** The capabilities related to a label when editing it. */
export interface LabelSchemaCapabilities {
  canDelete?: boolean;
  canDisable?: boolean;
  canEnable?: boolean;
  canUpdate?: boolean;
}

/** UI display hints for rendering a label. */
export interface LabelDisplayHints {
  disabled?: boolean;
  hiddenInSearch?: boolean;
  priority?: string;
  shownInApply?: boolean;
}

/** Options for a multi-valued variant of a field type. */
export interface FieldListOptions {
  maxEntries?: number;
}

/** Options for the integer field type. */
export interface FieldIntegerOptions {
  maxValue?: string;
  minValue?: string;
}

/** Options for the text field type. */
export interface FieldTextOptions {
  maxLength?: number;
  minLength?: number;
}

/** Options for the date field type. */
export interface FieldDateOptions {
  dateFormat?: string;
  dateFormatType?: string;
  maxValue?: DateParts;
  minValue?: DateParts;
}

/** Basic properties of a choice. */
export interface ChoiceProperties {
  badgeConfig?: BadgeConfig;
  description?: string;
  displayName?: string;
  insertBeforeChoice?: string;
}

/** A selection field choice. */
export interface Choice {
  appliedCapabilities?: JsonObject;
  createTime?: string;
  creator?: UserInfo;
  disableTime?: string;
  disabler?: UserInfo;
  displayHints?: JsonObject;
  id?: string;
  lifecycle?: Lifecycle;
  lockStatus?: LockStatus;
  properties?: ChoiceProperties;
  publishTime?: string;
  publisher?: UserInfo;
  schemaCapabilities?: JsonObject;
  updateTime?: string;
  updater?: UserInfo;
}

/** Options for the selection field type. */
export interface FieldSelectionOptions {
  choices?: Choice[];
  listOptions?: FieldListOptions;
}

/** Options for the user field type. */
export interface FieldUserOptions {
  listOptions?: FieldListOptions;
}

/** The basic properties of a field. */
export interface FieldProperties {
  displayName?: string;
  insertBeforeField?: string;
  required?: boolean;
}

/** Defines a field of a label. */
export interface Field {
  appliedCapabilities?: JsonObject;
  createTime?: string;
  creator?: UserInfo;
  dateOptions?: FieldDateOptions;
  disableTime?: string;
  disabler?: UserInfo;
  displayHints?: JsonObject;
  id?: string;
  integerOptions?: FieldIntegerOptions;
  lifecycle?: Lifecycle;
  lockStatus?: LockStatus;
  properties?: FieldProperties;
  publisher?: UserInfo;
  queryKey?: string;
  schemaCapabilities?: JsonObject;
  selectionOptions?: FieldSelectionOptions;
  textOptions?: FieldTextOptions;
  updateTime?: string;
  updater?: UserInfo;
  userOptions?: FieldUserOptions;
}

/** A label defines a taxonomy applied to Drive items. */
export interface Label {
  appliedCapabilities?: LabelAppliedCapabilities;
  appliedLabelPolicy?: LabelAppliedLabelPolicy;
  createTime?: string;
  creator?: UserInfo;
  customer?: string;
  disableTime?: string;
  disabler?: UserInfo;
  displayHints?: LabelDisplayHints;
  fields?: Field[];
  id?: string;
  labelType?: string;
  learnMoreUri?: string;
  lifecycle?: Lifecycle;
  lockStatus?: LockStatus;
  name?: string;
  properties?: LabelProperties;
  publishTime?: string;
  publisher?: UserInfo;
  revisionCreateTime?: string;
  revisionCreator?: UserInfo;
  revisionId?: string;
  schemaCapabilities?: LabelSchemaCapabilities;
}

/** Limits for the list variant of a field type. */
export interface ListLimits {
  maxEntries?: number;
}

/** Limits for the integer field type. */
export interface IntegerLimits {
  maxValue?: string;
  minValue?: string;
}

/** Limits for the date field type. */
export interface DateLimits {
  maxValue?: DateParts;
  minValue?: DateParts;
}

/** Limits for the long text field type. */
export interface LongTextLimits {
  maxLength?: number;
  minLength?: number;
}

/** Limits for the text field type. */
export interface TextLimits {
  maxLength?: number;
  minLength?: number;
}

/** Limits for the selection field type. */
export interface SelectionLimits {
  listLimits?: ListLimits;
  maxChoices?: number;
  maxDeletedChoices?: number;
  maxDisplayNameLength?: number;
  maxIdLength?: number;
}

/** Limits for the user field type. */
export interface UserLimits {
  listLimits?: ListLimits;
}

/** Field constants governing the structure of a field. */
export interface FieldLimits {
  dateLimits?: DateLimits;
  integerLimits?: IntegerLimits;
  longTextLimits?: LongTextLimits;
  maxDescriptionLength?: number;
  maxDisplayNameLength?: number;
  maxIdLength?: number;
  selectionLimits?: SelectionLimits;
  textLimits?: TextLimits;
  userLimits?: UserLimits;
}

/** Label constraints governing the structure of a label. */
export interface LabelLimits {
  fieldLimits?: FieldLimits;
  maxDeletedFields?: number;
  maxDescriptionLength?: number;
  maxDraftRevisions?: number;
  maxFields?: number;
  maxTitleLength?: number;
  name?: string;
}

/** Response for listing labels. */
export interface ListLabelsResponse {
  labels?: Label[];
  nextPageToken?: string;
}

/** The permission that applies to a principal on a label. */
export interface LabelPermission {
  audience?: string;
  email?: string;
  group?: string;
  name?: string;
  person?: string;
  role?: string;
}

/** Response for listing the permissions on a label. */
export interface ListLabelPermissionsResponse {
  labelPermissions?: LabelPermission[];
  nextPageToken?: string;
}

/** Response for updating one or more label permissions. */
export interface BatchUpdateLabelPermissionsResponse {
  permissions?: LabelPermission[];
}

/** A lock that can be applied to a label, field, or choice. */
export interface LabelLock {
  capabilities?: JsonObject;
  choiceId?: string;
  createTime?: string;
  creator?: UserInfo;
  deleteTime?: string;
  fieldId?: string;
  name?: string;
  state?: string;
}

/** The response to a lock listing request. */
export interface ListLabelLocksResponse {
  labelLocks?: LabelLock[];
  nextPageToken?: string;
}

/** The capabilities of a user. */
export interface UserCapabilities {
  canAccessLabelManager?: boolean;
  canAdministrateLabels?: boolean;
  canCreateAdminLabels?: boolean;
  canCreateSharedLabels?: boolean;
  name?: string;
}

/** Provides control over how write requests are executed. */
export interface WriteControl {
  requiredRevisionId?: string;
}

/** The set of requests for updating aspects of a label. */
export interface DeltaUpdateLabelRequest {
  languageCode?: string;
  requests?: JsonObject[];
  useAdminAccess?: boolean;
  view?: string;
  writeControl?: WriteControl;
}

/** Response for a label update. */
export interface DeltaUpdateLabelResponse {
  responses?: JsonObject[];
  updatedLabel?: Label;
}

/** Request to deprecate a published label. */
export interface DisableLabelRequest {
  disabledPolicy?: LifecycleDisabledPolicy;
  languageCode?: string;
  updateMask?: string;
  useAdminAccess?: boolean;
  writeControl?: WriteControl;
}

/** Request to enable a label. */
export interface EnableLabelRequest {
  languageCode?: string;
  useAdminAccess?: boolean;
  writeControl?: WriteControl;
}

/** Request to publish a label. */
export interface PublishLabelRequest {
  languageCode?: string;
  useAdminAccess?: boolean;
  writeControl?: WriteControl;
}

/** Request to update the copy mode of a label. */
export interface UpdateLabelCopyModeRequest {
  copyMode?: string;
  languageCode?: string;
  useAdminAccess?: boolean;
  view?: string;
}

/** Deletes one or more label permissions. */
export interface BatchDeleteLabelPermissionsRequest {
  requests?: JsonObject[];
  useAdminAccess?: boolean;
}

/** Updates one or more label permissions. */
export interface BatchUpdateLabelPermissionsRequest {
  requests?: JsonObject[];
  useAdminAccess?: boolean;
}

/** Parameters shared by the label listing operation. */
export interface ListLabelsParams {
  customer?: string;
  languageCode?: string;
  minimumRole?: string;
  pageSize?: number;
  pageToken?: string;
  publishedOnly?: boolean;
  useAdminAccess?: boolean;
  view?: string;
}

/** Parameters for creating a label. */
export interface CreateLabelParams {
  languageCode?: string;
  useAdminAccess?: boolean;
}

/** Parameters for retrieving label limits. */
export interface GetLabelLimitsParams {
  name?: string;
}

/** Parameters for deleting a single label permission. */
export interface DeleteLabelPermissionParams {
  name: string;
  useAdminAccess?: boolean;
  requiredRevisionId?: string;
}

/** Parameters for reading user capabilities. */
export interface GetUserCapabilitiesParams {
  name: string;
  customer?: string;
  useAdminAccess?: boolean;
  view?: string;
}

/** Parameters for a label-scoped write operation. */
export interface LabelWriteParams {
  name: string;
  useAdminAccess?: boolean;
  languageCode?: string;
}

/** Parameters for listing label locks. */
export interface ListLabelLocksParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
}

/** Parameters for listing label permissions. */
export interface ListLabelPermissionsParams {
  parent: string;
  pageSize?: number;
  pageToken?: string;
  useAdminAccess?: boolean;
}

/** Parameters for permission mutations on a label. */
export interface LabelPermissionParams {
  parent: string;
  useAdminAccess?: boolean;
}

/** Template parameters for one request. */
interface CallOptions {
  path?: Record<string, PathValue>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  signal?: AbortSignal;
}

const DEFAULT_BASE_URL = "https://drivelabels.googleapis.com/";
const RETRYABLE_STATUS = new Set<number>([429, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

function expandPath(template: string, params: Record<string, PathValue> | undefined): string {
  return template.replace(/\{([^}]+)\}/g, (_match, key: string) => {
    const value = params?.[key];
    if (value === undefined) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return sanitizePathValue(String(value));
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue> | undefined): void {
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null || value === "") {
      continue;
    }
    if (Array.isArray(value)) {
      if (value.length > 0) {
        url.searchParams.set(key, value.join(","));
      }
      continue;
    }
    url.searchParams.set(key, String(value));
  }
}

/**
 * Typed client for the Drive Labels API.
 *
 * @example
 * const client = new OrchidClient({ accessToken: process.env.ACCESS_TOKEN });
 * const labels = await client.listLabels({ pageSize: 10 });
 */
export class OrchidClient {
  readonly baseUrl: string;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly accessToken: string | undefined;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;
  private refresh: Promise<string> | null = null;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = options.headers ?? {};
    this.accessToken = options.accessToken;
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build an absolute URL for a templated endpoint path. */
  buildUrl(
    template: string,
    pathParams?: Record<string, PathValue>,
    query?: Record<string, QueryValue>
  ): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = expandPath(template.startsWith("/") ? template : `/${template}`, pathParams);
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== parseBaseUrl(base).origin || url.username !== "" || url.password !== "") {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    appendQuery(url, query);
    return url;
  }

  /**
   * Refresh the bearer token at most once per concurrent burst: every caller
   * that arrives while a refresh is in flight awaits the same promise.
   */
  refreshToken(provider: () => Promise<string>): Promise<string> {
    if (this.refresh === null) {
      this.refresh = provider().finally(() => {
        this.refresh = null;
      });
    }
    return this.refresh;
  }

  /** `GET /v2/labels` — list labels. */
  async listLabels(
    params: ListLabelsParams = {},
    options: RequestOptions = {}
  ): Promise<ListLabelsResponse> {
    return this.request<ListLabelsResponse>("GET", "/v2/labels", {
      query: {
        customer: params.customer,
        languageCode: params.languageCode,
        minimumRole: params.minimumRole,
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        publishedOnly: params.publishedOnly,
        useAdminAccess: params.useAdminAccess,
        view: params.view,
      },
      signal: options.signal,
    });
  }

  /** `POST /v2/labels` — create a label. */
  async createLabel(
    body: Label,
    params: CreateLabelParams = {},
    options: RequestOptions = {}
  ): Promise<Label> {
    return this.request<Label>("POST", "/v2/labels", {
      query: { languageCode: params.languageCode, useAdminAccess: params.useAdminAccess },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/limits/label` — label structural limits. */
  async getLabelLimits(
    params: GetLabelLimitsParams = {},
    options: RequestOptions = {}
  ): Promise<LabelLimits> {
    return this.request<LabelLimits>("GET", "/v2/limits/label", {
      query: { name: params.name },
      signal: options.signal,
    });
  }

  /** `DELETE /v2/{name}` — delete a label permission. */
  async deleteLabelPermission(
    params: DeleteLabelPermissionParams,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("DELETE", "/v2/{name}", {
      path: { name: params.name },
      query: {
        useAdminAccess: params.useAdminAccess,
        "writeControl.requiredRevisionId": params.requiredRevisionId,
      },
      signal: options.signal,
    });
  }

  /** `GET /v2/{name}` — read the user capabilities. */
  async getUserCapabilities(
    params: GetUserCapabilitiesParams,
    options: RequestOptions = {}
  ): Promise<UserCapabilities> {
    return this.request<UserCapabilities>("GET", "/v2/{name}", {
      path: { name: params.name },
      query: {
        customer: params.customer,
        useAdminAccess: params.useAdminAccess,
        view: params.view,
      },
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:delta` — apply a batch of updates to a label. */
  async deltaUpdateLabel(
    params: LabelWriteParams,
    body: DeltaUpdateLabelRequest,
    options: RequestOptions = {}
  ): Promise<DeltaUpdateLabelResponse> {
    return this.request<DeltaUpdateLabelResponse>("POST", "/v2/{name}:delta", {
      path: { name: params.name },
      query: { useAdminAccess: params.useAdminAccess, languageCode: params.languageCode },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:disable` — disable a published label. */
  async disableLabel(
    params: LabelWriteParams,
    body: DisableLabelRequest = {},
    options: RequestOptions = {}
  ): Promise<Label> {
    return this.request<Label>("POST", "/v2/{name}:disable", {
      path: { name: params.name },
      query: { useAdminAccess: params.useAdminAccess, languageCode: params.languageCode },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:enable` — enable a disabled label. */
  async enableLabel(
    params: LabelWriteParams,
    body: EnableLabelRequest = {},
    options: RequestOptions = {}
  ): Promise<Label> {
    return this.request<Label>("POST", "/v2/{name}:enable", {
      path: { name: params.name },
      query: { useAdminAccess: params.useAdminAccess, languageCode: params.languageCode },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:publish` — publish the draft changes of a label. */
  async publishLabel(
    params: LabelWriteParams,
    body: PublishLabelRequest = {},
    options: RequestOptions = {}
  ): Promise<Label> {
    return this.request<Label>("POST", "/v2/{name}:publish", {
      path: { name: params.name },
      query: { useAdminAccess: params.useAdminAccess, languageCode: params.languageCode },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{name}:updateLabelCopyMode` — update a label copy mode. */
  async updateLabelCopyMode(
    params: LabelWriteParams,
    body: UpdateLabelCopyModeRequest,
    options: RequestOptions = {}
  ): Promise<Label> {
    return this.request<Label>("POST", "/v2/{name}:updateLabelCopyMode", {
      path: { name: params.name },
      query: {
        useAdminAccess: params.useAdminAccess,
        languageCode: params.languageCode,
        view: body.view,
      },
      body,
      signal: options.signal,
    });
  }

  /** `GET /v2/{parent}/locks` — list the label locks. */
  async listLabelLocks(
    params: ListLabelLocksParams,
    options: RequestOptions = {}
  ): Promise<ListLabelLocksResponse> {
    return this.request<ListLabelLocksResponse>("GET", "/v2/{parent}/locks", {
      path: { parent: params.parent },
      query: { pageSize: params.pageSize, pageToken: params.pageToken },
      signal: options.signal,
    });
  }

  /** `GET /v2/{parent}/permissions` — list label permissions. */
  async listLabelPermissions(
    params: ListLabelPermissionsParams,
    options: RequestOptions = {}
  ): Promise<ListLabelPermissionsResponse> {
    return this.request<ListLabelPermissionsResponse>("GET", "/v2/{parent}/permissions", {
      path: { parent: params.parent },
      query: {
        pageSize: params.pageSize,
        pageToken: params.pageToken,
        useAdminAccess: params.useAdminAccess,
      },
      signal: options.signal,
    });
  }

  /** `PATCH /v2/{parent}/permissions` — update a label permission. */
  async updateLabelPermissions(
    params: LabelPermissionParams,
    body: LabelPermission,
    options: RequestOptions = {}
  ): Promise<LabelPermission> {
    return this.request<LabelPermission>("PATCH", "/v2/{parent}/permissions", {
      path: { parent: params.parent },
      query: { useAdminAccess: params.useAdminAccess },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{parent}/permissions` — create a label permission. */
  async createLabelPermission(
    params: LabelPermissionParams,
    body: LabelPermission,
    options: RequestOptions = {}
  ): Promise<LabelPermission> {
    return this.request<LabelPermission>("POST", "/v2/{parent}/permissions", {
      path: { parent: params.parent },
      query: { useAdminAccess: params.useAdminAccess },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{parent}/permissions:batchDelete` — delete label permissions. */
  async batchDeleteLabelPermissions(
    params: LabelPermissionParams,
    body: BatchDeleteLabelPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<JsonObject> {
    return this.request<JsonObject>("POST", "/v2/{parent}/permissions:batchDelete", {
      path: { parent: params.parent },
      query: { useAdminAccess: params.useAdminAccess },
      body,
      signal: options.signal,
    });
  }

  /** `POST /v2/{parent}/permissions:batchUpdate` — update label permissions. */
  async batchUpdateLabelPermissions(
    params: LabelPermissionParams,
    body: BatchUpdateLabelPermissionsRequest,
    options: RequestOptions = {}
  ): Promise<BatchUpdateLabelPermissionsResponse> {
    return this.request<BatchUpdateLabelPermissionsResponse>(
      "POST",
      "/v2/{parent}/permissions:batchUpdate",
      {
        path: { parent: params.parent },
        query: { useAdminAccess: params.useAdminAccess },
        body,
        signal: options.signal,
      }
    );
  }

  private safeFetch(input: URL, init: RequestInit): Promise<Response> {
    const finalUrl = new URL(input.toString());
    const origin = parseBaseUrl(this.baseUrl).origin;
    if (finalUrl.origin !== origin || finalUrl.username !== "" || finalUrl.password !== "") {
      return Promise.reject(new Error("URL origin mismatch (SSRF blocked)"));
    }
    return this.fetchFn(finalUrl, init);
  }

  private async request<T>(
    method: string,
    template: string,
    call: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(template, call.path, call.query);
    const payload = call.body === undefined ? undefined : sanitizeJson(call.body);
    const secrets: readonly (string | undefined)[] = [this.accessToken];
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      call.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(sanitizeHeaderName(key), sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (this.accessToken !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.accessToken)}`);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
          init.body = JSON.stringify(payload);
        }

        const response = await this.safeFetch(url, init);
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(
          redactSecrets(`HTTP ${response.status} for ${method} ${template}`, secrets),
          response.status,
          parsed
        );
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw sanitizeError(error, secrets);
      } finally {
        clearTimeout(timer);
        call.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw sanitizeError(lastError, secrets);
    }
    throw new Error(`Request failed: ${method} ${template}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
