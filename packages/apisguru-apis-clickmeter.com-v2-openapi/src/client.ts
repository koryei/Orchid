/**
 * Zero-dependency TypeScript SDK for the ClickMeter API v2.
 * Uses only Web Standards: fetch, URL, Headers, AbortController.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

export type QueryValue = string | number | boolean | undefined | null;

export interface RequestOptions {
  readonly params?: Readonly<Record<string, QueryValue>>;
  readonly query?: Readonly<Record<string, QueryValue>>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

export interface ClientOptions {
  baseUrl?: string;
  apiKey?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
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

export const SDK_ENDPOINTS: readonly SdkEndpoint[] = [
  { method: "GET", path: "/account", operationId: "Account_Get" },
  { method: "POST", path: "/account", operationId: "Account_Post" },
  { method: "GET", path: "/account/domainwhitelist", operationId: "Account_GetDomainWhitelist" },
  { method: "POST", path: "/account/domainwhitelist", operationId: "Account_PutDomainWhitelist" },
  {
    method: "DELETE",
    path: "/account/domainwhitelist/{whitelistId}",
    operationId: "Account_DeleteDomainWhitelist",
  },
  { method: "GET", path: "/account/guests", operationId: "Account_GetGuests" },
  { method: "POST", path: "/account/guests", operationId: "Account_PutGuest" },
  { method: "GET", path: "/account/guests/count", operationId: "Account_GetGuestsCount" },
  { method: "DELETE", path: "/account/guests/{guestId}", operationId: "Account_DeleteGuest" },
  { method: "GET", path: "/account/guests/{guestId}", operationId: "Account_GetGuest" },
  { method: "POST", path: "/account/guests/{guestId}", operationId: "Account_PostGuest" },
  {
    method: "GET",
    path: "/account/guests/{guestId}/permissions",
    operationId: "Account_GetPermissions",
  },
  {
    method: "GET",
    path: "/account/guests/{guestId}/permissions/count",
    operationId: "Account_GetPermissionsCount",
  },
  {
    method: "POST",
    path: "/account/guests/{guestId}/{type}/permissions/patch",
    operationId: "post_account_guests_guestId_type_permissions_patch",
  },
  {
    method: "PUT",
    path: "/account/guests/{guestId}/{type}/permissions/patch",
    operationId: "Account_PatchPermissions",
  },
  { method: "GET", path: "/account/ipblacklist", operationId: "Account_GetIpBlacklist" },
  { method: "POST", path: "/account/ipblacklist", operationId: "Account_PutIpBlacklist" },
  {
    method: "DELETE",
    path: "/account/ipblacklist/{blacklistId}",
    operationId: "Account_DeleteIpBlacklist",
  },
  { method: "GET", path: "/account/plan", operationId: "Account_GetPlan" },
  { method: "GET", path: "/aggregated", operationId: "Aggregated_GetStatisticsSingle" },
  { method: "GET", path: "/aggregated/list", operationId: "Aggregated_GetStatisticsList" },
  {
    method: "GET",
    path: "/aggregated/summary/conversions",
    operationId: "Aggregated_GetConversionsSummary",
  },
  {
    method: "GET",
    path: "/aggregated/summary/datapoints",
    operationId: "Aggregated_GetDatapointsSummary",
  },
  { method: "GET", path: "/aggregated/summary/groups", operationId: "Aggregated_GetGroupsSummary" },
  { method: "GET", path: "/clickstream", operationId: "ClickStream_Get" },
  { method: "GET", path: "/conversions", operationId: "Conversions_Get" },
  { method: "POST", path: "/conversions", operationId: "Conversions_Put" },
  {
    method: "GET",
    path: "/conversions/aggregated/list",
    operationId: "Conversions_GetStatisticsAllList",
  },
  { method: "GET", path: "/conversions/count", operationId: "Conversions_Count" },
  { method: "DELETE", path: "/conversions/{conversionId}", operationId: "Conversions_Delete" },
  {
    method: "GET",
    path: "/conversions/{conversionId}",
    operationId: "get_conversions_conversionId",
  },
  { method: "POST", path: "/conversions/{conversionId}", operationId: "Conversions_Post" },
  {
    method: "GET",
    path: "/conversions/{conversionId}/aggregated",
    operationId: "Conversions_GetStatisticsSingle",
  },
  {
    method: "GET",
    path: "/conversions/{conversionId}/aggregated/list",
    operationId: "Conversions_GetStatisticsList",
  },
  {
    method: "GET",
    path: "/conversions/{conversionId}/datapoints",
    operationId: "Conversions_GetDatapoints",
  },
  {
    method: "PUT",
    path: "/conversions/{conversionId}/datapoints/batch/patch",
    operationId: "put_conversions_conversionId_datapoints_batch_patch",
  },
  {
    method: "GET",
    path: "/conversions/{conversionId}/datapoints/count",
    operationId: "Conversions_GetDatapointsCount",
  },
  {
    method: "PUT",
    path: "/conversions/{conversionId}/datapoints/patch",
    operationId: "Conversions_Patch",
  },
  {
    method: "GET",
    path: "/conversions/{conversionId}/hits",
    operationId: "Conversions_GetHits",
  },
  {
    method: "PUT",
    path: "/conversions/{conversionId}/notes",
    operationId: "Conversions_PatchNotes",
  },
  { method: "GET", path: "/datapoints", operationId: "DataPoints_Get" },
  { method: "POST", path: "/datapoints", operationId: "DataPoints_Put" },
  {
    method: "GET",
    path: "/datapoints/aggregated",
    operationId: "DataPoints_GetStatisticsAggregatedSingle",
  },
  {
    method: "GET",
    path: "/datapoints/aggregated/list",
    operationId: "DataPoints_GetStatisticsAllList",
  },
  { method: "DELETE", path: "/datapoints/batch", operationId: "DataPoints_BatchDelete" },
  { method: "POST", path: "/datapoints/batch", operationId: "DataPoints_BatchPost" },
  { method: "PUT", path: "/datapoints/batch", operationId: "DataPoints_BatchPut" },
  { method: "GET", path: "/datapoints/count", operationId: "DataPoints_Count" },
  { method: "DELETE", path: "/datapoints/{id}", operationId: "DataPoints_Delete" },
  { method: "GET", path: "/datapoints/{id}", operationId: "get_datapoints_id" },
  { method: "POST", path: "/datapoints/{id}", operationId: "DataPoints_Post" },
  {
    method: "GET",
    path: "/datapoints/{id}/aggregated",
    operationId: "DataPoints_GetStatisticsSingle",
  },
  {
    method: "GET",
    path: "/datapoints/{id}/aggregated/list",
    operationId: "DataPoints_GetStatisticsList",
  },
  { method: "PUT", path: "/datapoints/{id}/favourite", operationId: "DataPoints_PatchFavourite" },
  { method: "GET", path: "/datapoints/{id}/hits", operationId: "DataPoints_GetHits" },
  { method: "PUT", path: "/datapoints/{id}/notes", operationId: "DataPoints_PatchNotes" },
  { method: "GET", path: "/domains", operationId: "Domains_Get" },
  { method: "POST", path: "/domains", operationId: "Domains_Put" },
  { method: "GET", path: "/domains/count", operationId: "Domains_Count" },
  { method: "DELETE", path: "/domains/{id}", operationId: "Domains_Delete" },
  { method: "GET", path: "/domains/{id}", operationId: "get_domains_id" },
  { method: "POST", path: "/domains/{id}", operationId: "Domains_Update" },
  { method: "GET", path: "/groups", operationId: "Groups_Get" },
  { method: "POST", path: "/groups", operationId: "Groups_Put" },
  { method: "GET", path: "/groups/aggregated", operationId: "Groups_GetStatisticsAggregatedSingle" },
  { method: "GET", path: "/groups/aggregated/list", operationId: "Groups_GetStatisticsAllList" },
  { method: "GET", path: "/groups/count", operationId: "Groups_Count" },
  { method: "DELETE", path: "/groups/{id}", operationId: "Groups_Delete" },
  { method: "GET", path: "/groups/{id}", operationId: "get_groups_id" },
  { method: "POST", path: "/groups/{id}", operationId: "Groups_Post" },
  { method: "GET", path: "/groups/{id}/aggregated", operationId: "Groups_GetStatisticsSingle" },
  {
    method: "GET",
    path: "/groups/{id}/aggregated/list",
    operationId: "Groups_GetStatisticsList",
  },
  {
    method: "GET",
    path: "/groups/{id}/aggregated/summary",
    operationId: "Groups_GetDatapointsSummary",
  },
  { method: "GET", path: "/groups/{id}/datapoints", operationId: "Groups_GetDatapoints" },
  { method: "POST", path: "/groups/{id}/datapoints", operationId: "Groups_PutDatapoint" },
  {
    method: "GET",
    path: "/groups/{id}/datapoints/count",
    operationId: "Groups_GetDatapointsCount",
  },
  { method: "PUT", path: "/groups/{id}/favourite", operationId: "Groups_PatchFavourite" },
  { method: "GET", path: "/groups/{id}/hits", operationId: "Groups_GetHits" },
  { method: "PUT", path: "/groups/{id}/notes", operationId: "Groups_PatchNotes" },
  { method: "GET", path: "/hits", operationId: "Hits_GetHits" },
  { method: "GET", path: "/me", operationId: "Me_GetMe" },
  { method: "GET", path: "/me/plan", operationId: "Me_GetMePlan" },
  { method: "GET", path: "/retargeting", operationId: "Retargeting_Get" },
  { method: "POST", path: "/retargeting", operationId: "Retargeting_Put" },
  { method: "GET", path: "/retargeting/count", operationId: "Retargeting_Count" },
  { method: "DELETE", path: "/retargeting/{id}", operationId: "Retargeting_Delete" },
  { method: "GET", path: "/retargeting/{id}", operationId: "get_retargeting_id" },
  { method: "POST", path: "/retargeting/{id}", operationId: "Retargeting_Post" },
  {
    method: "GET",
    path: "/retargeting/{id}/datapoints",
    operationId: "Retargeting_GetDatapoints",
  },
  {
    method: "GET",
    path: "/retargeting/{id}/datapoints/count",
    operationId: "Retargeting_GetDatapointsCount",
  },
  { method: "GET", path: "/tags", operationId: "Tags_Get" },
  { method: "POST", path: "/tags", operationId: "Tags_Put" },
  { method: "GET", path: "/tags/count", operationId: "Tags_Count" },
  { method: "DELETE", path: "/tags/{tagId}", operationId: "Tags_Delete" },
  { method: "GET", path: "/tags/{tagId}", operationId: "get_tags_tagId" },
  {
    method: "DELETE",
    path: "/tags/{tagId}/datapoints",
    operationId: "Tags_DeleteRelatedDatapoints",
  },
  { method: "GET", path: "/tags/{tagId}/datapoints", operationId: "Tags_GetDatapoints" },
  {
    method: "GET",
    path: "/tags/{tagId}/datapoints/count",
    operationId: "Tags_GetDatapointsCount",
  },
  {
    method: "PUT",
    path: "/tags/{tagId}/datapoints/patch",
    operationId: "Tags_PatchDataPoint",
  },
  { method: "DELETE", path: "/tags/{tagId}/groups", operationId: "Tags_DeleteRelatedGroups" },
  { method: "GET", path: "/tags/{tagId}/groups", operationId: "Tags_GetGroups" },
  { method: "GET", path: "/tags/{tagId}/groups/count", operationId: "Tags_GetGroupsCount" },
  { method: "PUT", path: "/tags/{tagId}/groups/patch", operationId: "Tags_PatchGroup" },
  { method: "PUT", path: "/tags/{tagId}/name", operationId: "Tags_PatchTagName" },
];

export const DEFAULT_BASE_URL = "https://apiv2.clickmeter.com";

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

function resolveBaseUrl(baseUrl: string): URL {
  const url = new URL(baseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error(`Unsupported protocol: ${url.protocol}`);
  }
  return url;
}

function buildUrl(
  baseUrl: string,
  path: string,
  pathParams: Readonly<Record<string, QueryValue>>,
  query: Readonly<Record<string, QueryValue>>
): string {
  const base = resolveBaseUrl(baseUrl);
  const basePath = base.pathname.replace(/\/+$/, "");
  const rel = path.startsWith("/") ? path : `/${path}`;
  const filled = rel.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = pathParams[name];
    if (value === undefined || value === null || value === "") {
      throw new Error(`Missing path parameter: ${name}`);
    }
    return encodeURIComponent(String(value));
  });
  if (filled.includes("{")) {
    throw new Error(`Unresolved path template in ${path}`);
  }
  const url = new URL(`${base.origin}${basePath}${filled}`);
  if (url.origin !== base.origin) {
    throw new Error("URL origin mismatch (SSRF blocked)");
  }
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class ClickMeterClient {
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly fetchFn: typeof globalThis.fetch;
  private readonly headers: Record<string, string>;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly timeoutMs: number;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiKey = options.apiKey;
    this.fetchFn = options.fetch ?? globalThis.fetch;
    this.headers = options.headers ?? {};
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 20;
    this.timeoutMs = options.timeoutMs ?? 30_000;
  }

  async request<T = unknown>(method: string, path: string, options: RequestOptions = {}): Promise<T> {
    const pathParams = options.params ?? {};
    const url = buildUrl(this.baseUrl, path, pathParams, options.query ?? {});
    const upperMethod = method.toUpperCase();
    let lastError: unknown = new Error("Request failed");

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      const headers = new Headers({ Accept: "application/json" });
      if (this.apiKey) {
        headers.set("X-Clickmeter-AuthKey", sanitizeHeaderValue(this.apiKey));
      }
      for (const [key, value] of Object.entries(this.headers)) {
        headers.set(key, sanitizeHeaderValue(value));
      }
      let payload: string | undefined;
      if (options.body !== undefined && upperMethod !== "GET" && upperMethod !== "HEAD") {
        payload = typeof options.body === "string" ? options.body : JSON.stringify(options.body);
        if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
      }
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const onAbort = (): void => controller.abort();
      if (options.signal) {
        if (options.signal.aborted) controller.abort();
        else options.signal.addEventListener("abort", onAbort, { once: true });
      }
      try {
        const response = await this.fetchFn(url, {
          method: upperMethod,
          headers,
          body: payload,
          signal: controller.signal,
        });
        const text = await response.text();
        let parsed: unknown = undefined;
        if (text.length > 0) {
          try {
            parsed = JSON.parse(text);
          } catch {
            if (response.ok) {
              throw new ApiError(`Malformed JSON response (${response.status})`, response.status, text);
            }
            parsed = text;
          }
        }
        if (response.ok) return parsed as T;
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
          const wait =
            retryAfter > 0 ? Math.min(retryAfter * 1000, 2000) : this.baseDelayMs * (attempt + 1);
          await delay(wait);
          continue;
        }
        throw new ApiError(
          `HTTP ${response.status} for ${upperMethod} ${path}`,
          response.status,
          parsed
        );
      } catch (error) {
        lastError = error;
        if (error instanceof ApiError && !RETRYABLE_STATUS.has(error.status)) throw error;
        if (attempt < this.maxRetries) {
          await delay(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", onAbort);
      }
    }
    throw lastError;
  }
}

export function createClient(options: ClientOptions = {}): ClickMeterClient {
  return new ClickMeterClient(options);
}
