/**
 * Zero-dependency TypeScript SDK for the Amazon Connect Cases API
 * (2022-10-03).
 *
 * Uses only Web Standards: fetch, URL, URLSearchParams, Headers and
 * AbortController. Every operation mirrors the OpenAPI document at
 * `specs/valid/apisguru-apis-amazonaws.com-connectcases-2022-10-03-openapi.json`.
 */
import { appendQuery, resolveSameOrigin, type QueryValue } from "./url";

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of {@link SDK_ENDPOINTS}. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Options accepted by every SDK method. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** Configuration for {@link ConnectCasesClient}. */
export interface ConnectCasesClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  signal?: AbortSignal;
}

/** Error thrown for every non-2xx response. */
export class ConnectCasesApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly operationId: string;

  constructor(operationId: string, status: number, body: unknown) {
    super(`HTTP ${status} for ${operationId}`);
    this.name = "ConnectCasesApiError";
    this.operationId = operationId;
    this.status = status;
    this.body = body;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://cases.${DEFAULT_REGION}.amazonaws.com`;
export const SERVICE_NAME = "cases";

const RETRYABLE_STATUS = new Set([429, 500, 502, 503, 504]);

/** Unique identifier of a Cases domain. */
export type DomainId = string;
/** Unique identifier of a field. */
export type FieldId = string;
/** Unique identifier of a case. */
export type CaseId = string;
/** Unique identifier of a template. */
export type TemplateId = string;
/** Unique identifier of a layout. */
export type LayoutId = string;
/** Unique identifier of a related item. */
export type RelatedItemId = string;
/** Amazon Resource Name. */
export type Arn = string;
/** The token for the next set of results. */
export type NextToken = string;
/** The maximum number of results to return per page. */
export type MaxResults = number;
/** A map of key-value pairs that represent tags on a resource. */
export type TagMap = Record<string, string>;
/** A single tag key. */
export type TagKey = string;
/** A single field option value. */
export type Value = string;
/** Plain boolean value. */
export type Boolean = boolean;

/** Status of a Cases domain. */
export type DomainStatus = "Active" | "CreationInProgress" | "CreationFailed";
/** The data type of a field. */
export type FieldType = "Text" | "Number" | "Boolean" | "DateTime" | "SingleSelect" | "Url";
/** Namespace a field belongs to. */
export type FieldNamespace = "System" | "Custom";
/** The status of a template. */
export type TemplateStatus = "Active" | "Inactive";
/** The type of a related item. */
export type RelatedItemType = "Contact" | "Comment";
/** Sort order of a search result. */
export type Order = "Asc" | "Desc";
/** Content type of a comment body. */
export type CommentBodyTextType = "Text/Plain";

/** Object for unique identifier of a field. */
export interface FieldIdentifier {
  id: FieldId;
}

/** Union of potential field value types. */
export interface FieldValueUnion {
  booleanValue?: Boolean;
  doubleValue?: number;
  emptyValue?: JsonObject;
  stringValue?: string;
}

/** Object for case field values. */
export interface FieldValue {
  id: FieldId;
  value: FieldValueUnion;
}

/** Object for field options information. */
export interface FieldOption {
  active: Boolean;
  name: string;
  value: Value;
}

/** List of fields that must have a value provided to create a case. */
export interface RequiredField {
  fieldId: FieldId;
}

/** Object to store configuration of layouts associated to the template. */
export interface LayoutConfiguration {
  defaultLayout?: LayoutId;
}

/** Object to store union of different versions of layout content. */
export interface LayoutContent {
  basic?: JsonObject;
}

/** A structured set of sort terms. */
export interface Sort {
  fieldId: FieldId;
  sortOrder: Order;
}

/** Pagination query parameters shared by list operations. */
export interface ListParams {
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

/** Pagination query parameters of `ListFieldOptions`. */
export interface ListFieldOptionsParams extends ListParams {
  values?: Value[];
}

/** Pagination and filter query parameters of `ListTemplates`. */
export interface ListTemplatesParams extends ListParams {
  status?: TemplateStatus[];
}

/** Request body of `BatchGetField`. */
export interface BatchGetFieldRequest extends JsonObject {
  fields: FieldIdentifier[];
}

/** Request body of `BatchPutFieldOptions`. */
export interface BatchPutFieldOptionsRequest extends JsonObject {
  options: FieldOption[];
}

/** Request body of `CreateCase`. */
export interface CreateCaseRequest extends JsonObject {
  clientToken?: string;
  fields: FieldValue[];
  templateId: TemplateId;
}

/** Request body of `CreateDomain`. */
export interface CreateDomainRequest extends JsonObject {
  name: string;
}

/** Request body of `CreateField`. */
export interface CreateFieldRequest extends JsonObject {
  description?: string;
  name: string;
  type: FieldType;
}

/** Request body of `CreateLayout`. */
export interface CreateLayoutRequest extends JsonObject {
  content: LayoutContent;
  name: string;
}

/** Request body of `CreateRelatedItem`. */
export interface CreateRelatedItemRequest extends JsonObject {
  content: JsonObject;
  type: RelatedItemType;
}

/** Request body of `CreateTemplate`. */
export interface CreateTemplateRequest extends JsonObject {
  description?: string;
  layoutConfiguration?: LayoutConfiguration;
  name: string;
  requiredFields?: RequiredField[];
  status?: TemplateStatus;
}

/** Request body of `GetCase`. */
export interface GetCaseRequest extends JsonObject {
  fields: FieldIdentifier[];
  nextToken?: NextToken;
}

/** Request body of `UpdateCase`. */
export interface UpdateCaseRequest extends JsonObject {
  fields: FieldValue[];
}

/** Request body of `PutCaseEventConfiguration`. */
export interface PutCaseEventConfigurationRequest extends JsonObject {
  eventBridge: JsonObject;
}

/** Request body of `UpdateLayout`. */
export interface UpdateLayoutRequest extends JsonObject {
  content?: LayoutContent;
  name?: string;
}

/** Request body of `UpdateTemplate`. */
export interface UpdateTemplateRequest extends JsonObject {
  description?: string;
  layoutConfiguration?: LayoutConfiguration;
  name?: string;
  requiredFields?: RequiredField[];
  status?: TemplateStatus;
}

/** Request body of `ListCasesForContact`. */
export interface ListCasesForContactRequest extends JsonObject {
  contactArn: Arn;
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

/** Request body of `SearchCases`. */
export interface SearchCasesRequest extends JsonObject {
  fields?: FieldIdentifier[];
  filter?: JsonObject;
  maxResults?: MaxResults;
  nextToken?: NextToken;
  searchTerm?: string;
  sorts?: Sort[];
}

/** Request body of `SearchRelatedItems`. */
export interface SearchRelatedItemsRequest extends JsonObject {
  filters?: JsonObject[];
  maxResults?: MaxResults;
  nextToken?: NextToken;
}

/** Request body of `TagResource`. */
export interface TagResourceRequest extends JsonObject {
  tags: TagMap;
}

/** Request body of `UpdateField`. */
export interface UpdateFieldRequest extends JsonObject {
  description?: string;
  name?: string;
}

/** Response of `BatchGetField`. */
export interface BatchGetFieldResponse extends JsonObject {
  errors?: JsonObject[];
  fields?: JsonObject[];
}

/** Response of `CreateCase`. */
export interface CreateCaseResponse extends JsonObject {
  caseArn?: Arn;
  caseId?: CaseId;
}

/** Response of `CreateDomain`. */
export interface CreateDomainResponse extends JsonObject {
  domainArn?: Arn;
  domainId?: DomainId;
  domainStatus?: DomainStatus;
}

/** Response of `CreateField`. */
export interface CreateFieldResponse extends JsonObject {
  fieldArn?: Arn;
  fieldId?: FieldId;
}

/** Response of `CreateLayout`. */
export interface CreateLayoutResponse extends JsonObject {
  layoutArn?: Arn;
  layoutId?: LayoutId;
}

/** Response of `CreateRelatedItem`. */
export interface CreateRelatedItemResponse extends JsonObject {
  relatedItemArn?: Arn;
  relatedItemId?: RelatedItemId;
}

/** Response of `CreateTemplate`. */
export interface CreateTemplateResponse extends JsonObject {
  templateArn?: Arn;
  templateId?: TemplateId;
}

/** Response of `GetDomain`. */
export interface GetDomainResponse extends JsonObject {
  createdTime?: string;
  domainArn?: Arn;
  domainId?: DomainId;
  domainStatus?: DomainStatus;
  name?: string;
  tags?: TagMap;
}

/** Response of `GetCase`. */
export interface GetCaseResponse extends JsonObject {
  fields?: FieldValue[];
  nextToken?: NextToken;
  tags?: TagMap;
  templateId?: TemplateId;
}

/** Response of `GetLayout`. */
export interface GetLayoutResponse extends JsonObject {
  content?: LayoutContent;
  layoutArn?: Arn;
  layoutId?: LayoutId;
  name?: string;
  tags?: TagMap;
}

/** Response of `GetTemplate`. */
export interface GetTemplateResponse extends JsonObject {
  description?: string;
  layoutConfiguration?: LayoutConfiguration;
  name?: string;
  requiredFields?: RequiredField[];
  status?: TemplateStatus;
  tags?: TagMap;
  templateArn?: Arn;
  templateId?: TemplateId;
}

/** Response of `ListDomains`. */
export interface ListDomainsResponse extends JsonObject {
  domains?: JsonObject[];
  nextToken?: NextToken;
}

/** Response of `ListFields`. */
export interface ListFieldsResponse extends JsonObject {
  fields?: JsonObject[];
  nextToken?: NextToken;
}

/** Response of `ListLayouts`. */
export interface ListLayoutsResponse extends JsonObject {
  layouts?: JsonObject[];
  nextToken?: NextToken;
}

/** Response of `ListFieldOptions`. */
export interface ListFieldOptionsResponse extends JsonObject {
  nextToken?: NextToken;
  options?: FieldOption[];
}

/** Response of `ListTemplates`. */
export interface ListTemplatesResponse extends JsonObject {
  nextToken?: NextToken;
  templates?: JsonObject[];
}

/** Response of `ListCasesForContact`. */
export interface ListCasesForContactResponse extends JsonObject {
  cases?: JsonObject[];
  nextToken?: NextToken;
}

/** Response of `ListTagsForResource`. */
export interface ListTagsForResourceResponse extends JsonObject {
  tags?: TagMap;
}

/** Response of `SearchCases`. */
export interface SearchCasesResponse extends JsonObject {
  cases?: JsonObject[];
  nextToken?: NextToken;
}

/** Response of `SearchRelatedItems`. */
export interface SearchRelatedItemsResponse extends JsonObject {
  nextToken?: NextToken;
  relatedItems?: JsonObject[];
}

/** Path of a single domain resource. */
const domainPath = (domainId: DomainId): string => `/domains/${encodeURIComponent(domainId)}`;
/** Path of a single field inside a domain. */
const fieldPath = (domainId: DomainId, fieldId: FieldId): string =>
  `${domainPath(domainId)}/fields/${encodeURIComponent(fieldId)}`;
/** Path of a single case inside a domain. */
const casePath = (domainId: DomainId, caseId: CaseId): string =>
  `${domainPath(domainId)}/cases/${encodeURIComponent(caseId)}`;
/** Path of a single layout inside a domain. */
const layoutPath = (domainId: DomainId, layoutId: LayoutId): string =>
  `${domainPath(domainId)}/layouts/${encodeURIComponent(layoutId)}`;
/** Path of a single template inside a domain. */
const templatePath = (domainId: DomainId, templateId: TemplateId): string =>
  `${domainPath(domainId)}/templates/${encodeURIComponent(templateId)}`;
/** Path of the tags of a resource. */
const tagsPath = (arn: Arn): string => `/tags/${encodeURIComponent(arn)}`;

/** Every (method, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "POST", path: "/domains/{domainId}/fields-batch", operationId: "BatchGetField" },
  {
    method: "PUT",
    path: "/domains/{domainId}/fields/{fieldId}/options",
    operationId: "BatchPutFieldOptions",
  },
  { method: "POST", path: "/domains/{domainId}/cases", operationId: "CreateCase" },
  { method: "POST", path: "/domains", operationId: "CreateDomain" },
  { method: "POST", path: "/domains/{domainId}/fields", operationId: "CreateField" },
  { method: "POST", path: "/domains/{domainId}/layouts", operationId: "CreateLayout" },
  {
    method: "POST",
    path: "/domains/{domainId}/cases/{caseId}/related-items/",
    operationId: "CreateRelatedItem",
  },
  { method: "POST", path: "/domains/{domainId}/templates", operationId: "CreateTemplate" },
  { method: "DELETE", path: "/domains/{domainId}", operationId: "DeleteDomain" },
  { method: "POST", path: "/domains/{domainId}", operationId: "GetDomain" },
  { method: "POST", path: "/domains/{domainId}/cases/{caseId}", operationId: "GetCase" },
  { method: "PUT", path: "/domains/{domainId}/cases/{caseId}", operationId: "UpdateCase" },
  {
    method: "POST",
    path: "/domains/{domainId}/case-event-configuration",
    operationId: "GetCaseEventConfiguration",
  },
  {
    method: "PUT",
    path: "/domains/{domainId}/case-event-configuration",
    operationId: "PutCaseEventConfiguration",
  },
  { method: "POST", path: "/domains/{domainId}/layouts/{layoutId}", operationId: "GetLayout" },
  { method: "PUT", path: "/domains/{domainId}/layouts/{layoutId}", operationId: "UpdateLayout" },
  { method: "POST", path: "/domains/{domainId}/templates/{templateId}", operationId: "GetTemplate" },
  {
    method: "PUT",
    path: "/domains/{domainId}/templates/{templateId}",
    operationId: "UpdateTemplate",
  },
  {
    method: "POST",
    path: "/domains/{domainId}/list-cases-for-contact",
    operationId: "ListCasesForContact",
  },
  { method: "POST", path: "/domains-list", operationId: "ListDomains" },
  {
    method: "POST",
    path: "/domains/{domainId}/fields/{fieldId}/options-list",
    operationId: "ListFieldOptions",
  },
  { method: "POST", path: "/domains/{domainId}/fields-list", operationId: "ListFields" },
  { method: "POST", path: "/domains/{domainId}/layouts-list", operationId: "ListLayouts" },
  { method: "GET", path: "/tags/{arn}", operationId: "ListTagsForResource" },
  { method: "POST", path: "/tags/{arn}", operationId: "TagResource" },
  { method: "POST", path: "/domains/{domainId}/templates-list", operationId: "ListTemplates" },
  { method: "POST", path: "/domains/{domainId}/cases-search", operationId: "SearchCases" },
  {
    method: "POST",
    path: "/domains/{domainId}/cases/{caseId}/related-items-search",
    operationId: "SearchRelatedItems",
  },
  { method: "DELETE", path: "/tags/{arn}#tagKeys", operationId: "UntagResource" },
  { method: "PUT", path: "/domains/{domainId}/fields/{fieldId}", operationId: "UpdateField" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];

interface CallOptions extends RequestOptions {
  body?: unknown;
  params?: Record<string, QueryValue>;
}

function parseBody(text: string): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function backoffMs(attempt: number, retryAfter: string | null): number {
  const seconds = retryAfter === null ? Number.NaN : Number(retryAfter);
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(seconds * 1000, 2000);
  }
  return 50 * (attempt + 1);
}

/**
 * Client for the Amazon Connect Cases API.
 *
 * Transport concerns (timeouts, abort signals, retry with backoff) live in one
 * place so each endpoint method stays a thin, typed wrapper.
 */
export class ConnectCasesClient {
  private readonly baseUrl: string;
  private readonly defaultHeaders: Record<string, string>;
  private readonly fetchImpl: typeof globalThis.fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly signal: AbortSignal | undefined;

  constructor(config: ConnectCasesClientConfig = {}) {
    const region = config.region ?? DEFAULT_REGION;
    this.baseUrl = (config.baseUrl ?? `https://${SERVICE_NAME}.${region}.amazonaws.com`).replace(
      /\/+$/,
      ""
    );
    this.defaultHeaders = { Accept: "application/json", ...config.headers };
    this.fetchImpl = config.fetch ?? globalThis.fetch;
    this.timeoutMs = config.timeoutMs ?? 15_000;
    this.maxRetries = config.maxRetries ?? 2;
    this.signal = config.signal;
  }

  /** Resolves a relative endpoint path against the configured base URL. */
  buildUrl(path: string): string {
    return resolveSameOrigin(this.baseUrl, path);
  }

  private async request<T>(
    operationId: string,
    method: string,
    path: string,
    options: CallOptions = {}
  ): Promise<T> {
    const url = this.buildUrl(appendQuery(path, options.params ?? {}));
    const payload = options.body === undefined ? undefined : JSON.stringify(options.body);
    const external = options.signal ?? this.signal;
    let lastError: unknown;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      external?.addEventListener("abort", onAbort);
      if (external?.aborted === true) {
        controller.abort();
      }
      try {
        const headers = new Headers(this.defaultHeaders);
        if (payload !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        for (const [key, value] of Object.entries(options.headers ?? {})) {
          headers.set(key, value);
        }
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (payload !== undefined) {
          init.body = payload;
        }
        const response = await this.fetchImpl(url, init);
        const text = await response.text();
        const parsed = parseBody(text);
        if (response.ok) {
          return parsed as T;
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, response.headers.get("Retry-After")));
          continue;
        }
        throw new ConnectCasesApiError(operationId, response.status, parsed);
      } catch (error) {
        lastError = error;
        if (error instanceof ConnectCasesApiError) {
          throw error;
        }
        if (attempt < this.maxRetries) {
          await sleep(backoffMs(attempt, null));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        external?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }

  /** Returns the description for a list of fields. */
  batchGetField(
    domainId: DomainId,
    body: BatchGetFieldRequest,
    options?: RequestOptions
  ): Promise<BatchGetFieldResponse> {
    return this.request<BatchGetFieldResponse>(
      "BatchGetField",
      "POST",
      `${domainPath(domainId)}/fields-batch`,
      { ...options, body }
    );
  }

  /** Creates and updates a set of field options for a single select field. */
  batchPutFieldOptions(
    domainId: DomainId,
    fieldId: FieldId,
    body: BatchPutFieldOptionsRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "BatchPutFieldOptions",
      "PUT",
      `${fieldPath(domainId, fieldId)}/options`,
      { ...options, body }
    );
  }

  /** Creates a case in the specified Cases domain. */
  createCase(
    domainId: DomainId,
    body: CreateCaseRequest,
    options?: RequestOptions
  ): Promise<CreateCaseResponse> {
    return this.request<CreateCaseResponse>("CreateCase", "POST", `${domainPath(domainId)}/cases`, {
      ...options,
      body,
    });
  }

  /** Creates a domain, a container for all case data. */
  createDomain(
    body: CreateDomainRequest,
    options?: RequestOptions
  ): Promise<CreateDomainResponse> {
    return this.request<CreateDomainResponse>("CreateDomain", "POST", "/domains", {
      ...options,
      body,
    });
  }

  /** Creates a field in the Cases domain. */
  createField(
    domainId: DomainId,
    body: CreateFieldRequest,
    options?: RequestOptions
  ): Promise<CreateFieldResponse> {
    return this.request<CreateFieldResponse>(
      "CreateField",
      "POST",
      `${domainPath(domainId)}/fields`,
      { ...options, body }
    );
  }

  /** Creates a layout in the Cases domain. */
  createLayout(
    domainId: DomainId,
    body: CreateLayoutRequest,
    options?: RequestOptions
  ): Promise<CreateLayoutResponse> {
    return this.request<CreateLayoutResponse>(
      "CreateLayout",
      "POST",
      `${domainPath(domainId)}/layouts`,
      { ...options, body }
    );
  }

  /** Creates a related item and associates it with a case. */
  createRelatedItem(
    domainId: DomainId,
    caseId: CaseId,
    body: CreateRelatedItemRequest,
    options?: RequestOptions
  ): Promise<CreateRelatedItemResponse> {
    return this.request<CreateRelatedItemResponse>(
      "CreateRelatedItem",
      "POST",
      `${casePath(domainId, caseId)}/related-items/`,
      { ...options, body }
    );
  }

  /** Creates a template in the Cases domain. */
  createTemplate(
    domainId: DomainId,
    body: CreateTemplateRequest,
    options?: RequestOptions
  ): Promise<CreateTemplateResponse> {
    return this.request<CreateTemplateResponse>(
      "CreateTemplate",
      "POST",
      `${domainPath(domainId)}/templates`,
      { ...options, body }
    );
  }

  /** Deletes a Cases domain. */
  deleteDomain(domainId: DomainId, options?: RequestOptions): Promise<JsonObject> {
    return this.request<JsonObject>("DeleteDomain", "DELETE", domainPath(domainId), options);
  }

  /** Returns information about a specific domain. */
  getDomain(domainId: DomainId, options?: RequestOptions): Promise<GetDomainResponse> {
    return this.request<GetDomainResponse>("GetDomain", "POST", domainPath(domainId), options);
  }

  /** Returns information about a specific case. */
  getCase(
    domainId: DomainId,
    caseId: CaseId,
    body: GetCaseRequest,
    options?: RequestOptions
  ): Promise<GetCaseResponse> {
    return this.request<GetCaseResponse>("GetCase", "POST", casePath(domainId, caseId), {
      ...options,
      body,
      params: { nextToken: body.nextToken },
    });
  }

  /** Updates the values of fields on a case. */
  updateCase(
    domainId: DomainId,
    caseId: CaseId,
    body: UpdateCaseRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateCase", "PUT", casePath(domainId, caseId), {
      ...options,
      body,
    });
  }

  /** Returns the case event publishing configuration. */
  getCaseEventConfiguration(
    domainId: DomainId,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "GetCaseEventConfiguration",
      "POST",
      `${domainPath(domainId)}/case-event-configuration`,
      options
    );
  }

  /** Adds case event publishing configuration. */
  putCaseEventConfiguration(
    domainId: DomainId,
    body: PutCaseEventConfigurationRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>(
      "PutCaseEventConfiguration",
      "PUT",
      `${domainPath(domainId)}/case-event-configuration`,
      { ...options, body }
    );
  }

  /** Returns the details for the requested layout. */
  getLayout(
    domainId: DomainId,
    layoutId: LayoutId,
    options?: RequestOptions
  ): Promise<GetLayoutResponse> {
    return this.request<GetLayoutResponse>(
      "GetLayout",
      "POST",
      layoutPath(domainId, layoutId),
      options
    );
  }

  /** Updates the attributes of an existing layout. */
  updateLayout(
    domainId: DomainId,
    layoutId: LayoutId,
    body: UpdateLayoutRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateLayout", "PUT", layoutPath(domainId, layoutId), {
      ...options,
      body,
    });
  }

  /** Returns the details for the requested template. */
  getTemplate(
    domainId: DomainId,
    templateId: TemplateId,
    options?: RequestOptions
  ): Promise<GetTemplateResponse> {
    return this.request<GetTemplateResponse>(
      "GetTemplate",
      "POST",
      templatePath(domainId, templateId),
      options
    );
  }

  /** Updates the attributes of an existing template. */
  updateTemplate(
    domainId: DomainId,
    templateId: TemplateId,
    body: UpdateTemplateRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateTemplate", "PUT", templatePath(domainId, templateId), {
      ...options,
      body,
    });
  }

  /** Lists cases for a given contact. */
  listCasesForContact(
    domainId: DomainId,
    body: ListCasesForContactRequest,
    options?: RequestOptions
  ): Promise<ListCasesForContactResponse> {
    return this.request<ListCasesForContactResponse>(
      "ListCasesForContact",
      "POST",
      `${domainPath(domainId)}/list-cases-for-contact`,
      {
        ...options,
        body,
        params: { maxResults: body.maxResults, nextToken: body.nextToken },
      }
    );
  }

  /** Lists all cases domains in the account. */
  listDomains(
    params: ListParams = {},
    options?: RequestOptions
  ): Promise<ListDomainsResponse> {
    return this.request<ListDomainsResponse>("ListDomains", "POST", "/domains-list", {
      ...options,
      params: { maxResults: params.maxResults, nextToken: params.nextToken },
    });
  }

  /** Lists all field options for a field identifier in the domain. */
  listFieldOptions(
    domainId: DomainId,
    fieldId: FieldId,
    params: ListFieldOptionsParams = {},
    options?: RequestOptions
  ): Promise<ListFieldOptionsResponse> {
    return this.request<ListFieldOptionsResponse>(
      "ListFieldOptions",
      "POST",
      `${fieldPath(domainId, fieldId)}/options-list`,
      {
        ...options,
        params: {
          maxResults: params.maxResults,
          nextToken: params.nextToken,
          values: params.values,
        },
      }
    );
  }

  /** Lists all fields in a Cases domain. */
  listFields(
    domainId: DomainId,
    params: ListParams = {},
    options?: RequestOptions
  ): Promise<ListFieldsResponse> {
    return this.request<ListFieldsResponse>(
      "ListFields",
      "POST",
      `${domainPath(domainId)}/fields-list`,
      { ...options, params: { maxResults: params.maxResults, nextToken: params.nextToken } }
    );
  }

  /** Lists all layouts in the given Cases domain. */
  listLayouts(
    domainId: DomainId,
    params: ListParams = {},
    options?: RequestOptions
  ): Promise<ListLayoutsResponse> {
    return this.request<ListLayoutsResponse>(
      "ListLayouts",
      "POST",
      `${domainPath(domainId)}/layouts-list`,
      { ...options, params: { maxResults: params.maxResults, nextToken: params.nextToken } }
    );
  }

  /** Lists tags for a resource. */
  listTagsForResource(
    arn: Arn,
    options?: RequestOptions
  ): Promise<ListTagsForResourceResponse> {
    return this.request<ListTagsForResourceResponse>(
      "ListTagsForResource",
      "GET",
      tagsPath(arn),
      options
    );
  }

  /** Adds tags to a resource. */
  tagResource(arn: Arn, body: TagResourceRequest, options?: RequestOptions): Promise<void> {
    return this.request<void>("TagResource", "POST", tagsPath(arn), { ...options, body });
  }

  /** Lists all templates in a Cases domain. */
  listTemplates(
    domainId: DomainId,
    params: ListTemplatesParams = {},
    options?: RequestOptions
  ): Promise<ListTemplatesResponse> {
    return this.request<ListTemplatesResponse>(
      "ListTemplates",
      "POST",
      `${domainPath(domainId)}/templates-list`,
      {
        ...options,
        params: {
          maxResults: params.maxResults,
          nextToken: params.nextToken,
          status: params.status,
        },
      }
    );
  }

  /** Searches for cases within their associated Cases domain. */
  searchCases(
    domainId: DomainId,
    body: SearchCasesRequest = {},
    options?: RequestOptions
  ): Promise<SearchCasesResponse> {
    return this.request<SearchCasesResponse>(
      "SearchCases",
      "POST",
      `${domainPath(domainId)}/cases-search`,
      {
        ...options,
        body,
        params: { maxResults: body.maxResults, nextToken: body.nextToken },
      }
    );
  }

  /** Searches for related items associated with a case. */
  searchRelatedItems(
    domainId: DomainId,
    caseId: CaseId,
    body: SearchRelatedItemsRequest = {},
    options?: RequestOptions
  ): Promise<SearchRelatedItemsResponse> {
    return this.request<SearchRelatedItemsResponse>(
      "SearchRelatedItems",
      "POST",
      `${casePath(domainId, caseId)}/related-items-search`,
      {
        ...options,
        body,
        params: { maxResults: body.maxResults, nextToken: body.nextToken },
      }
    );
  }

  /** Untags a resource. */
  untagResource(arn: Arn, tagKeys: TagKey[], options?: RequestOptions): Promise<void> {
    return this.request<void>("UntagResource", "DELETE", `${tagsPath(arn)}#tagKeys`, {
      ...options,
      params: { tagKeys },
    });
  }

  /** Updates the properties of an existing field. */
  updateField(
    domainId: DomainId,
    fieldId: FieldId,
    body: UpdateFieldRequest,
    options?: RequestOptions
  ): Promise<JsonObject> {
    return this.request<JsonObject>("UpdateField", "PUT", fieldPath(domainId, fieldId), {
      ...options,
      body,
    });
  }
}

/** Creates a client with the given configuration. */
export function createClient(config: ConnectCasesClientConfig = {}): ConnectCasesClient {
  return new ConnectCasesClient(config);
}
