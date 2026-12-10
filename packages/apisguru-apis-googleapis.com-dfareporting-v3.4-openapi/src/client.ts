/**
 * Zero-dependency TypeScript SDK for the Campaign Manager 360 API (dfareporting v3.4).
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface Endpoint {
  method: string;
  path: string;
  operationId: string;
}

export type QueryValue = string | number | boolean | ReadonlyArray<string | number | boolean> | undefined;

export interface RequestOptions {
  pathParams?: Record<string, string | number>;
  query?: Record<string, QueryValue>;
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface ApiResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  data: T;
}

export interface ClientConfig {
  baseUrl?: string;
  accessToken?: string;
  apiKey?: string;
  fetch?: typeof fetch;
}

export class OrchidApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, message: string, body: unknown) {
    super(message);
    this.name = "OrchidApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://dfareporting.googleapis.com/dfareporting/v3.4";

function encodePath(template: string, params: Record<string, string | number>): string {
  return template.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = params[name];
    if (value === undefined || value === null) {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
}

function appendQuery(url: URL, query: Record<string, QueryValue>): void {
  for (const key of Object.keys(query).sort()) {
    const value = query[key];
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const item of value) url.searchParams.append(key, String(item));
    } else {
      url.searchParams.append(key, String(value));
    }
  }
}

export class DfaReportingClient {
  private readonly baseUrl: string;
  private readonly accessToken: string | undefined;
  private readonly apiKey: string | undefined;
  private readonly fetchImpl: typeof fetch;

  constructor(config: ClientConfig = {}) {
    this.baseUrl = config.baseUrl ?? DEFAULT_BASE_URL;
    this.accessToken = config.accessToken;
    this.apiKey = config.apiKey;
    const fetchImpl = config.fetch ?? globalThis.fetch;
    if (typeof fetchImpl !== "function") {
      throw new Error("No fetch implementation available");
    }
    this.fetchImpl = fetchImpl;
  }

  buildUrl(pathTemplate: string, options: RequestOptions = {}): string {
    const path = encodePath(pathTemplate, options.pathParams ?? {});
    const url = new URL(`${this.baseUrl.replace(/\/$/, "")}${path.startsWith("/") ? path : `/${path}`}`);
    if (this.apiKey !== undefined) url.searchParams.set("key", this.apiKey);
    appendQuery(url, options.query ?? {});
    return url.toString();
  }

  async request<T = unknown>(method: string, pathTemplate: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const headers = new Headers({ Accept: "application/json", ...(options.headers ?? {}) });
    if (this.accessToken !== undefined) headers.set("Authorization", `Bearer ${this.accessToken}`);
    let body: string | undefined;
    if (options.body !== undefined) {
      headers.set("Content-Type", "application/json");
      body = JSON.stringify(options.body);
    }
    const init: RequestInit = { method, headers };
    if (body !== undefined) init.body = body;
    if (options.signal !== undefined) init.signal = options.signal;
    const response = await this.fetchImpl(this.buildUrl(pathTemplate, options), init);
    const text = await response.text();
    let data: unknown = text;
    if (text.length > 0) {
      try {
        data = JSON.parse(text) as unknown;
      } catch {
        data = text;
      }
    } else {
      data = undefined;
    }
    if (!response.ok) {
      throw new OrchidApiError(response.status, `HTTP ${response.status} for ${method} ${pathTemplate}`, data);
    }
    return { status: response.status, ok: response.ok, headers: response.headers, data: data as T };
  }

  /**
   * Invoke any operation by its OpenAPI operationId.
   */
  async call<T = unknown>(operationId: string, options: RequestOptions = {}): Promise<ApiResponse<T>> {
    const endpoint = SDK_ENDPOINT_BY_OPERATION_ID.get(operationId);
    if (!endpoint) throw new Error(`Unknown operationId: ${operationId}`);
    return this.request<T>(endpoint.method, endpoint.path, options);
  }
}

function endpoint(method: string, path: string, operationId: string): Endpoint {
  return { method, path, operationId };
}

