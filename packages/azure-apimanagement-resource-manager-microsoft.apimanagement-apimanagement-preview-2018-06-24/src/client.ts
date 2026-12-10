/**
 * Zero-dependency TypeScript SDK for the Azure API Management resource
 * manager surface (api-version 2018-06-01-preview).
 *
 * Pure Web Standards only: fetch, URL, Headers, AbortController.
 */

const API_VERSION = "2018-06-01-preview";
const DEFAULT_BASE_URL = "https://management.azure.com";
const SERVICE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";
const API = `${SERVICE}/apis/{apiId}`;
const OPERATION = `${API}/operations/{operationId}`;
const ISSUE = `${API}/issues/{issueId}`;

export type QueryValue = string | number | boolean;
export type QueryParams = Record<string, QueryValue | QueryValue[] | undefined>;
export type HeaderParams = Record<string, string | undefined>;

export interface CallOptions {
  path: Record<string, string | number>;
  query?: QueryParams;
  headers?: HeaderParams;
  body?: unknown;
}

/** Every (METHOD, path) pair exposed by this SDK. */
export const SDK_ENDPOINTS = [
  { method: "GET", path: `${SERVICE}/apis`, operationId: "Api_ListByService" },
  { method: "HEAD", path: API, operationId: "Api_GetEntityTag" },
  { method: "GET", path: API, operationId: "Api_Get" },
  { method: "PUT", path: API, operationId: "Api_CreateOrUpdate" },
  { method: "PATCH", path: API, operationId: "Api_Update" },
  { method: "DELETE", path: API, operationId: "Api_Delete" },
  { method: "GET", path: API, operationId: "ApiExport_Get" },
  { method: "GET", path: `${API}/revisions`, operationId: "ApiRevisions_List" },
  { method: "GET", path: `${API}/releases`, operationId: "ApiRelease_List" },
  { method: "HEAD", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_GetEntityTag" },
  { method: "GET", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_Get" },
  { method: "PUT", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_Create" },
  { method: "PATCH", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_Update" },
  { method: "DELETE", path: `${API}/releases/{releaseId}`, operationId: "ApiRelease_Delete" },
  { method: "GET", path: `${API}/operations`, operationId: "ApiOperation_ListByApi" },
  { method: "HEAD", path: OPERATION, operationId: "ApiOperation_GetEntityTag" },
  { method: "GET", path: OPERATION, operationId: "ApiOperation_Get" },
  { method: "PUT", path: OPERATION, operationId: "ApiOperation_CreateOrUpdate" },
  { method: "PATCH", path: OPERATION, operationId: "ApiOperation_Update" },
  { method: "DELETE", path: OPERATION, operationId: "ApiOperation_Delete" },
  {
    method: "GET",
    path: `${OPERATION}/policies`,
    operationId: "ApiOperationPolicy_ListByOperation",
  },
  {
    method: "HEAD",
    path: `${OPERATION}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_GetEntityTag",
  },
  {
    method: "GET",
    path: `${OPERATION}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_Get",
  },
  {
    method: "PUT",
    path: `${OPERATION}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${OPERATION}/policies/{policyId}`,
    operationId: "ApiOperationPolicy_Delete",
  },
  { method: "GET", path: `${OPERATION}/tags`, operationId: "Tag_ListByOperation" },
  {
    method: "HEAD",
    path: `${OPERATION}/tags/{tagId}`,
    operationId: "Tag_GetEntityStateByOperation",
  },
  { method: "GET", path: `${OPERATION}/tags/{tagId}`, operationId: "Tag_GetByOperation" },
  { method: "PUT", path: `${OPERATION}/tags/{tagId}`, operationId: "Tag_AssignToOperation" },
  { method: "DELETE", path: `${OPERATION}/tags/{tagId}`, operationId: "Tag_DetachFromOperation" },
  { method: "GET", path: `${API}/products`, operationId: "ApiProduct_ListByApis" },
  { method: "GET", path: `${API}/policies`, operationId: "ApiPolicy_ListByApi" },
  { method: "HEAD", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_GetEntityTag" },
  { method: "GET", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_Get" },
  { method: "PUT", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_CreateOrUpdate" },
  { method: "DELETE", path: `${API}/policies/{policyId}`, operationId: "ApiPolicy_Delete" },
  { method: "GET", path: `${API}/schemas`, operationId: "ApiSchema_ListByApi" },
  { method: "HEAD", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_GetEntityTag" },
  { method: "GET", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_Get" },
  { method: "PUT", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_CreateOrUpdate" },
  { method: "DELETE", path: `${API}/schemas/{schemaId}`, operationId: "ApiSchema_Delete" },
  { method: "GET", path: `${API}/diagnostics`, operationId: "ApiDiagnostic_ListByService" },
  {
    method: "HEAD",
    path: `${API}/diagnostics/{diagnosticId}`,
    operationId: "ApiDiagnostic_GetEntityTag",
  },
  { method: "GET", path: `${API}/diagnostics/{diagnosticId}`, operationId: "ApiDiagnostic_Get" },
  {
    method: "PUT",
    path: `${API}/diagnostics/{diagnosticId}`,
    operationId: "ApiDiagnostic_CreateOrUpdate",
  },
  {
    method: "PATCH",
    path: `${API}/diagnostics/{diagnosticId}`,
    operationId: "ApiDiagnostic_Update",
  },
  {
    method: "DELETE",
    path: `${API}/diagnostics/{diagnosticId}`,
    operationId: "ApiDiagnostic_Delete",
  },
  { method: "GET", path: `${API}/issues`, operationId: "ApiIssue_ListByService" },
  { method: "HEAD", path: ISSUE, operationId: "ApiIssue_GetEntityTag" },
  { method: "GET", path: ISSUE, operationId: "ApiIssue_Get" },
  { method: "PUT", path: ISSUE, operationId: "ApiIssue_CreateOrUpdate" },
  { method: "PATCH", path: ISSUE, operationId: "ApiIssue_Update" },
  { method: "DELETE", path: ISSUE, operationId: "ApiIssue_Delete" },
  { method: "GET", path: `${ISSUE}/comments`, operationId: "ApiIssueComment_ListByService" },
  {
    method: "HEAD",
    path: `${ISSUE}/comments/{commentId}`,
    operationId: "ApiIssueComment_GetEntityTag",
  },
  { method: "GET", path: `${ISSUE}/comments/{commentId}`, operationId: "ApiIssueComment_Get" },
  {
    method: "PUT",
    path: `${ISSUE}/comments/{commentId}`,
    operationId: "ApiIssueComment_CreateOrUpdate",
  },
  { method: "DELETE", path: `${ISSUE}/comments/{commentId}`, operationId: "ApiIssueComment_Delete" },
  { method: "GET", path: `${ISSUE}/attachments`, operationId: "ApiIssueAttachment_ListByService" },
  {
    method: "HEAD",
    path: `${ISSUE}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_GetEntityTag",
  },
  {
    method: "GET",
    path: `${ISSUE}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_Get",
  },
  {
    method: "PUT",
    path: `${ISSUE}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_CreateOrUpdate",
  },
  {
    method: "DELETE",
    path: `${ISSUE}/attachments/{attachmentId}`,
    operationId: "ApiIssueAttachment_Delete",
  },
  { method: "GET", path: `${API}/tagDescriptions`, operationId: "TagDescription_ListByApi" },
  {
    method: "HEAD",
    path: `${API}/tagDescriptions/{tagId}`,
    operationId: "TagDescription_GetEntityState",
  },
  { method: "GET", path: `${API}/tagDescriptions/{tagId}`, operationId: "TagDescription_Get" },
  {
    method: "PUT",
    path: `${API}/tagDescriptions/{tagId}`,
    operationId: "TagDescription_CreateOrUpdate",
  },
  { method: "DELETE", path: `${API}/tagDescriptions/{tagId}`, operationId: "TagDescription_Delete" },
  { method: "GET", path: `${API}/tags`, operationId: "Tag_ListByApi" },
  { method: "HEAD", path: `${API}/tags/{tagId}`, operationId: "Tag_GetEntityStateByApi" },
  { method: "GET", path: `${API}/tags/{tagId}`, operationId: "Tag_GetByApi" },
  { method: "PUT", path: `${API}/tags/{tagId}`, operationId: "Tag_AssignToApi" },
  { method: "DELETE", path: `${API}/tags/{tagId}`, operationId: "Tag_DetachFromApi" },
  { method: "GET", path: `${API}/operationsByTags`, operationId: "Operation_ListByTags" },
] as const;

export type SdkEndpoint = (typeof SDK_ENDPOINTS)[number];
export type OperationId = SdkEndpoint["operationId"];

type PathParamNames<P extends string> = P extends `${string}{${infer Name}}${infer Rest}`
  ? Name | PathParamNames<Rest>
  : never;

type EndpointFor<K extends OperationId> = Extract<SdkEndpoint, { operationId: K }>;

export interface TypedCallOptions<K extends OperationId> {
  path: Record<PathParamNames<EndpointFor<K>["path"]>, string | number>;
  query?: QueryParams;
  headers?: HeaderParams;
  body?: unknown;
}

export interface SdkResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T | undefined;
  text: string;
}

export class SdkError extends Error {
  readonly status: number;
  readonly retryAfter: number | null;
  readonly body: string;

  constructor(message: string, status: number, retryAfter: number | null, body: string) {
    super(message);
    this.name = "SdkError";
    this.status = status;
    this.retryAfter = retryAfter;
    this.body = body;
  }
}

export interface ClientConfig {
  baseUrl?: string;
  apiVersion?: string;
  token?: string | (() => string | Promise<string>);
  headers?: HeaderParams;
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseMs?: number;
}

export type SdkCall = <K extends OperationId>(
  operationId: K,
  options: TypedCallOptions<K>
) => Promise<SdkResponse>;

export type SdkMethods = {
  [K in OperationId]: (options: TypedCallOptions<K>) => Promise<SdkResponse>;
};

export type Client = SdkMethods & {
  call: SdkCall;
  dispatch: (operationId: OperationId, options: CallOptions) => Promise<SdkResponse>;
  endpoint: (operationId: OperationId) => SdkEndpoint;
};

const parseBody = (text: string, contentType: string | null): unknown => {
  if (!text) return undefined;
  if (contentType && contentType.includes("json")) {
    try {
      return JSON.parse(text);
    } catch {
      return text;
    }
  }
  return text;
};

const retryAfterSeconds = (header: string | null): number | null => {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  const date = Date.parse(header);
  if (!Number.isNaN(date)) return Math.max(0, Math.ceil((date - Date.now()) / 1000));
  return null;
};

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

const applyHeaders = (target: Headers, source: HeaderParams | undefined): void => {
  if (!source) return;
  for (const name of Object.keys(source)) {
    const value = source[name];
    if (value !== undefined) target.set(name, value);
  }
};

export function createClient(config: ClientConfig = {}): Client {
  const fetcher = config.fetch ?? fetch;
  const baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/+$/, "");
  const apiVersion = config.apiVersion ?? API_VERSION;
  const timeoutMs = config.timeoutMs ?? 30_000;
  const maxRetries = config.maxRetries ?? 2;
  const retryBaseMs = config.retryBaseMs ?? 250;
  const index = new Map<string, SdkEndpoint>(
    SDK_ENDPOINTS.map((entry) => [entry.operationId, entry] as const)
  );

  let tokenPromise: Promise<string> | null = null;

  const resolveToken = (): Promise<string> => {
    const source = config.token;
    if (typeof source === "string") return Promise.resolve(source);
    if (!source) return Promise.resolve("");
    if (!tokenPromise) {
      tokenPromise = Promise.resolve()
        .then(() => source())
        .finally(() => {
          tokenPromise = null;
        });
    }
    return tokenPromise;
  };

  const buildUrl = (template: string, options: CallOptions): string => {
    const pathname = template.replace(/\{([^}]+)\}/g, (match: string, name: string): string => {
      const value = options.path[name];
      if (value === undefined || value === null || value === "") {
        throw new SdkError(`Missing path parameter "${name}" for ${template}`, 0, null, "");
      }
      return encodeURIComponent(String(value));
    });
    const search = new URLSearchParams();
    const query = options.query ?? {};
    for (const name of Object.keys(query).sort()) {
      const value = query[name];
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) search.append(name, String(item));
      } else {
        search.append(name, String(value));
      }
    }
    if (!search.has("api-version")) search.set("api-version", apiVersion);
    const queryString = search.toString();
    return `${baseUrl}${pathname}${queryString ? `?${queryString}` : ""}`;
  };

  const delayFor = (header: string | null, attempt: number): number => {
    const seconds = retryAfterSeconds(header);
    if (seconds !== null) return Math.min(seconds * 1000, 60_000);
    const jitter = 0.7 + Math.random() * 0.3;
    return Math.round(retryBaseMs * 2 ** attempt * jitter);
  };

  const execute = async (
    method: string,
    template: string,
    options: CallOptions
  ): Promise<SdkResponse> => {
    const url = buildUrl(template, options);
    const headers = new Headers();
    applyHeaders(headers, config.headers);
    applyHeaders(headers, options.headers);
    const token = await resolveToken();
    if (token) headers.set("authorization", `Bearer ${token}`);
    if (options.body !== undefined && !headers.has("content-type")) {
      headers.set("content-type", "application/json");
    }
    let attempt = 0;
    for (;;) {
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
      try {
        const init: RequestInit = { method, headers, signal: controller.signal };
        if (options.body !== undefined) {
          init.body =
            typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        }
        const response = await fetcher(url, init);
        const text = await response.text();
        const retryable =
          response.status === 429 || response.status === 502 || response.status === 503;
        if (retryable && attempt < maxRetries) {
          attempt += 1;
          await sleep(delayFor(response.headers.get("retry-after"), attempt));
          continue;
        }
        if (!response.ok) {
          throw new SdkError(
            `HTTP ${response.status} for ${method} ${template}`,
            response.status,
            retryAfterSeconds(response.headers.get("retry-after")),
            text
          );
        }
        return {
          status: response.status,
          ok: response.ok,
          headers: response.headers,
          text,
          data: parseBody(text, response.headers.get("content-type")),
        };
      } catch (error) {
        if (error instanceof SdkError) throw error;
        if (error instanceof Error && error.name === "AbortError") {
          throw new SdkError(`Request timed out after ${timeoutMs}ms: ${method} ${url}`, 0, null, "");
        }
        throw error;
      } finally {
        clearTimeout(timer);
      }
    }
  };

  const endpoint = (operationId: OperationId): SdkEndpoint => {
    const found = index.get(operationId);
    if (!found) throw new SdkError(`Unknown operation "${operationId}"`, 0, null, "");
    return found;
  };

  const dispatch = (operationId: OperationId, options: CallOptions): Promise<SdkResponse> => {
    const found = endpoint(operationId);
    return execute(found.method, found.path, options);
  };

  const call: SdkCall = <K extends OperationId>(
    operationId: K,
    options: TypedCallOptions<K>
  ): Promise<SdkResponse> => dispatch(operationId, options as CallOptions);

  const methods = Object.fromEntries(
    SDK_ENDPOINTS.map((entry) => [
      entry.operationId,
      (options: CallOptions) => dispatch(entry.operationId, options),
    ])
  ) as unknown as SdkMethods;

  return Object.assign(methods, { call, dispatch, endpoint });
}
