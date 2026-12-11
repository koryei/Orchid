/**
 * Zero-dependency TypeScript client for the Amazon QuickSight REST API (2018-04-01).
 * Built exclusively on Web Standards: fetch, URL, Headers and AbortController.
 */

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

const ENDPOINTS = [
  ["GET", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/ingestions/{IngestionId}", "DescribeIngestion"],
  ["PUT", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/ingestions/{IngestionId}", "CreateIngestion"],
  ["DELETE", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/ingestions/{IngestionId}", "CancelIngestion"],
  ["GET", "/accounts/{AwsAccountId}/customizations", "DescribeAccountCustomization"],
  ["POST", "/accounts/{AwsAccountId}/customizations", "CreateAccountCustomization"],
  ["PUT", "/accounts/{AwsAccountId}/customizations", "UpdateAccountCustomization"],
  ["DELETE", "/accounts/{AwsAccountId}/customizations", "DeleteAccountCustomization"],
  ["GET", "/account/{AwsAccountId}", "DescribeAccountSubscription"],
  ["POST", "/account/{AwsAccountId}", "CreateAccountSubscription"],
  ["DELETE", "/account/{AwsAccountId}", "DeleteAccountSubscription"],
  ["GET", "/accounts/{AwsAccountId}/analyses/{AnalysisId}", "DescribeAnalysis"],
  ["POST", "/accounts/{AwsAccountId}/analyses/{AnalysisId}", "CreateAnalysis"],
  ["PUT", "/accounts/{AwsAccountId}/analyses/{AnalysisId}", "UpdateAnalysis"],
  ["DELETE", "/accounts/{AwsAccountId}/analyses/{AnalysisId}", "DeleteAnalysis"],
  ["GET", "/accounts/{AwsAccountId}/dashboards/{DashboardId}", "DescribeDashboard"],
  ["POST", "/accounts/{AwsAccountId}/dashboards/{DashboardId}", "CreateDashboard"],
  ["PUT", "/accounts/{AwsAccountId}/dashboards/{DashboardId}", "UpdateDashboard"],
  ["DELETE", "/accounts/{AwsAccountId}/dashboards/{DashboardId}", "DeleteDashboard"],
  ["GET", "/accounts/{AwsAccountId}/data-sets", "ListDataSets"],
  ["POST", "/accounts/{AwsAccountId}/data-sets", "CreateDataSet"],
  ["GET", "/accounts/{AwsAccountId}/data-sources", "ListDataSources"],
  ["POST", "/accounts/{AwsAccountId}/data-sources", "CreateDataSource"],
  ["GET", "/accounts/{AwsAccountId}/folders/{FolderId}", "DescribeFolder"],
  ["POST", "/accounts/{AwsAccountId}/folders/{FolderId}", "CreateFolder"],
  ["PUT", "/accounts/{AwsAccountId}/folders/{FolderId}", "UpdateFolder"],
  ["DELETE", "/accounts/{AwsAccountId}/folders/{FolderId}", "DeleteFolder"],
  ["PUT", "/accounts/{AwsAccountId}/folders/{FolderId}/members/{MemberType}/{MemberId}", "CreateFolderMembership"],
  ["DELETE", "/accounts/{AwsAccountId}/folders/{FolderId}/members/{MemberType}/{MemberId}", "DeleteFolderMembership"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups", "ListGroups"],
  ["POST", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups", "CreateGroup"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}/members/{MemberName}", "DescribeGroupMembership"],
  ["PUT", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}/members/{MemberName}", "CreateGroupMembership"],
  ["DELETE", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}/members/{MemberName}", "DeleteGroupMembership"],
  ["POST", "/accounts/{AwsAccountId}/namespaces/{Namespace}/iam-policy-assignments/", "CreateIAMPolicyAssignment"],
  ["POST", "/accounts/{AwsAccountId}", "CreateNamespace"],
  ["GET", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-schedules", "ListRefreshSchedules"],
  ["POST", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-schedules", "CreateRefreshSchedule"],
  ["PUT", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-schedules", "UpdateRefreshSchedule"],
  ["GET", "/accounts/{AwsAccountId}/templates/{TemplateId}", "DescribeTemplate"],
  ["POST", "/accounts/{AwsAccountId}/templates/{TemplateId}", "CreateTemplate"],
  ["PUT", "/accounts/{AwsAccountId}/templates/{TemplateId}", "UpdateTemplate"],
  ["DELETE", "/accounts/{AwsAccountId}/templates/{TemplateId}", "DeleteTemplate"],
  ["GET", "/accounts/{AwsAccountId}/templates/{TemplateId}/aliases/{AliasName}", "DescribeTemplateAlias"],
  ["POST", "/accounts/{AwsAccountId}/templates/{TemplateId}/aliases/{AliasName}", "CreateTemplateAlias"],
  ["PUT", "/accounts/{AwsAccountId}/templates/{TemplateId}/aliases/{AliasName}", "UpdateTemplateAlias"],
  ["DELETE", "/accounts/{AwsAccountId}/templates/{TemplateId}/aliases/{AliasName}", "DeleteTemplateAlias"],
  ["GET", "/accounts/{AwsAccountId}/themes/{ThemeId}", "DescribeTheme"],
  ["POST", "/accounts/{AwsAccountId}/themes/{ThemeId}", "CreateTheme"],
  ["PUT", "/accounts/{AwsAccountId}/themes/{ThemeId}", "UpdateTheme"],
  ["DELETE", "/accounts/{AwsAccountId}/themes/{ThemeId}", "DeleteTheme"],
  ["GET", "/accounts/{AwsAccountId}/themes/{ThemeId}/aliases/{AliasName}", "DescribeThemeAlias"],
  ["POST", "/accounts/{AwsAccountId}/themes/{ThemeId}/aliases/{AliasName}", "CreateThemeAlias"],
  ["PUT", "/accounts/{AwsAccountId}/themes/{ThemeId}/aliases/{AliasName}", "UpdateThemeAlias"],
  ["DELETE", "/accounts/{AwsAccountId}/themes/{ThemeId}/aliases/{AliasName}", "DeleteThemeAlias"],
  ["GET", "/accounts/{AwsAccountId}/topics", "ListTopics"],
  ["POST", "/accounts/{AwsAccountId}/topics", "CreateTopic"],
  ["GET", "/accounts/{AwsAccountId}/topics/{TopicId}/schedules", "ListTopicRefreshSchedules"],
  ["POST", "/accounts/{AwsAccountId}/topics/{TopicId}/schedules", "CreateTopicRefreshSchedule"],
  ["GET", "/accounts/{AwsAccountId}/vpc-connections", "ListVPCConnections"],
  ["POST", "/accounts/{AwsAccountId}/vpc-connections", "CreateVPCConnection"],
  ["GET", "/accounts/{AwsAccountId}/data-sets/{DataSetId}", "DescribeDataSet"],
  ["PUT", "/accounts/{AwsAccountId}/data-sets/{DataSetId}", "UpdateDataSet"],
  ["DELETE", "/accounts/{AwsAccountId}/data-sets/{DataSetId}", "DeleteDataSet"],
  ["GET", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-properties", "DescribeDataSetRefreshProperties"],
  ["PUT", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-properties", "PutDataSetRefreshProperties"],
  ["DELETE", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-properties", "DeleteDataSetRefreshProperties"],
  ["GET", "/accounts/{AwsAccountId}/data-sources/{DataSourceId}", "DescribeDataSource"],
  ["PUT", "/accounts/{AwsAccountId}/data-sources/{DataSourceId}", "UpdateDataSource"],
  ["DELETE", "/accounts/{AwsAccountId}/data-sources/{DataSourceId}", "DeleteDataSource"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}", "DescribeGroup"],
  ["PUT", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}", "UpdateGroup"],
  ["DELETE", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}", "DeleteGroup"],
  ["DELETE", "/accounts/{AwsAccountId}/namespace/{Namespace}/iam-policy-assignments/{AssignmentName}", "DeleteIAMPolicyAssignment"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}", "DescribeNamespace"],
  ["DELETE", "/accounts/{AwsAccountId}/namespaces/{Namespace}", "DeleteNamespace"],
  ["GET", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-schedules/{ScheduleId}", "DescribeRefreshSchedule"],
  ["DELETE", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/refresh-schedules/{ScheduleId}", "DeleteRefreshSchedule"],
  ["GET", "/accounts/{AwsAccountId}/topics/{TopicId}", "DescribeTopic"],
  ["PUT", "/accounts/{AwsAccountId}/topics/{TopicId}", "UpdateTopic"],
  ["DELETE", "/accounts/{AwsAccountId}/topics/{TopicId}", "DeleteTopic"],
  ["GET", "/accounts/{AwsAccountId}/topics/{TopicId}/schedules/{DatasetId}", "DescribeTopicRefreshSchedule"],
  ["PUT", "/accounts/{AwsAccountId}/topics/{TopicId}/schedules/{DatasetId}", "UpdateTopicRefreshSchedule"],
  ["DELETE", "/accounts/{AwsAccountId}/topics/{TopicId}/schedules/{DatasetId}", "DeleteTopicRefreshSchedule"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/users/{UserName}", "DescribeUser"],
  ["PUT", "/accounts/{AwsAccountId}/namespaces/{Namespace}/users/{UserName}", "UpdateUser"],
  ["DELETE", "/accounts/{AwsAccountId}/namespaces/{Namespace}/users/{UserName}", "DeleteUser"],
  ["DELETE", "/accounts/{AwsAccountId}/namespaces/{Namespace}/user-principals/{PrincipalId}", "DeleteUserByPrincipalId"],
  ["GET", "/accounts/{AwsAccountId}/vpc-connections/{VPCConnectionId}", "DescribeVPCConnection"],
  ["PUT", "/accounts/{AwsAccountId}/vpc-connections/{VPCConnectionId}", "UpdateVPCConnection"],
  ["DELETE", "/accounts/{AwsAccountId}/vpc-connections/{VPCConnectionId}", "DeleteVPCConnection"],
  ["GET", "/accounts/{AwsAccountId}/settings", "DescribeAccountSettings"],
  ["PUT", "/accounts/{AwsAccountId}/settings", "UpdateAccountSettings"],
  ["GET", "/accounts/{AwsAccountId}/analyses/{AnalysisId}/definition", "DescribeAnalysisDefinition"],
  ["GET", "/accounts/{AwsAccountId}/analyses/{AnalysisId}/permissions", "DescribeAnalysisPermissions"],
  ["PUT", "/accounts/{AwsAccountId}/analyses/{AnalysisId}/permissions", "UpdateAnalysisPermissions"],
  ["GET", "/accounts/{AwsAccountId}/asset-bundle-export-jobs/{AssetBundleExportJobId}", "DescribeAssetBundleExportJob"],
  ["GET", "/accounts/{AwsAccountId}/asset-bundle-import-jobs/{AssetBundleImportJobId}", "DescribeAssetBundleImportJob"],
  ["GET", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/definition", "DescribeDashboardDefinition"],
  ["GET", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/permissions", "DescribeDashboardPermissions"],
  ["PUT", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/permissions", "UpdateDashboardPermissions"],
  ["GET", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/snapshot-jobs/{SnapshotJobId}", "DescribeDashboardSnapshotJob"],
  ["GET", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/snapshot-jobs/{SnapshotJobId}/result", "DescribeDashboardSnapshotJobResult"],
  ["GET", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/permissions", "DescribeDataSetPermissions"],
  ["POST", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/permissions", "UpdateDataSetPermissions"],
  ["GET", "/accounts/{AwsAccountId}/data-sources/{DataSourceId}/permissions", "DescribeDataSourcePermissions"],
  ["POST", "/accounts/{AwsAccountId}/data-sources/{DataSourceId}/permissions", "UpdateDataSourcePermissions"],
  ["GET", "/accounts/{AwsAccountId}/folders/{FolderId}/permissions", "DescribeFolderPermissions"],
  ["PUT", "/accounts/{AwsAccountId}/folders/{FolderId}/permissions", "UpdateFolderPermissions"],
  ["GET", "/accounts/{AwsAccountId}/folders/{FolderId}/resolved-permissions", "DescribeFolderResolvedPermissions"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/iam-policy-assignments/{AssignmentName}", "DescribeIAMPolicyAssignment"],
  ["PUT", "/accounts/{AwsAccountId}/namespaces/{Namespace}/iam-policy-assignments/{AssignmentName}", "UpdateIAMPolicyAssignment"],
  ["GET", "/accounts/{AwsAccountId}/ip-restriction", "DescribeIpRestriction"],
  ["POST", "/accounts/{AwsAccountId}/ip-restriction", "UpdateIpRestriction"],
  ["GET", "/accounts/{AwsAccountId}/templates/{TemplateId}/definition", "DescribeTemplateDefinition"],
  ["GET", "/accounts/{AwsAccountId}/templates/{TemplateId}/permissions", "DescribeTemplatePermissions"],
  ["PUT", "/accounts/{AwsAccountId}/templates/{TemplateId}/permissions", "UpdateTemplatePermissions"],
  ["GET", "/accounts/{AwsAccountId}/themes/{ThemeId}/permissions", "DescribeThemePermissions"],
  ["PUT", "/accounts/{AwsAccountId}/themes/{ThemeId}/permissions", "UpdateThemePermissions"],
  ["GET", "/accounts/{AwsAccountId}/topics/{TopicId}/permissions", "DescribeTopicPermissions"],
  ["PUT", "/accounts/{AwsAccountId}/topics/{TopicId}/permissions", "UpdateTopicPermissions"],
  ["GET", "/accounts/{AwsAccountId}/topics/{TopicId}/refresh/{RefreshId}", "DescribeTopicRefresh"],
  ["POST", "/accounts/{AwsAccountId}/embed-url/anonymous-user", "GenerateEmbedUrlForAnonymousUser"],
  ["POST", "/accounts/{AwsAccountId}/embed-url/registered-user", "GenerateEmbedUrlForRegisteredUser"],
  ["GET", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/embed-url#creds-type", "GetDashboardEmbedUrl"],
  ["GET", "/accounts/{AwsAccountId}/session-embed-url", "GetSessionEmbedUrl"],
  ["GET", "/accounts/{AwsAccountId}/analyses", "ListAnalyses"],
  ["GET", "/accounts/{AwsAccountId}/asset-bundle-export-jobs", "ListAssetBundleExportJobs"],
  ["GET", "/accounts/{AwsAccountId}/asset-bundle-import-jobs", "ListAssetBundleImportJobs"],
  ["GET", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/versions", "ListDashboardVersions"],
  ["GET", "/accounts/{AwsAccountId}/dashboards", "ListDashboards"],
  ["GET", "/accounts/{AwsAccountId}/folders/{FolderId}/members", "ListFolderMembers"],
  ["GET", "/accounts/{AwsAccountId}/folders", "ListFolders"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups/{GroupName}/members", "ListGroupMemberships"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/v2/iam-policy-assignments", "ListIAMPolicyAssignments"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/users/{UserName}/iam-policy-assignments", "ListIAMPolicyAssignmentsForUser"],
  ["GET", "/accounts/{AwsAccountId}/data-sets/{DataSetId}/ingestions", "ListIngestions"],
  ["GET", "/accounts/{AwsAccountId}/namespaces", "ListNamespaces"],
  ["GET", "/resources/{ResourceArn}/tags", "ListTagsForResource"],
  ["POST", "/resources/{ResourceArn}/tags", "TagResource"],
  ["GET", "/accounts/{AwsAccountId}/templates/{TemplateId}/aliases", "ListTemplateAliases"],
  ["GET", "/accounts/{AwsAccountId}/templates/{TemplateId}/versions", "ListTemplateVersions"],
  ["GET", "/accounts/{AwsAccountId}/templates", "ListTemplates"],
  ["GET", "/accounts/{AwsAccountId}/themes/{ThemeId}/aliases", "ListThemeAliases"],
  ["GET", "/accounts/{AwsAccountId}/themes/{ThemeId}/versions", "ListThemeVersions"],
  ["GET", "/accounts/{AwsAccountId}/themes", "ListThemes"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/users/{UserName}/groups", "ListUserGroups"],
  ["GET", "/accounts/{AwsAccountId}/namespaces/{Namespace}/users", "ListUsers"],
  ["POST", "/accounts/{AwsAccountId}/namespaces/{Namespace}/users", "RegisterUser"],
  ["POST", "/accounts/{AwsAccountId}/restore/analyses/{AnalysisId}", "RestoreAnalysis"],
  ["POST", "/accounts/{AwsAccountId}/search/analyses", "SearchAnalyses"],
  ["POST", "/accounts/{AwsAccountId}/search/dashboards", "SearchDashboards"],
  ["POST", "/accounts/{AwsAccountId}/search/data-sets", "SearchDataSets"],
  ["POST", "/accounts/{AwsAccountId}/search/data-sources", "SearchDataSources"],
  ["POST", "/accounts/{AwsAccountId}/search/folders", "SearchFolders"],
  ["POST", "/accounts/{AwsAccountId}/namespaces/{Namespace}/groups-search", "SearchGroups"],
  ["POST", "/accounts/{AwsAccountId}/asset-bundle-export-jobs/export", "StartAssetBundleExportJob"],
  ["POST", "/accounts/{AwsAccountId}/asset-bundle-import-jobs/import", "StartAssetBundleImportJob"],
  ["POST", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/snapshot-jobs", "StartDashboardSnapshotJob"],
  ["DELETE", "/resources/{ResourceArn}/tags#keys", "UntagResource"],
  ["PUT", "/accounts/{AwsAccountId}/dashboards/{DashboardId}/versions/{VersionNumber}", "UpdateDashboardPublishedVersion"],
  ["PUT", "/accounts/{AwsAccountId}/public-sharing-settings", "UpdatePublicSharingSettings"],
] as const;

/** Full manifest of every (method, path) operation defined by the QuickSight OpenAPI document. */
export const SDK_ENDPOINTS: Endpoint[] = ENDPOINTS.map(([method, path, operationId]) => ({ method, path, operationId }));

export type OperationId = (typeof ENDPOINTS)[number][2];
export type HttpMethod = (typeof ENDPOINTS)[number][0];
export type OperationFor<M extends HttpMethod> = Extract<(typeof ENDPOINTS)[number], readonly [M, string, string]>[2];

export const DEFAULT_BASE_URL = "https://quicksight.us-east-1.amazonaws.com";

export interface SDKConfig {
  baseUrl?: string;
  fetch?: typeof fetch;
  headers?: Record<string, string>;
  timeoutMs?: number;
}

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export interface QuickSightResponse {
  operationId: string;
  method: string;
  path: string;
  url: string;
  status: number;
  ok: boolean;
  headers: Record<string, string>;
  body: string;
}

export class QuickSightError extends Error {
  readonly status: number;
  readonly body: string;
  readonly operationId: string;

  constructor(status: number, body: string, operationId: string) {
    super(`QuickSight request ${operationId} failed with status ${status}`);
    this.name = "QuickSightError";
    this.status = status;
    this.body = body;
    this.operationId = operationId;
  }
}

export function splitPath(path: string): { template: string; fragment: string } {
  const index = path.indexOf("#");
  if (index < 0) return { template: path, fragment: "" };
  return { template: path.slice(0, index), fragment: path.slice(index + 1) };
}

export function pathParamNames(path: string): string[] {
  const { template } = splitPath(path);
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name) names.push(name);
  }
  return names;
}

export interface Subresource {
  name: string;
  value: string;
}

export function subresources(path: string): Subresource[] {
  const { fragment } = splitPath(path);
  if (!fragment) return [];
  return fragment.split("&").map((token) => {
    const eq = token.indexOf("=");
    return eq < 0 ? { name: token, value: "" } : { name: token.slice(0, eq), value: token.slice(eq + 1) };
  });
}

function encodePathValue(value: string): string {
  return value
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

export function buildPath(template: string, pathParams: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined) throw new Error(`Missing path parameter: ${name}`);
    return encodePathValue(String(value));
  });
}

export function buildUrl(baseUrl: string, endpoint: Endpoint, options: RequestOptions = {}): URL {
  const { template } = splitPath(endpoint.path);
  const filled = buildPath(template, options.pathParams ?? {});
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const url = new URL(filled.startsWith("/") ? filled : `/${filled}`, base);
  const parts: string[] = [];
  const markers = new Map<string, number>();
  for (const member of subresources(endpoint.path)) {
    const encoded = encodeURIComponent(member.name);
    markers.set(member.name, parts.length);
    parts.push(member.value === "" ? encoded : `${encoded}=${encodeURIComponent(member.value)}`);
  }
  for (const [name, value] of Object.entries(options.query ?? {})) {
    if (value === undefined) continue;
    const encoded = encodeURIComponent(name);
    const pair = `${encoded}=${encodeURIComponent(String(value))}`;
    const marker = markers.get(name);
    if (marker !== undefined && parts[marker] === encoded) parts[marker] = pair;
    else parts.push(pair);
  }
  url.search = parts.length > 0 ? parts.join("&") : "";
  return url;
}

export class QuickSightClient {
  readonly baseUrl: string;
  readonly headers: Record<string, string>;
  readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: SDKConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.headers = config.headers ?? {};
    this.timeoutMs = config.timeoutMs ?? 0;
    this.fetchImpl = config.fetch ?? fetch;
  }

  endpoint(operationId: OperationId): Endpoint {
    const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
    if (!found) throw new Error(`Unknown operation: ${operationId}`);
    return found;
  }

  url(operationId: OperationId, options: RequestOptions = {}): URL {
    return buildUrl(this.baseUrl, this.endpoint(operationId), options);
  }

  async requestEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<Response> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const headers = new Headers({ ...this.headers, ...(options.headers ?? {}) });
    const init: RequestInit = { method: endpoint.method, headers };
    if (options.body !== undefined) init.body = options.body;
    const signal = options.signal ?? (this.timeoutMs > 0 ? AbortSignal.timeout(this.timeoutMs) : undefined);
    if (signal) init.signal = signal;
    return this.fetchImpl(url, init);
  }

  async callEndpoint(endpoint: Endpoint, options: RequestOptions = {}): Promise<QuickSightResponse> {
    const url = buildUrl(this.baseUrl, endpoint, options);
    const response = await this.requestEndpoint(endpoint, options);
    const body = await response.text();
    return {
      operationId: endpoint.operationId,
      method: endpoint.method,
      path: endpoint.path,
      url: url.toString(),
      status: response.status,
      ok: response.ok,
      headers: Object.fromEntries(response.headers),
      body,
    };
  }

  request(operationId: OperationId, options: RequestOptions = {}): Promise<Response> {
    return this.requestEndpoint(this.endpoint(operationId), options);
  }

  call(operationId: OperationId, options: RequestOptions = {}): Promise<QuickSightResponse> {
    return this.callEndpoint(this.endpoint(operationId), options);
  }

  async callOrThrow(operationId: OperationId, options: RequestOptions = {}): Promise<QuickSightResponse> {
    const result = await this.call(operationId, options);
    if (!result.ok) throw new QuickSightError(result.status, result.body, operationId);
    return result;
  }

  get(operationId: OperationFor<"GET">, options: RequestOptions = {}): Promise<QuickSightResponse> {
    return this.call(operationId, options);
  }

  put(operationId: OperationFor<"PUT">, options: RequestOptions = {}): Promise<QuickSightResponse> {
    return this.call(operationId, options);
  }

  post(operationId: OperationFor<"POST">, options: RequestOptions = {}): Promise<QuickSightResponse> {
    return this.call(operationId, options);
  }

  del(operationId: OperationFor<"DELETE">, options: RequestOptions = {}): Promise<QuickSightResponse> {
    return this.call(operationId, options);
  }
}

export function createClient(config: SDKConfig = {}): QuickSightClient {
  return new QuickSightClient(config);
}