export const SDK_ENDPOINTS: ReadonlyArray<Endpoint> = [
  endpoint("GET", "/reports/{reportId}/files/{fileId}", "dfareporting.files.get"),
  endpoint("GET", "/userprofiles", "dfareporting.userProfiles.list"),
  endpoint("GET", "/userprofiles/{profileId}", "dfareporting.userProfiles.get"),
  endpoint("GET", "/userprofiles/{profileId}/accountActiveAdSummaries/{summaryAccountId}", "dfareporting.accountActiveAdSummaries.get"),
  endpoint("GET", "/userprofiles/{profileId}/accountPermissionGroups", "dfareporting.accountPermissionGroups.list"),
  endpoint("GET", "/userprofiles/{profileId}/accountPermissionGroups/{id}", "dfareporting.accountPermissionGroups.get"),
  endpoint("GET", "/userprofiles/{profileId}/accountPermissions", "dfareporting.accountPermissions.list"),
  endpoint("GET", "/userprofiles/{profileId}/accountPermissions/{id}", "dfareporting.accountPermissions.get"),
  endpoint("GET", "/userprofiles/{profileId}/accountUserProfiles", "dfareporting.accountUserProfiles.list"),
  endpoint("POST", "/userprofiles/{profileId}/accountUserProfiles", "dfareporting.accountUserProfiles.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/accountUserProfiles", "dfareporting.accountUserProfiles.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/accountUserProfiles", "dfareporting.accountUserProfiles.patch"),
  endpoint("GET", "/userprofiles/{profileId}/accountUserProfiles/{id}", "dfareporting.accountUserProfiles.get"),
  endpoint("GET", "/userprofiles/{profileId}/accounts", "dfareporting.accounts.list"),
  endpoint("PUT", "/userprofiles/{profileId}/accounts", "dfareporting.accounts.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/accounts", "dfareporting.accounts.patch"),
  endpoint("GET", "/userprofiles/{profileId}/accounts/{id}", "dfareporting.accounts.get"),
  endpoint("GET", "/userprofiles/{profileId}/ads", "dfareporting.ads.list"),
  endpoint("POST", "/userprofiles/{profileId}/ads", "dfareporting.ads.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/ads", "dfareporting.ads.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/ads", "dfareporting.ads.patch"),
  endpoint("GET", "/userprofiles/{profileId}/ads/{id}", "dfareporting.ads.get"),
  endpoint("GET", "/userprofiles/{profileId}/advertiserGroups", "dfareporting.advertiserGroups.list"),
  endpoint("POST", "/userprofiles/{profileId}/advertiserGroups", "dfareporting.advertiserGroups.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/advertiserGroups", "dfareporting.advertiserGroups.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/advertiserGroups", "dfareporting.advertiserGroups.patch"),
  endpoint("GET", "/userprofiles/{profileId}/advertiserGroups/{id}", "dfareporting.advertiserGroups.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/advertiserGroups/{id}", "dfareporting.advertiserGroups.delete"),
  endpoint("GET", "/userprofiles/{profileId}/advertiserLandingPages", "dfareporting.advertiserLandingPages.list"),
  endpoint("POST", "/userprofiles/{profileId}/advertiserLandingPages", "dfareporting.advertiserLandingPages.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/advertiserLandingPages", "dfareporting.advertiserLandingPages.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/advertiserLandingPages", "dfareporting.advertiserLandingPages.patch"),
  endpoint("GET", "/userprofiles/{profileId}/advertiserLandingPages/{id}", "dfareporting.advertiserLandingPages.get"),
  endpoint("GET", "/userprofiles/{profileId}/advertisers", "dfareporting.advertisers.list"),
  endpoint("POST", "/userprofiles/{profileId}/advertisers", "dfareporting.advertisers.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/advertisers", "dfareporting.advertisers.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/advertisers", "dfareporting.advertisers.patch"),
  endpoint("GET", "/userprofiles/{profileId}/advertisers/{id}", "dfareporting.advertisers.get"),
  endpoint("GET", "/userprofiles/{profileId}/browsers", "dfareporting.browsers.list"),
  endpoint("GET", "/userprofiles/{profileId}/campaigns", "dfareporting.campaigns.list"),
  endpoint("POST", "/userprofiles/{profileId}/campaigns", "dfareporting.campaigns.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/campaigns", "dfareporting.campaigns.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/campaigns", "dfareporting.campaigns.patch"),
  endpoint("GET", "/userprofiles/{profileId}/campaigns/{campaignId}/campaignCreativeAssociations", "dfareporting.campaignCreativeAssociations.list"),
  endpoint("POST", "/userprofiles/{profileId}/campaigns/{campaignId}/campaignCreativeAssociations", "dfareporting.campaignCreativeAssociations.insert"),
  endpoint("GET", "/userprofiles/{profileId}/campaigns/{id}", "dfareporting.campaigns.get"),
  endpoint("GET", "/userprofiles/{profileId}/changeLogs", "dfareporting.changeLogs.list"),
  endpoint("GET", "/userprofiles/{profileId}/changeLogs/{id}", "dfareporting.changeLogs.get"),
  endpoint("GET", "/userprofiles/{profileId}/cities", "dfareporting.cities.list"),
  endpoint("GET", "/userprofiles/{profileId}/connectionTypes", "dfareporting.connectionTypes.list"),
  endpoint("GET", "/userprofiles/{profileId}/connectionTypes/{id}", "dfareporting.connectionTypes.get"),
  endpoint("GET", "/userprofiles/{profileId}/contentCategories", "dfareporting.contentCategories.list"),
  endpoint("POST", "/userprofiles/{profileId}/contentCategories", "dfareporting.contentCategories.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/contentCategories", "dfareporting.contentCategories.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/contentCategories", "dfareporting.contentCategories.patch"),
  endpoint("GET", "/userprofiles/{profileId}/contentCategories/{id}", "dfareporting.contentCategories.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/contentCategories/{id}", "dfareporting.contentCategories.delete"),
  endpoint("POST", "/userprofiles/{profileId}/conversions/batchinsert", "dfareporting.conversions.batchinsert"),
  endpoint("POST", "/userprofiles/{profileId}/conversions/batchupdate", "dfareporting.conversions.batchupdate"),
  endpoint("GET", "/userprofiles/{profileId}/countries", "dfareporting.countries.list"),
  endpoint("GET", "/userprofiles/{profileId}/countries/{dartId}", "dfareporting.countries.get"),
  endpoint("POST", "/userprofiles/{profileId}/creativeAssets/{advertiserId}/creativeAssets", "dfareporting.creativeAssets.insert"),
  endpoint("GET", "/userprofiles/{profileId}/creativeFields", "dfareporting.creativeFields.list"),
  endpoint("POST", "/userprofiles/{profileId}/creativeFields", "dfareporting.creativeFields.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/creativeFields", "dfareporting.creativeFields.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/creativeFields", "dfareporting.creativeFields.patch"),
  endpoint("GET", "/userprofiles/{profileId}/creativeFields/{creativeFieldId}/creativeFieldValues", "dfareporting.creativeFieldValues.list"),
  endpoint("POST", "/userprofiles/{profileId}/creativeFields/{creativeFieldId}/creativeFieldValues", "dfareporting.creativeFieldValues.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/creativeFields/{creativeFieldId}/creativeFieldValues", "dfareporting.creativeFieldValues.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/creativeFields/{creativeFieldId}/creativeFieldValues", "dfareporting.creativeFieldValues.patch"),
  endpoint("GET", "/userprofiles/{profileId}/creativeFields/{creativeFieldId}/creativeFieldValues/{id}", "dfareporting.creativeFieldValues.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/creativeFields/{creativeFieldId}/creativeFieldValues/{id}", "dfareporting.creativeFieldValues.delete"),
  endpoint("GET", "/userprofiles/{profileId}/creativeFields/{id}", "dfareporting.creativeFields.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/creativeFields/{id}", "dfareporting.creativeFields.delete"),
  endpoint("GET", "/userprofiles/{profileId}/creativeGroups", "dfareporting.creativeGroups.list"),
  endpoint("POST", "/userprofiles/{profileId}/creativeGroups", "dfareporting.creativeGroups.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/creativeGroups", "dfareporting.creativeGroups.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/creativeGroups", "dfareporting.creativeGroups.patch"),
  endpoint("GET", "/userprofiles/{profileId}/creativeGroups/{id}", "dfareporting.creativeGroups.get"),
  endpoint("GET", "/userprofiles/{profileId}/creatives", "dfareporting.creatives.list"),
  endpoint("POST", "/userprofiles/{profileId}/creatives", "dfareporting.creatives.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/creatives", "dfareporting.creatives.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/creatives", "dfareporting.creatives.patch"),
  endpoint("GET", "/userprofiles/{profileId}/creatives/{id}", "dfareporting.creatives.get"),
  endpoint("POST", "/userprofiles/{profileId}/customEvents/batchinsert", "dfareporting.customEvents.batchinsert"),
  endpoint("POST", "/userprofiles/{profileId}/dimensionvalues/query", "dfareporting.dimensionValues.query"),
  endpoint("GET", "/userprofiles/{profileId}/directorySites", "dfareporting.directorySites.list"),
  endpoint("POST", "/userprofiles/{profileId}/directorySites", "dfareporting.directorySites.insert"),
  endpoint("GET", "/userprofiles/{profileId}/directorySites/{id}", "dfareporting.directorySites.get"),
  endpoint("GET", "/userprofiles/{profileId}/dynamicTargetingKeys", "dfareporting.dynamicTargetingKeys.list"),
  endpoint("POST", "/userprofiles/{profileId}/dynamicTargetingKeys", "dfareporting.dynamicTargetingKeys.insert"),
  endpoint("DELETE", "/userprofiles/{profileId}/dynamicTargetingKeys/{objectId}", "dfareporting.dynamicTargetingKeys.delete"),
  endpoint("GET", "/userprofiles/{profileId}/eventTags", "dfareporting.eventTags.list"),
  endpoint("POST", "/userprofiles/{profileId}/eventTags", "dfareporting.eventTags.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/eventTags", "dfareporting.eventTags.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/eventTags", "dfareporting.eventTags.patch"),
  endpoint("GET", "/userprofiles/{profileId}/eventTags/{id}", "dfareporting.eventTags.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/eventTags/{id}", "dfareporting.eventTags.delete"),
  endpoint("GET", "/userprofiles/{profileId}/files", "dfareporting.files.list"),
  endpoint("GET", "/userprofiles/{profileId}/floodlightActivities", "dfareporting.floodlightActivities.list"),
  endpoint("POST", "/userprofiles/{profileId}/floodlightActivities", "dfareporting.floodlightActivities.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/floodlightActivities", "dfareporting.floodlightActivities.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/floodlightActivities", "dfareporting.floodlightActivities.patch"),
  endpoint("POST", "/userprofiles/{profileId}/floodlightActivities/generatetag", "dfareporting.floodlightActivities.generatetag"),
  endpoint("GET", "/userprofiles/{profileId}/floodlightActivities/{id}", "dfareporting.floodlightActivities.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/floodlightActivities/{id}", "dfareporting.floodlightActivities.delete"),
  endpoint("GET", "/userprofiles/{profileId}/floodlightActivityGroups", "dfareporting.floodlightActivityGroups.list"),
  endpoint("POST", "/userprofiles/{profileId}/floodlightActivityGroups", "dfareporting.floodlightActivityGroups.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/floodlightActivityGroups", "dfareporting.floodlightActivityGroups.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/floodlightActivityGroups", "dfareporting.floodlightActivityGroups.patch"),
  endpoint("GET", "/userprofiles/{profileId}/floodlightActivityGroups/{id}", "dfareporting.floodlightActivityGroups.get"),
  endpoint("GET", "/userprofiles/{profileId}/floodlightConfigurations", "dfareporting.floodlightConfigurations.list"),
  endpoint("PUT", "/userprofiles/{profileId}/floodlightConfigurations", "dfareporting.floodlightConfigurations.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/floodlightConfigurations", "dfareporting.floodlightConfigurations.patch"),
  endpoint("GET", "/userprofiles/{profileId}/floodlightConfigurations/{id}", "dfareporting.floodlightConfigurations.get"),
  endpoint("GET", "/userprofiles/{profileId}/languages", "dfareporting.languages.list"),
  endpoint("GET", "/userprofiles/{profileId}/metros", "dfareporting.metros.list"),
  endpoint("GET", "/userprofiles/{profileId}/mobileApps", "dfareporting.mobileApps.list"),
  endpoint("GET", "/userprofiles/{profileId}/mobileApps/{id}", "dfareporting.mobileApps.get"),
  endpoint("GET", "/userprofiles/{profileId}/mobileCarriers", "dfareporting.mobileCarriers.list"),
  endpoint("GET", "/userprofiles/{profileId}/mobileCarriers/{id}", "dfareporting.mobileCarriers.get"),
  endpoint("GET", "/userprofiles/{profileId}/operatingSystemVersions", "dfareporting.operatingSystemVersions.list"),
  endpoint("GET", "/userprofiles/{profileId}/operatingSystemVersions/{id}", "dfareporting.operatingSystemVersions.get"),
  endpoint("GET", "/userprofiles/{profileId}/operatingSystems", "dfareporting.operatingSystems.list"),
  endpoint("GET", "/userprofiles/{profileId}/operatingSystems/{dartId}", "dfareporting.operatingSystems.get"),
  endpoint("GET", "/userprofiles/{profileId}/placementGroups", "dfareporting.placementGroups.list"),
  endpoint("POST", "/userprofiles/{profileId}/placementGroups", "dfareporting.placementGroups.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/placementGroups", "dfareporting.placementGroups.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/placementGroups", "dfareporting.placementGroups.patch"),
  endpoint("GET", "/userprofiles/{profileId}/placementGroups/{id}", "dfareporting.placementGroups.get"),
  endpoint("GET", "/userprofiles/{profileId}/placementStrategies", "dfareporting.placementStrategies.list"),
  endpoint("POST", "/userprofiles/{profileId}/placementStrategies", "dfareporting.placementStrategies.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/placementStrategies", "dfareporting.placementStrategies.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/placementStrategies", "dfareporting.placementStrategies.patch"),
  endpoint("GET", "/userprofiles/{profileId}/placementStrategies/{id}", "dfareporting.placementStrategies.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/placementStrategies/{id}", "dfareporting.placementStrategies.delete"),
  endpoint("GET", "/userprofiles/{profileId}/placements", "dfareporting.placements.list"),
  endpoint("POST", "/userprofiles/{profileId}/placements", "dfareporting.placements.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/placements", "dfareporting.placements.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/placements", "dfareporting.placements.patch"),
  endpoint("POST", "/userprofiles/{profileId}/placements/generatetags", "dfareporting.placements.generatetags"),
  endpoint("GET", "/userprofiles/{profileId}/placements/{id}", "dfareporting.placements.get"),
  endpoint("GET", "/userprofiles/{profileId}/platformTypes", "dfareporting.platformTypes.list"),
  endpoint("GET", "/userprofiles/{profileId}/platformTypes/{id}", "dfareporting.platformTypes.get"),
  endpoint("GET", "/userprofiles/{profileId}/postalCodes", "dfareporting.postalCodes.list"),
  endpoint("GET", "/userprofiles/{profileId}/postalCodes/{code}", "dfareporting.postalCodes.get"),
  endpoint("GET", "/userprofiles/{profileId}/projects", "dfareporting.projects.list"),
  endpoint("GET", "/userprofiles/{profileId}/projects/{id}", "dfareporting.projects.get"),
  endpoint("GET", "/userprofiles/{profileId}/projects/{projectId}/inventoryItems", "dfareporting.inventoryItems.list"),
  endpoint("GET", "/userprofiles/{profileId}/projects/{projectId}/inventoryItems/{id}", "dfareporting.inventoryItems.get"),
  endpoint("GET", "/userprofiles/{profileId}/projects/{projectId}/orderDocuments", "dfareporting.orderDocuments.list"),
  endpoint("GET", "/userprofiles/{profileId}/projects/{projectId}/orderDocuments/{id}", "dfareporting.orderDocuments.get"),
  endpoint("GET", "/userprofiles/{profileId}/projects/{projectId}/orders", "dfareporting.orders.list"),
  endpoint("GET", "/userprofiles/{profileId}/projects/{projectId}/orders/{id}", "dfareporting.orders.get"),
  endpoint("GET", "/userprofiles/{profileId}/regions", "dfareporting.regions.list"),
  endpoint("PUT", "/userprofiles/{profileId}/remarketingListShares", "dfareporting.remarketingListShares.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/remarketingListShares", "dfareporting.remarketingListShares.patch"),
  endpoint("GET", "/userprofiles/{profileId}/remarketingListShares/{remarketingListId}", "dfareporting.remarketingListShares.get"),
  endpoint("GET", "/userprofiles/{profileId}/remarketingLists", "dfareporting.remarketingLists.list"),
  endpoint("POST", "/userprofiles/{profileId}/remarketingLists", "dfareporting.remarketingLists.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/remarketingLists", "dfareporting.remarketingLists.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/remarketingLists", "dfareporting.remarketingLists.patch"),
  endpoint("GET", "/userprofiles/{profileId}/remarketingLists/{id}", "dfareporting.remarketingLists.get"),
  endpoint("GET", "/userprofiles/{profileId}/reports", "dfareporting.reports.list"),
  endpoint("POST", "/userprofiles/{profileId}/reports", "dfareporting.reports.insert"),
  endpoint("POST", "/userprofiles/{profileId}/reports/compatiblefields/query", "dfareporting.reports.compatibleFields.query"),
  endpoint("GET", "/userprofiles/{profileId}/reports/{reportId}", "dfareporting.reports.get"),
  endpoint("PUT", "/userprofiles/{profileId}/reports/{reportId}", "dfareporting.reports.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/reports/{reportId}", "dfareporting.reports.patch"),
  endpoint("DELETE", "/userprofiles/{profileId}/reports/{reportId}", "dfareporting.reports.delete"),
  endpoint("GET", "/userprofiles/{profileId}/reports/{reportId}/files", "dfareporting.reports.files.list"),
  endpoint("GET", "/userprofiles/{profileId}/reports/{reportId}/files/{fileId}", "dfareporting.reports.files.get"),
  endpoint("POST", "/userprofiles/{profileId}/reports/{reportId}/run", "dfareporting.reports.run"),
  endpoint("GET", "/userprofiles/{profileId}/sites", "dfareporting.sites.list"),
  endpoint("POST", "/userprofiles/{profileId}/sites", "dfareporting.sites.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/sites", "dfareporting.sites.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/sites", "dfareporting.sites.patch"),
  endpoint("GET", "/userprofiles/{profileId}/sites/{id}", "dfareporting.sites.get"),
  endpoint("GET", "/userprofiles/{profileId}/sizes", "dfareporting.sizes.list"),
  endpoint("POST", "/userprofiles/{profileId}/sizes", "dfareporting.sizes.insert"),
  endpoint("GET", "/userprofiles/{profileId}/sizes/{id}", "dfareporting.sizes.get"),
  endpoint("GET", "/userprofiles/{profileId}/subaccounts", "dfareporting.subaccounts.list"),
  endpoint("POST", "/userprofiles/{profileId}/subaccounts", "dfareporting.subaccounts.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/subaccounts", "dfareporting.subaccounts.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/subaccounts", "dfareporting.subaccounts.patch"),
  endpoint("GET", "/userprofiles/{profileId}/subaccounts/{id}", "dfareporting.subaccounts.get"),
  endpoint("GET", "/userprofiles/{profileId}/targetableRemarketingLists", "dfareporting.targetableRemarketingLists.list"),
  endpoint("GET", "/userprofiles/{profileId}/targetableRemarketingLists/{id}", "dfareporting.targetableRemarketingLists.get"),
  endpoint("GET", "/userprofiles/{profileId}/targetingTemplates", "dfareporting.targetingTemplates.list"),
  endpoint("POST", "/userprofiles/{profileId}/targetingTemplates", "dfareporting.targetingTemplates.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/targetingTemplates", "dfareporting.targetingTemplates.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/targetingTemplates", "dfareporting.targetingTemplates.patch"),
  endpoint("GET", "/userprofiles/{profileId}/targetingTemplates/{id}", "dfareporting.targetingTemplates.get"),
  endpoint("GET", "/userprofiles/{profileId}/userRolePermissionGroups", "dfareporting.userRolePermissionGroups.list"),
  endpoint("GET", "/userprofiles/{profileId}/userRolePermissionGroups/{id}", "dfareporting.userRolePermissionGroups.get"),
  endpoint("GET", "/userprofiles/{profileId}/userRolePermissions", "dfareporting.userRolePermissions.list"),
  endpoint("GET", "/userprofiles/{profileId}/userRolePermissions/{id}", "dfareporting.userRolePermissions.get"),
  endpoint("GET", "/userprofiles/{profileId}/userRoles", "dfareporting.userRoles.list"),
  endpoint("POST", "/userprofiles/{profileId}/userRoles", "dfareporting.userRoles.insert"),
  endpoint("PUT", "/userprofiles/{profileId}/userRoles", "dfareporting.userRoles.update"),
  endpoint("PATCH", "/userprofiles/{profileId}/userRoles", "dfareporting.userRoles.patch"),
  endpoint("GET", "/userprofiles/{profileId}/userRoles/{id}", "dfareporting.userRoles.get"),
  endpoint("DELETE", "/userprofiles/{profileId}/userRoles/{id}", "dfareporting.userRoles.delete"),
  endpoint("GET", "/userprofiles/{profileId}/videoFormats", "dfareporting.videoFormats.list"),
  endpoint("GET", "/userprofiles/{profileId}/videoFormats/{id}", "dfareporting.videoFormats.get"),
];

export const SDK_ENDPOINT_BY_OPERATION_ID: ReadonlyMap<string, Endpoint> = new Map(
  SDK_ENDPOINTS.map((item) => [item.operationId, item])
);
